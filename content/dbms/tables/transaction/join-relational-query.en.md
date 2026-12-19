---
type: dbms
title: Join TRANSACTION orders with products, payments and sensors
weight: 110
toc: true
description: Check how missing products, payment history, and readings before and after alarms affect the number of joined rows.
nextstep: tables/transaction/index-performance
aliases:
  - /dbms/rdb-table-usage/join-relational-query/
  - /dbms-9.0/rdb-table-usage/join-relational-query/
---

{{< dbms_since "v8.7.0" >}}

There are two orders, but the product list contains only product 42 and has no entry for 99. To
retain the second order, put orders on the left of a `LEFT JOIN`.

| Question | Why the row count changes |
|---|---|
| Include orders for unregistered products? | In the [product join](#join-design-rdb), `INNER JOIN` excludes the second order |
| Multiple payments for one order? | The [payment join](#joins-between-transaction-tables-ref) can repeat an order once per payment |
| Only readings close to the alarm time? | A [time proximity join](#transaction-sensor-window) with a 5-second limit on either side matches every reading in the interval |

<a id="join-design-rdb"></a>

<a id="transactionlookup-joins-ref"></a>

## TRANSACTION–LOOKUP joins {#transactionlookup-joins}

```sql
CREATE TRANSACTION TABLE ch8_join_order (
    order_id LONG PRIMARY KEY,
    item_id  LONG,
    qty      INTEGER
);
CREATE LOOKUP TABLE ch8_join_product (id LONG PRIMARY KEY, name VARCHAR(64));
CREATE TRANSACTION TABLE ch8_join_payment (order_id LONG PRIMARY KEY, status VARCHAR(16));

INSERT INTO ch8_join_order VALUES (1, 42, 2);
INSERT INTO ch8_join_order VALUES (2, 99, 1);
INSERT INTO ch8_join_product VALUES (42, 'Pump');
INSERT INTO ch8_join_payment VALUES (1, 'PAID');

SELECT o.order_id, p.name, o.qty
  FROM ch8_join_order o JOIN ch8_join_product p ON o.item_id = p.id
 ORDER BY o.order_id;

SELECT o.order_id, p.name, o.qty
  FROM ch8_join_order o LEFT JOIN ch8_join_product p ON o.item_id = p.id
 ORDER BY o.order_id;
```

INNER JOIN returns only order 1. LEFT JOIN returns orders 1 and 2, with a NULL product name for
order 2. The absence of product 99 does not cause a foreign key check to reject the order, so design
any required reference checks separately.

A common mistake is putting a right-side predicate in WHERE after LEFT JOIN. Adding
`WHERE p.name = 'Pump'`, for example, excludes NULL rows. Distinguish predicates for finding matches
from predicates filtering final results.

<a id="joins-between-transaction-tables-ref"></a>

## Joins between TRANSACTION tables {#joins-between-transaction-tables}

```sql
SELECT o.order_id, o.qty, p.status
  FROM ch8_join_order o
  JOIN ch8_join_payment p ON o.order_id = p.order_id
 ORDER BY o.order_id;
```

The query returns one row, (1, 2, PAID). If payment history contains several rows per order, this
result also has multiple rows. Check the relationship and aggregation unit before summing order
amounts after a join to avoid double counting.

<a id="join-with-tag-by-time-proximity-ref"></a>

<a id="transaction-sensor-window"></a>

## Join with TAG by time proximity {#join-with-tag-by-time-proximity}

This example joins every measurement within 5 seconds before or after an alarm.

```sql
CREATE TRANSACTION TABLE ch8_join_alarm (
    alarm_id LONG PRIMARY KEY,
    sensor   VARCHAR(32),
    occurred DATETIME
);
CREATE TAG TABLE ch8_join_sensor (
    name  VARCHAR(32) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

INSERT INTO ch8_join_alarm VALUES (
    1, 'TEMP-01', TO_DATE('2026-01-01 10:00:05', 'YYYY-MM-DD HH24:MI:SS'));
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10);
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:10', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch8_join_sensor VALUES (
    'TEMP-01', TO_DATE('2026-01-01 10:00:11', 'YYYY-MM-DD HH24:MI:SS'), 30);
EXEC TABLE_FLUSH(ch8_join_sensor);
```

Insert three rows and process the practice buffer. Run the following query separately. If it returns
0 rows immediately after input, check [query visibility](/dbms/architecture/visibility/)
and rerun only the `SELECT` below. Do not insert the data again.

```sql
SELECT a.alarm_id, s.time, s.value
  FROM ch8_join_alarm a JOIN ch8_join_sensor s ON a.sensor = s.name
 WHERE s.time >= a.occurred - 5s
   AND s.time <= a.occurred + 5s
 ORDER BY a.alarm_id, s.time;
```

| Measurement time | Difference from alarm at 10:00:05 | Measurement | Result |
|---|---:|---:|---|
| 10:00:00 | 5 seconds earlier | 10 | Lower bound included |
| 10:00:10 | 5 seconds later | 20 | Upper bound included |
| 10:00:11 | 6 seconds later | 30 | Outside range |

Two observations match alarm 1. For just the immediately preceding observation, see [ASOF JOIN](/dbms/cookbook/before-stop/).
For the nearest observation on either side, check selection and tie handling in [NEAREST JOIN](/dbms/cookbook/nearest/).

<a id="join-design-criteria-ref"></a>

## Join design criteria {#join-design-criteria}

Match join-key types and formats, restrict time ranges, then inspect the execution plan. Return only
required columns. Compare access paths before adding functions or conversions to join keys. Do not
assume join order or algorithms match another RDBMS.

Even where a join between table types is allowed, other tables do not share the TRANSACTION table’s
transaction snapshot. Joining current LOOKUP descriptions also cannot reproduce descriptions from
the time of an event.

```sql
DROP TABLE ch8_join_sensor;
DROP TABLE ch8_join_alarm;
DROP TABLE ch8_join_payment;
DROP TABLE ch8_join_product;
DROP TABLE ch8_join_order;
```

If the result count differs from expectations, compare the pre-join counts and the number of matching
rows per key. This helps identify which part of the query to change.
