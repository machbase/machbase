---
type: dbms-v2
title: PIVOT · Turn rows into comparison columns
weight: 80
toc: true
original: /dbms/time-series-sql/pivot/
description: Put temperature and vibration readings from separate rows into columns of a single row for the same time.
---

{{< v2-path "Choose the pivot key" "Time for each row" "Names to use as columns" "Aggregate matching pairs" "Output columns" >}}

For a fixed report layout, specify names and order in the `IN` list. To adapt the columns to new tags, use a [dynamic list](#example-6). Prepare the SQL again and inspect the updated result columns.

{{< dbms_since "v9.0.0" >}}

{{< dbms_since >}} The 8.5 series also supports a single aggregate and a fixed IN list. The 9.0 series adds multiple aggregates, aliases, explicit GROUP BY, and IN (SELECT ...).

Time series are usually stored in the tall form of "tag name, time, value". Comparing the temperatures of three machines side by side, however, needs a **column** per tag. PIVOT spreads tall observations into columns to produce that shape.

```text
Stored rows                    PIVOT result for comparison
K  V                           K1   K2
1  20                          74   12
1  24       ──PIVOT──▶
1  30
2  5
2  7
```

In `TS13_PIVOT`, the three rows with K=1 have values of 20, 24, and 30. The two with K=2 have 5 and 7. No row has K=3. The diagram omits time and sums the whole period. To compare values at each timestamp, keep the time column in the inner SELECT. If devices report at different times, use [SAMPLE BY](/dbms-v2/query/sample/) to align interval starts first.

The column names and order are determined by the following rules.

- **The order written in the `IN` list is exactly the result column order** (example 5).
- With a single aggregate, the IN alias is the column name (`K1`).
- With multiple aggregates, the name is `IN_alias_aggregate_alias`, as in `K1_TOTAL` and `K1_N`. See example 3.
- A cell can also take an expression over an aggregate result, such as `AVG(V)+1` (example 4).

When `GROUP BY` is omitted, **every column left in the input automatically becomes a group key**. That is because only the FOR key and the aggregate arguments are excluded. So one unnecessary column in the derived query splinters the groups and the intended comparison table does not appear. Comparing examples 1 and 7 makes the difference clear. To pin down the axis you want to compare, state `GROUP BY` explicitly.

## Interpret zero and NULL {#interpret-zero-and-null}

| Situation | SUM(V) | COUNT(V) | Interpretation |
|---|---:|---:|---|
| One value of 0 for the key in this group | 0 | 1 | Measured zero |
| All values for the key are NULL | NULL | 0 | No values to sum |
| The group exists but has no rows for this key | NULL | 0 | K3 in [example 3](#example-3) |
| An outer join finds no matching pivot row | NULL | NULL | Entire result row unmatched |

`COUNT(V)` counts only rows with a value. To distinguish all-NULL inputs from a complete absence of inputs, also check the original row count.

## Build the column list from a query {#build-the-column-list-from-a-query}

You can use a SELECT in `IN` to fetch the list of keys ([example 6](#example-6)). **The result columns are fixed when the statement is prepared.** Reusing that statement does not add columns for keys inserted since then.

| Step | Keys in the source | Output columns of the prepared statement |
|---|---|---|
| Prepare for the first time | 1, 2 | 1, 2 |
| Run the same statement after adding key 3 | 1, 2, 3 | 1, 2 |
| Prepare the SQL again | 1, 2, 3 | 1, 2, 3 |

In your application, reread the column list after preparing the SQL again. To add columns to a saved VIEW, [replace its definition](/dbms-v2/sql/syntax/view-syntax/#replace-a-view-definition).

A dynamic IN list lets you avoid hard-coding keys. Column changes require a new prepare. Set the column order with `ORDER BY` in the IN subquery. This SELECT does not allow bind parameters.

Writing the same key twice is ERR-02385 (example 8). Different keys producing the same column name, an empty IN list, and a dynamic IN returning several columns (example 9) are errors too. The string `'NULL'` and SQL NULL are different keys.

The full definition of the writing order and argument restrictions is in [the full PIVOT BNF](/dbms-v2/sql/syntax/pivot-syntax/#pivot-bnf).

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Static series columns and empty cells](#example-1) | Success |
| 2 | [COUNT is 0 in an empty cell](#example-2) | Success |
| 3 | [Several aggregates and the output column order](#example-3) | Success |
| 4 | [A cell expression over an aggregate result](#example-4) | Success |
| 5 | [The IN order is the result column order](#example-5) | Success |
| 6 | [A dynamic IN settled at prepare time](#example-6) | Success |
| 7 | [Forming groups only with an explicit GROUP BY](#example-7) | Success |
| 8 | [A duplicate pivot value is rejected](#example-8) | Expected error |
| 9 | [Several columns from a dynamic IN are rejected](#example-9) | Expected error |

## 1. Static Series Columns and Empty Cells {#example-1}

The K values 1, 2, and 3 are spread into the columns K1, K2, and K3. K1 gives `20 + 24 + 30 = 74` and K2 gives `5 + 7 = 12`. There is no row with K=3, so K3 is NULL. No `GROUP BY` is used and the derived query returns only K and V, so no group key is left and everything aggregates into 1 row.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/01.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

The result is **1 rows**.

| K1 | K2 | K3 |
| --- | --- | --- |
| 74 | 12 | NULL |


## 2. COUNT Is 0 in an Empty Cell {#example-2}

This query changes only the aggregate to `COUNT(V)`. K3 was NULL in example 1. Here it is **0**. A zero count means there was no value to aggregate. Retrieve both expressions to distinguish that case from a `SUM(V)` of zero.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/02.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(COUNT(V) FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

The result is **1 rows**.

| K1 | K2 | K3 |
| --- | --- | --- |
| 3 | 2 | 0 |


## 3. Several Aggregates and the Output Column Order {#example-3}

With two aggregates, the `IN_alias_aggregate_alias` pattern gives `K1_TOTAL`, `K1_N`, `K2_TOTAL`, `K2_N`, and so on. For each key the columns follow the order of the aggregate expressions. K3 shows a NULL total and a count of 0 in the same row, combining the results from examples 1 and 2.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/03.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) AS TOTAL,COUNT(V) AS N FOR K IN (1 AS K1,2 AS K2,3 AS K3));
```

The result is **1 rows**.

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
| --- | --- | --- | --- | --- | --- |
| 74 | 3 | 12 | 2 | NULL | 0 |


## 4. A Cell Expression over an Aggregate Result {#example-4}

A cell can hold an expression over an aggregate result, such as `AVG(V)+1`. K1 gives `74 / 3 + 1 = 25.66666667` and K2 gives `12 / 2 + 1 = 7`. Use it to add a correction or to emit a converted unit.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/04.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(AVG(V)+1 AS ADJUSTED FOR K IN (1 AS K1,2 AS K2));
```

The result is **1 rows**.

| K1_ADJUSTED | K2_ADJUSTED |
| --- | --- |
| 25.66666667 | 7 |


## 5. The IN Order Is the Result Column Order {#example-5}

Writing the IN list in the order `2 AS K2, 1 AS K1` makes the result columns come out as K2 then K1. It follows **the order written**, not the magnitude or the name of the key values. Write the IN list in the order you want to display.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/05.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (2 AS K2,1 AS K1));
```

The result is **1 rows**.

| K2 | K1 |
| --- | --- |
| 12 | 74 |


## 6. A Dynamic IN Settled at Prepare Time {#example-6}

The key list is queried with `IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K)`. No aliases are given, so the column names are the key values themselves, `1` and `2`. That column layout is fixed at prepare time, so even when K=3 data arrives later, re-executing the same prepared statement alone does not add a column.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/06.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN (SELECT DISTINCT K FROM TS13_PIVOT ORDER BY K));
```

The result is **1 rows**.

| 1 | 2 |
| --- | --- |
| 74 | 12 |


## 7. Forming Groups Only with an Explicit GROUP BY {#example-7}

Specifying `GROUP BY ID` yields one row per ID. Each ID has only one K, so a single column is filled and the rest are NULL. IDs 1 to 3 put their values in K1 and IDs 4 to 5 in K2.

Had `GROUP BY` been omitted here, the ID left in the input would automatically have become the group key and given the same result. In other words, to build a comparison table you must either drop ID from the derived query or name only the axis you want with `GROUP BY`. Example 1 is that form.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/07.json)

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

`IN(1 AS A, 1 AS B)` writes the same key 1 twice and is rejected. Even with different aliases there is no way to decide which column the value goes into. The keys in an IN list must differ from each other.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/08.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(1 AS A,1 AS B));
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2385 - PIVOT IN values must be distinct.
```


## 9. Several Columns from a Dynamic IN Are Rejected {#example-9}

The SELECT of the dynamic IN returns two columns, K and V, and is rejected. That query decides only "which keys become columns", so it must return a single column. Write it to return just the key column, as in `SELECT DISTINCT K ...`.

[Download SQL](/assets/dbms-9.0/time-series-sql/pivot/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/pivot/09.json)

```sql
SELECT * FROM (SELECT K,V FROM TS13_PIVOT) PIVOT(SUM(V) FOR K IN(SELECT K,V FROM TS13_PIVOT));
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_PIVOT_SCHEMA_ARITY).
```
