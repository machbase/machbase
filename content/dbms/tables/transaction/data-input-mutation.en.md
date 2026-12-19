---
type: dbms
title: TRANSACTION updates, deletes and bulk inserts
weight: 40
toc: true
description: Ship only pending orders and check the affected row count. Review self-referencing copies and Append batch boundaries.
nextstep: tables/transaction/query-analysis
aliases:
  - /dbms/rdb-table-usage/data-input-mutation/
  - /dbms/rdb-table-usage/sdk-append-scope/
  - /dbms-9.0/rdb-table-usage/data-input-mutation/
  - /dbms-9.0/rdb-table-usage/sdk-append-scope/
---

{{< dbms_since "v8.7.0" >}}

To update order 1001 only once even if you receive two shipment notifications, include the current
state in the predicate. The first request changes one row from `PENDING` to `SHIPPED`. A repeat
request affects **0 rows** because the status no longer matches. Look up the order number to distinguish
an already shipped order from a missing order.

| Task | What to check |
|---|---|
| [Change status and delete](#modeling-rdb-update-delete) | Status before the change, affected row count and new value |
| [Copy from the same table](#reference-self-rdb-insert-select) | Source range, new key and destination column order |
| [Bulk ingestion](#unsupported-rejected-rdb-append-api) | Request unit, rows actually applied and where to resume after a failure |

<a id="modeling-rdb-update-delete"></a>

<a id="conditional-update-and-delete-ref"></a>

## Conditional UPDATE and DELETE {#conditional-update-and-delete}

```sql
CREATE TRANSACTION TABLE ch8_mutation (
    order_id LONG PRIMARY KEY,
    amount   DECIMAL(18,2),
    status   VARCHAR(16),
    ordered  DATETIME
);
INSERT INTO ch8_mutation VALUES (
    1001, 19900.25, 'PENDING', TO_DATE('2026-01-01', 'YYYY-MM-DD'));
INSERT INTO ch8_mutation VALUES (
    1002, 29900.50, 'CANCELLED', TO_DATE('2026-01-02', 'YYYY-MM-DD'));

BEGIN;
UPDATE ch8_mutation SET status = 'SHIPPED'
 WHERE order_id = 1001 AND status = 'PENDING';
SELECT order_id, status FROM ch8_mutation ORDER BY order_id;
COMMIT;
```

1001 is SHIPPED and 1002 is CANCELLED. Repeating the UPDATE affects 0 rows because the row is no
longer PENDING. Use the SDK's affected row count to distinguish success, already processed, and
missing targets according to business rules.

For the deletion below, also check the target count before executing it in a transaction.

```sql
BEGIN;
SELECT COUNT(*) AS delete_candidates FROM ch8_mutation WHERE status = 'CANCELLED';
DELETE FROM ch8_mutation WHERE status = 'CANCELLED';
SELECT order_id, amount, status FROM ch8_mutation ORDER BY order_id;
COMMIT;
```

The deletion affects 1 row, leaving only order 1001. UPDATE and DELETE without WHERE target all
rows. In production, another session may change the data between the preliminary SELECT and the
actual update. Check the actual outcome as well as the preliminary count.

<a id="reference-self-rdb-insert-select"></a>

<a id="update-a-primary-key-ref"></a>

### Update a primary key {#update-a-primary-key}

A regular UPDATE can change the primary key. The new key must still be non-NULL and unique. The
query returns (1, 4, 10) after the update and (1, 2, 10) after the partial rollback.

```sql
CREATE TRANSACTION TABLE tx_key_lab (a INTEGER, b INTEGER, qty INTEGER, PRIMARY KEY (b, a));
INSERT INTO tx_key_lab VALUES (1, 2, 10);
BEGIN;
SAVEPOINT before_key_change;
UPDATE tx_key_lab SET b = 4 WHERE b = 2 AND a = 1;
SELECT a, b, qty FROM tx_key_lab;
ROLLBACK TO before_key_change;
RELEASE before_key_change;
COMMIT;
SELECT a, b, qty FROM tx_key_lab;
DROP TABLE tx_key_lab;
```

## INSERT SELECT and self-reference {#insert-select-and-self-reference}

```sql
CREATE TRANSACTION TABLE ch8_archive (
    order_id LONG PRIMARY KEY,
    amount   DECIMAL(18,2),
    status   VARCHAR(16),
    ordered  DATETIME
);
INSERT INTO ch8_archive(order_id, amount, status, ordered)
SELECT order_id, amount, status, ordered FROM ch8_mutation
 WHERE ordered < TO_DATE('2026-02-01', 'YYYY-MM-DD');

INSERT INTO ch8_mutation(order_id, amount, status, ordered)
SELECT order_id + 10000, amount, status, ordered FROM ch8_mutation
 WHERE order_id = 1001;

SELECT order_id FROM ch8_archive ORDER BY order_id;
SELECT order_id FROM ch8_mutation ORDER BY order_id;
```

The archive contains 1001. The source contains 1001 and 11001. The self-insert in this example
does not keep inserting new rows indefinitely. Copying a row without changing the key can violate
uniqueness. Match the destination column count and types, then split the copy into ranges you can rerun.

Distinguish ordinary constraint errors from connection failures. Statement failure does not
automatically roll back the entire BEGIN transaction. If the commit response is lost, query again to
determine whether changes were applied. See [Transactions](/dbms/tables/transaction/transaction/) for boundaries.

```sql
DROP TABLE ch8_archive;
DROP TABLE ch8_mutation;
```

<a id="unsupported-rejected-rdb-append-api"></a>
<a id="support-scope-rdb-sdk"></a>

<a id="bulk-ingestion-and-batch-boundaries-ref"></a>

## Bulk ingestion and batch boundaries {#bulk-ingestion-and-batch-boundaries}

When loading CSV with SQL, check destination column constraints first using [VALIDATE INSERT](/dbms/sql/syntax/validate/).
See [Handle empty fields](/dbms/files/read/formats/csv/#empty-load) and [Load while skipping erroneous rows](/dbms/ingestion/validate-load/)
to distinguish causes of missing rows.

TRANSACTION also supports the Append API. Older file names or links containing reject or unsupported
can refer to earlier behavior. Use the current [SDK support matrix](/dbms/connect/sdk-support-scope/#support-scope-sdk-append)
to select an API for your language.

| Ingestion method | What to check |
|---|---|
| SQL INSERT and prepared statements | Statement errors and explicit transaction boundaries |
| Driver batch | Actual transmission units, partial success, and autocommit |
| Append | SDK buffers/server batch boundaries, error callbacks, and return values |
| machloader | Mappings, rejected rows, and processed-range records |

When no other transaction is active, SQLCLI SQLAppendBatch handles one server batch as a transaction.
A constraint violation in this case rolls back the entire failed server batch. That boundary can
differ from an SDK’s logical batch. Multiple flush calls and an Appender’s lifetime are not guaranteed
to form one atomic operation.

For AUTO_INCREMENT and DECIMAL input, also check the dedicated rules in
[SQLCLI and ODBC](/dbms/connect/cli-odbc/). The Append protocol arrival-time
field does not create a LOG-style automatic timestamp column in TRANSACTION.

Before deployment, mix valid rows with a duplicate key and a NULL violation. Verify success and
failure counts and the stored rows. For retries after network errors, account for duplicates from
data that may already have committed.
