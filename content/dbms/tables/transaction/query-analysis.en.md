---
type: dbms
title: Query and aggregate orders in TRANSACTION
weight: 50
toc: true
description: Order rows with matching timestamps and check filters by status and date, product joins, and JSON paths.
nextstep: tables/transaction/join-relational-query
aliases:
  - /dbms/rdb-table-usage/query-analysis/
  - /dbms-9.0/rdb-table-usage/query-analysis/
---

{{< dbms_since "v8.7.0" >}}

Find pending orders for January 1. Both orders 1001 and 1002 are timestamped 10:00. Sorting by
time alone leaves their relative order undefined, so use the order number as the second sort key.

| Order | Purpose of the sample |
|---|---|
| 1001, 1002 | Same time, different products. Compare sort order and product names. |
| 1003 | Shipped at midnight on January 2. Excluded from the January 1 pending list. |

Start with [time ranges and sorting](#query-rdb-filter-sort-limit). If joining changes the count,
check [how orders match products](/dbms/tables/transaction/join-relational-query/).

<a id="query-rdb-basic-select"></a>

<a id="prepare-example-data-ref"></a>

## Prepare example data {#prepare-example-data}

```sql
CREATE TRANSACTION TABLE ch8_query (
    order_id LONG PRIMARY KEY,
    customer VARCHAR(32),
    item_id  LONG,
    amount   DECIMAL(18,2),
    status   VARCHAR(16),
    ordered  DATETIME
);
CREATE TRANSACTION TABLE ch8_query_product (id LONG PRIMARY KEY, name VARCHAR(64));
INSERT INTO ch8_query_product VALUES (42, 'Pump');
INSERT INTO ch8_query_product VALUES (43, 'Valve');

INSERT INTO ch8_query VALUES (
    1001, 'C-01', 42, 10.25, 'PENDING', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_query VALUES (
    1002, 'C-01', 43, 20.50, 'PENDING', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_query VALUES (
    1003, 'C-02', 42, 30.75, 'SHIPPED', TO_DATE('2026-01-02', 'YYYY-MM-DD'));

SELECT order_id, amount, status FROM ch8_query WHERE order_id = 1001;
```

The query returns 1001, 10.25, PENDING.

<a id="query-rdb-filter-sort-limit"></a>

<a id="time-predicates-and-sorting-ref"></a>

## Time predicates and sorting {#time-predicates-and-sorting}

```sql
SELECT order_id, amount FROM ch8_query
 WHERE ordered >= TO_DATE('2026-01-01', 'YYYY-MM-DD')
   AND ordered <  TO_DATE('2026-01-02', 'YYYY-MM-DD')
   AND status = 'PENDING'
 ORDER BY ordered DESC, order_id DESC
 LIMIT 1;
```

The query selects only row 1002. Even when ordered is the same, order_id fixes the order. LIMIT
alone cannot ensure the order you want. In consecutive daily reports, include the start and exclude
the end to prevent duplicate boundary rows. TRANSACTION tables have neither the LOG-specific DURATION
clause nor the automatic _arrival_time column.

<a id="query-rdb-join"></a>

<a id="join-with-reference-data-ref"></a>

## Join with reference data {#join-with-reference-data}

```sql
SELECT o.order_id, p.name, o.amount
  FROM ch8_query o JOIN ch8_query_product p ON o.item_id = p.id
 WHERE o.customer = 'C-01'
 ORDER BY o.order_id;
```

Results are (1001, Pump, 10.25) and (1002, Valve, 20.50). This INNER JOIN excludes orders without
reference data. Duplicate keys on the other side multiply results, so also check key uniqueness. For
joins with other table types, see [JOIN Examples](/dbms/tables/transaction/join-relational-query/).

<a id="query-rdb-aggregation"></a>

<a id="aggregate-queries-ref"></a>

## Aggregate queries {#aggregate-queries}

```sql
SELECT status, COUNT(*) AS cnt, SUM(amount) AS total_amount
  FROM ch8_query GROUP BY status ORDER BY status;
```

PENDING has 2 rows totaling 30.75. SHIPPED has 1 row totaling 30.75. An index alone cannot accelerate
every aggregate. Check the range, number of groups and amount returned. For recurring reports,
consider stored summaries.

<a id="query-rdb-json"></a>

<a id="json-path-queries-ref"></a>

## JSON path queries {#json-path-queries}

```sql
CREATE TRANSACTION TABLE ch8_query_json (id INTEGER PRIMARY KEY, state JSON);
INSERT INTO ch8_query_json VALUES (1, '{"status":"ALARM","score":90}');
INSERT INTO ch8_query_json VALUES (2, '{"status":"NORMAL","score":10}');
INSERT INTO ch8_query_json VALUES (3, '{"score":20}');

SELECT id, state->'$.status' AS status FROM ch8_query_json
 WHERE state->'$.status' = 'ALARM'
 ORDER BY id;
```

Only row 1 is selected. Include separate samples for missing paths and differing predicate values.
Distinguish arrow-path string comparisons from numeric extraction function comparisons. For
frequently used paths, consider
[JSON Path Indexes](/dbms/tables/transaction/index-performance/#index-strategy-rdb-json-path).

<a id="query-rdb-performance"></a>

<a id="indexes-and-execution-plans-ref"></a>

## Indexes and execution plans {#indexes-and-execution-plans}

```sql
CREATE INDEX ch8_query_status_time ON ch8_query(status, ordered);
EXPLAIN SELECT order_id FROM ch8_query
 WHERE status = 'PENDING'
   AND ordered >= TO_DATE('2026-01-01', 'YYYY-MM-DD');
```

Match the predicates to the leading columns of the composite index, then check `EXPLAIN` to see
whether the query actually uses that index.

```sql
DROP TABLE ch8_query_json;
DROP TABLE ch8_query_product;
DROP TABLE ch8_query;
```

If results differ, check source row counts, WHERE predicates, and sort keys in order before
analyzing complex aggregates or joins.
