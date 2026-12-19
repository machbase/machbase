---
type: dbms
title: TRANSACTION uniqueness and query indexes
weight: 60
toc: true
description: Try duplicate email addresses, multiple NULLs, and dropping an index. Compare composite and JSON path indexes.
nextstep: tables/transaction/insert-on-duplicate-key-update
aliases:
  - /dbms/rdb-table-usage/index-performance/
  - /dbms-9.0/rdb-table-usage/index-performance/
---

{{< dbms_since "v8.7.0" >}}

Dropping a `UNIQUE INDEX` on user emails also removes the uniqueness constraint. Even if queries
rarely use the index, check first whether the business relies on it to prevent duplicates.

- In [Duplicate and NULL checks](#unique-index-rdb), verify that all four existing rows remain after a duplicate insert fails.
- Design the [composite index](#ordinary-and-composite-indexes-ref-2) around status and time ranges that queries often use together.
- Evaluate the [JSON path index](#index-strategy-rdb-json-path) using the actual path in the query predicate.

<a id="index-tuning-rdb"></a>
<a id="index-strategy-rdb-primary-key-unique-normal"></a>

<a id="index-types-ref"></a>

## Index types {#index-types}

| Type | Purpose | Multiple columns | NULL |
|---|---|---|---|
| PRIMARY KEY | Identifies rows, one per table | Up to 16 columns | Not allowed |
| UNIQUE INDEX | Business-key uniqueness | Supported | NULL-containing keys are not duplicates of each other |
| Ordinary index | Access path for filtered queries | Supported | No uniqueness check |

TRANSACTION indexes are displayed as BTREE. Use a column PRIMARY KEY or add CREATE PRIMARY KEY INDEX
afterward. Do not apply LOG LSM/KEYWORD index syntax directly to TRANSACTION.

<a id="unique-index-rdb"></a>

<a id="unique-index-and-null-ref"></a>

## UNIQUE INDEX and NULL {#unique-index-and-null}

```sql
CREATE TRANSACTION TABLE ch8_index_account (
    id      LONG PRIMARY KEY,
    email   VARCHAR(120),
    tenant  INTEGER NOT NULL,
    login   VARCHAR(64)
);
INSERT INTO ch8_index_account VALUES (1, 'a@example.com', 1, 'alpha');
INSERT INTO ch8_index_account VALUES (2, 'b@example.com', 1, 'beta');
INSERT INTO ch8_index_account VALUES (3, NULL, 2, NULL);
INSERT INTO ch8_index_account VALUES (4, NULL, 2, NULL);

CREATE UNIQUE INDEX ch8_index_email ON ch8_index_account(email);
CREATE UNIQUE INDEX ch8_index_login ON ch8_index_account(tenant, login);

SELECT id FROM ch8_index_account WHERE email IS NULL ORDER BY id;
```

In machsql, check index names and columns using the following command. Skip it in an SDK.

```text
SHOW INDEX ch8_index_email;
```

Rows 3 and 4 both exist, and the index is created. If a business key must have values, every key
column needs NOT NULL as well as UNIQUE. Use separate CREATE UNIQUE INDEX instead of UNIQUE inside
CREATE TABLE.

Each of the following two statements is an optional exercise that demonstrates a uniqueness violation.

```sql
-- This fails because email is duplicated.
INSERT INTO ch8_index_account VALUES (5, 'a@example.com', 1, 'gamma');
UPDATE ch8_index_account SET email = 'a@example.com' WHERE id = 2;
```

After the failure, all four rows should remain, and row 2 should still contain `b@example.com`.
A regular UNIQUE violation currently returns ERR-01418. Inspect the indexes and input values together.
The error text alone may not reveal which business key was duplicated.

<a id="drop-a-unique-index-ref"></a>

## Drop a UNIQUE INDEX {#drop-a-unique-index}

```sql
DROP INDEX ch8_index_email;
INSERT INTO ch8_index_account VALUES (5, 'a@example.com', 1, 'gamma');
SELECT id, email FROM ch8_index_account WHERE email = 'a@example.com' ORDER BY id;
```

Rows 1 and 5 are now both stored. Recreating the index while duplicates remain fails.

```sql
-- This fails because existing data contains duplicates.
CREATE UNIQUE INDEX ch8_index_email ON ch8_index_account(email);
```

Remove row 5 added during the exercise, then recreate the index.

```sql
DELETE FROM ch8_index_account WHERE id = 5;
CREATE UNIQUE INDEX ch8_index_email ON ch8_index_account(email);
SELECT COUNT(*) AS remaining_rows FROM ch8_index_account;
```

The count is 4. In production, determine whether an index provides performance or uniqueness before
removing it.

<a id="ordinary-and-composite-indexes-ref"></a>

<a id="ordinary-and-composite-indexes-ref-2"></a>

## Ordinary and composite indexes {#ordinary-and-composite-indexes}

```sql
CREATE TRANSACTION TABLE ch8_index_event (
    id      LONG PRIMARY KEY,
    status  VARCHAR(16),
    created DATETIME,
    state   JSON
);
INSERT INTO ch8_index_event VALUES (
    1, 'OPEN', TO_DATE('2026-01-01', 'YYYY-MM-DD'), '{"status":"ALARM","code":500}');
INSERT INTO ch8_index_event VALUES (
    2, 'CLOSED', TO_DATE('2026-01-02', 'YYYY-MM-DD'), '{"status":"NORMAL","code":200}');
INSERT INTO ch8_index_event VALUES (
    3, 'OPEN', TO_DATE('2026-01-03', 'YYYY-MM-DD'), '{"code":500}');

EXPLAIN SELECT id FROM ch8_index_event
 WHERE status = 'OPEN' AND created >= TO_DATE('2026-01-01', 'YYYY-MM-DD');

CREATE INDEX ch8_index_status_time ON ch8_index_event(status, created);

EXPLAIN SELECT id FROM ch8_index_event
 WHERE status = 'OPEN' AND created >= TO_DATE('2026-01-01', 'YYYY-MM-DD');

SELECT id FROM ch8_index_event
 WHERE status = 'OPEN' AND created >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
 ORDER BY id;
```

Results should have the same meaning before and after creation. The final query returns rows 1
and 3. Align the leading column with the predicate. Not every compound predicate is guaranteed
to use the index. Use EXPLAIN to check Machbase’s plan and the predicate forms it supports. Compare
both the returned rows and the access path in this sample.

<a id="index-strategy-rdb-json-path"></a>

<a id="json-path-indexes-ref"></a>

## JSON path indexes {#json-path-indexes}

```sql
CREATE INDEX ch8_index_json_status ON ch8_index_event(state->'$.status');
CREATE INDEX ch8_index_json_code ON ch8_index_event(state->'$.code');

EXPLAIN SELECT id FROM ch8_index_event WHERE state->'$.status' = 'ALARM';
SELECT id FROM ch8_index_event WHERE state->'$.status' = 'ALARM' ORDER BY id;
SELECT id FROM ch8_index_event WHERE state->'$.code' = '500' ORDER BY id;
```

The status query returns row 1. The code query returns rows 1 and 3. An index on a JSON path can
serve only some JSON expressions. Compare the result types and comparison rules of arrow paths
and numeric extraction functions. For complex predicates used frequently, also test a schema that
stores the selected fields in ordinary columns.

Even when a JSON path UNIQUE INDEX can be created, it is not a conflict-selection key for
TRANSACTION UPSERT. Check [UPSERT Constraints](/dbms/tables/transaction/insert-on-duplicate-key-update/).

<a id="read-and-write-costs-ref"></a>

<a id="read-and-write-costs-ref-2"></a>

## Read and write costs {#read-and-write-costs}

Compare with the same data volume, predicate values, and concurrent input rate before and after
index creation. Measure INSERT/UPDATE/DELETE throughput and index space as well as query time. LIMIT
reduces result volume, but ORDER BY is required to fix which rows are returned.

```sql
DROP TABLE ch8_index_event;
DROP TABLE ch8_index_account;
```

Replacing a UNIQUE INDEX with an ordinary index for performance removes uniqueness guarantees. First
verify that results and constraints remain equivalent across tuning changes.
