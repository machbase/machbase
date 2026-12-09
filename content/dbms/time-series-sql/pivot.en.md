---
type: docs
title: '13.8 Comparing Time Series with PIVOT'
weight: 80
toc: true
aliases:
  - /dbms-8.9/time-series-sql/pivot/
---

{{< dbms_since "v8.9.0" >}}

{{< dbms_since >}} A single aggregate with a static IN list is available from the 8.5 series. The 8.9 series adds multiple aggregates, aliases, explicit GROUP BY and IN (SELECT ...).

Time series are usually stored in the tall form of "tag name, time, value".
Comparing the temperatures of three machines side by side, however, needs a **column** per tag.
PIVOT spreads tall observations into columns to produce that shape.

```text
tall form (stored)             PIVOT result (comparison)
K  V                           K1   K2
1  20                          74   12
1  24       ──PIVOT──▶
1  30
2  5
2  7
```

The examples below use TS13_PIVOT. The V of the three rows with K=1 are 20, 24, and 30, and the two
rows with K=2 are 5 and 7. There is no row with K=3.

The column names and order are determined by the following rules.

- **The order written in the `IN` list is exactly the result column order** (example 5).
- With a single aggregate, the IN alias is the column name (`K1`).
- With several aggregates it becomes `INalias_aggregatealias` (`K1_TOTAL`, `K1_N`). See example 3.
- A cell can also take an expression over an aggregate result, such as `AVG(V)+1` (example 4).

When `GROUP BY` is omitted, **every column left in the input automatically becomes a group key**.
That is because only the FOR key and the aggregate arguments are excluded.
So one unnecessary column in the derived query splinters the groups and the intended comparison
table does not appear. Comparing examples 1 and 7 makes the difference clear.
To pin down the axis you want to compare, state `GROUP BY` explicitly.

The value in an empty cell depends on the aggregate function.
`COUNT` gives 0 while `SUM` and `AVG` give NULL (examples 1 and 2).
A NULL that arose because the group itself was absent means something different from a NULL from an
unmatched OUTER JOIN, so keep them apart.

A SELECT can be written in place of `IN` to query the key list (example 6).
**The result column layout is fixed at prepare time**, however.
Re-executing the same prepared statement does not add columns for keys created in the meantime.
When new columns are needed, prepare again.

A dynamic IN is therefore not "a feature that grows the columns on every execution".
It is a feature that saves you from writing the key list in code.
The column order is set by the `ORDER BY` of the IN SELECT, and that SELECT cannot take binds.

Writing the same key twice is ERR-02385 (example 8).
Different keys producing the same column name, an empty IN list, and a dynamic IN returning several
columns (example 9) are errors too.
The string `'NULL'` and SQL NULL are different keys.

