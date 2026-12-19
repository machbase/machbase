---
type: dbms
title: When to use TRANSACTION and how to roll back
weight: 10
toc: true
description: Remove three items from a stock of ten and roll back. Check the number of updated rows and compare other table types.
nextstep: tables/transaction/table-structure-schema
aliases:
  - /dbms/rdb-table-usage/overview-use-criteria/
  - /dbms/rdb-table-usage/patterns-scenarios/
  - /dbms-9.0/rdb-table-usage/overview-use-criteria/
  - /dbms-9.0/rdb-table-usage/patterns-scenarios/
---

{{< dbms_since "v8.7.0" >}}

Stock for part 42 is 10 units. What happens if you issue 3 units and cancel the change on the same
connection? Check for **10** before, **7** immediately after the update and **10** after rollback.

Consider TRANSACTION for frequent status or inventory changes that you may need to roll back together.
Store raw sensor readings separately in [TAG](/dbms/tables/tag/) and alarms in [LOG](/dbms/tables/log/),
then [join them to business data](/dbms/tables/transaction/join-relational-query/) as needed.

<a id="overview-rdb-characteristics"></a>

<a id="transaction-table-characteristics-ref"></a>

## TRANSACTION table characteristics {#transaction-table-characteristics}

TRANSACTION supports SELECT, INSERT, UPDATE, DELETE, PRIMARY KEY, UNIQUE INDEX and secondary indexes.
It is available only in Standard Edition. The three forms below create the same kind of table.

| Syntax | Meaning |
|---|---|
| CREATE TABLE | Create a TRANSACTION table by omitting the type |
| CREATE TRANSACTION TABLE | Create with an explicit type |
| CREATE TXN TABLE | Create with the abbreviated syntax |

In public documentation and operations scripts, prefer CREATE TRANSACTION TABLE so the type is
explicit. Cluster Edition does not support any of the three forms above. Use CREATE LOG TABLE explicitly for LOG.

<a id="overview-rdb-use-criteria"></a>
<a id="use-cases-rdb"></a>

<a id="state-changes-and-rollback-ref"></a>

## State changes and rollback {#state-changes-and-rollback}

```sql
CREATE TRANSACTION TABLE ch8_overview (
    item_id LONG PRIMARY KEY,
    qty     INTEGER NOT NULL
);
INSERT INTO ch8_overview VALUES (42, 10);

BEGIN;
UPDATE ch8_overview SET qty = qty - 3 WHERE item_id = 42 AND qty >= 3;
SELECT item_id, qty FROM ch8_overview;
ROLLBACK;

SELECT item_id, qty FROM ch8_overview;
DROP TABLE ch8_overview;
```

On the same connection, the quantity is 7 inside the transaction and 10 after ROLLBACK. The business
rule `qty >= 3` prevents updates when stock is insufficient.

An UPDATE can succeed as SQL without completing the business operation. If no rows match, it may
change 0 rows. Have the application check that exactly 1 row changed before continuing or deciding
to roll back. With only 2 units in stock, the shipment predicate fails and 0 rows change. In that
case, skip the shipment record as well.

<a id="overview-rdb-not-use"></a>

<a id="comparison-with-other-tables-ref"></a>

## Comparison with other tables {#comparison-with-other-tables}

| Main requirement | Table to consider first |
|---|---|
| Measurements by sensor name and ROLLUP | TAG |
| Original logs and events kept without updates | LOG |
| Small current reference datasets | LOOKUP |
| Relational DML and explicit transactions | TRANSACTION |
| In-memory state that may be lost on restart | VOLATILE |

TRANSACTION can hold equipment inspection state, business history, and separate summary results. For
bulk source collection, compare throughput and ingestion paths with TAG/LOG. TRANSACTION also
supports Append, but do not assume identical throughput or batch boundaries. See
[Ingestion Methods](/dbms/tables/transaction/data-input-mutation/).

LOOKUP does not replace every TRANSACTION feature. If relational transactions are required in
Cluster, consider an architecture that includes a separate RDBMS.

<a id="overview-rdb-design-flow"></a>

<a id="design-criteria-ref"></a>

## Design criteria {#design-criteria}

Distinguish the key identifying one row from the business key used to prevent duplicates. You might
use a PRIMARY KEY for an internal number and a UNIQUE INDEX for a separate identifier such as an
external system code. Automatic numbering alone does not prevent duplicate business keys.

Next, define frequent WHERE predicates and business success criteria. Decide where transactions end
and what to check after errors so concurrent requests or connection failures have clear handling.
Read [Schema](/dbms/tables/transaction/table-structure-schema/) together with [Transactions](/dbms/tables/transaction/transaction/).