The full definition of the writing order and argument restrictions is in
[the full PIVOT BNF](../../reference/sql/syntax/pivot-syntax/#pivot-bnf).

Check [the common setup and cleanup](../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Static series columns and empty cells](#example-1) | Working |
| 2 | [COUNT is 0 in an empty cell](#example-2) | Working |
| 3 | [Several aggregates and the output column order](#example-3) | Working |
| 4 | [A cell expression over an aggregate result](#example-4) | Working |
| 5 | [The IN order is the result column order](#example-5) | Working |
| 6 | [A dynamic IN settled at prepare time](#example-6) | Working |
| 7 | [Forming groups only with an explicit GROUP BY](#example-7) | Working |
| 8 | [A duplicate pivot value is rejected](#example-8) | Error check |
| 9 | [Several columns from a dynamic IN are rejected](#example-9) | Error check |

## 1. Static Series Columns and Empty Cells {#example-1}

The K values 1, 2, and 3 are spread into the columns K1, K2, and K3.
K1 gives `20 + 24 + 30 = 74` and K2 gives `5 + 7 = 12`.
There is no row with K=3, so K3 is NULL.
No `GROUP BY` is used and the derived query returns only K and V, so no group key is left and
everything aggregates into 1 row.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/01.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

The result is **1 rows**.

| K1 | K2 | K3 |
| --- | --- | --- |
| 74 | 12 | NULL |


## 2. COUNT Is 0 in an Empty Cell {#example-2}

Only the aggregate is changed to `COUNT(V)` in the same arrangement.
K3 was NULL in example 1 but is **0** here.
COUNT's answer to "there were 0 rows" is 0, and SUM's answer to "there was nothing to add" is NULL.
When you want empty cells shown as 0, query COUNT alongside to tell them apart.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/02.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(COUNT(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

The result is **1 rows**.

| K1 | K2 | K3 |
| --- | --- | --- |
| 3 | 2 | 0 |


## 3. Several Aggregates and the Output Column Order {#example-3}

With two aggregates the column names become `INalias_aggregatealias`, coming out in the order
`K1_TOTAL`, `K1_N`, `K2_TOTAL`, `K2_N`, and so on.
Each key gets its columns in the order of the aggregate expressions, so the output is grouped by
key.
For K3, TOTAL is NULL and N is 0, so the difference between examples 1 and 2 appears together in
one row.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/03.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) AS TOTAL,COUNT(V) AS N FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

The result is **1 rows**.

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
| --- | --- | --- | --- | --- | --- |
| 74 | 3 | 12 | 2 | NULL | 0 |


## 4. A Cell Expression over an Aggregate Result {#example-4}

A cell can hold an expression over an aggregate result, such as `AVG(V)+1`.
K1 gives `74 / 3 + 1 = 25.66666667` and K2 gives `12 / 2 + 1 = 7`.
Use it to add a correction or to emit a converted unit.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/04.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(AVG(V)+1 AS ADJUSTED FOR K IN (1 AS K1,2 AS K2));
```

The result is **1 rows**.

| K1_ADJUSTED | K2_ADJUSTED |
| --- | --- |
| 25.66666667 | 7 |


## 5. The IN Order Is the Result Column Order {#example-5}

Writing the IN list in the order `2 AS K2, 1 AS K1` makes the result columns come out as K2 then
K1.
It follows **the order written**, not the magnitude or the name of the key values.
Write the IN list in the order you want to display.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/05.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (2 AS K2,1 AS K1));
```

The result is **1 rows**.

| K2 | K1 |
| --- | --- |
| 12 | 74 |


## 6. A Dynamic IN Settled at Prepare Time {#example-6}

The key list is queried with `IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K)`.
No aliases are given, so the column names are the key values themselves, `1` and `2`.
That column layout is fixed at prepare time, so even when K=3 data arrives later, re-executing the
same prepared statement alone does not add a column.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/06.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K));
```

The result is **1 rows**.

| 1 | 2 |
| --- | --- |
| 74 | 12 |


## 7. Forming Groups Only with an Explicit GROUP BY {#example-7}

Specifying `GROUP BY ID` yields one row per ID.
Each ID has only one K, so a single column is filled and the rest are NULL.
IDs 1 to 3 put their values in K1 and IDs 4 to 5 in K2.

Had `GROUP BY` been omitted here, the ID left in the input would automatically have become the group
key and given the same result. In other words, to build a comparison table you must either drop ID
from the derived query or name only the axis you want with `GROUP BY`. Example 1 is that form.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/07.json)

```sql
SELECT * FROM (SELECT ID,K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS K1,2 AS K2) GROUP BY ID) ORDER BY ID;
```

The result is **5 rows**.

| ID | K1 | K2 |
| --- | --- | --- |
| 1 | 20 | NULL |
| 2 | 24 | NULL |
| 3 | 30 | NULL |
| 4 | NULL | 5 |
| 5 | NULL | 7 |


## 8. A Duplicate Pivot Value Is Rejected {#example-8}

`IN(1 AS A, 1 AS B)` writes the same key 1 twice and is rejected.
Even with different aliases there is no way to decide which column the value goes into.
The keys in an IN list must differ from each other.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/08.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS A,1 AS B));
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2385 - PIVOT IN values must be distinct.
```


## 9. Several Columns from a Dynamic IN Are Rejected {#example-9}

The SELECT of the dynamic IN returns two columns, K and V, and is rejected.
That query decides only "which keys become columns", so it must return a single column.
Write it to return just the key column, as in `SELECT DISTINCT K ...`.

[Download SQL](/assets/dbms-8.9/time-series-sql/pivot/09.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/pivot/09.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(SELECT K,V FROM TS13_PIVOT));
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_PIVOT_SCHEMA_ARITY).
```
