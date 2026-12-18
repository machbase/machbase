---
type: dbms-v2
title: Selection aggregates and compensated sums
weight: 70
toc: true
original: /dbms/time-series-sql/aggregates/
description: Find when a maximum occurred and check whether a sum lost a small value.
---

{{< dbms_since "v9.0.0" >}}

To find the **temperature** when an alarm was most severe, select the row with the highest severity `Q` and return the temperature `V` from that row. `MAX(V)` answers a different question. It gives you the highest temperature.

| Result you need | Expression to use |
|---|---|
| Highest temperature | `MAX(V)` |
| Temperature in the row with the highest severity Q | [ARG_MAX(V,Q)](/dbms-v2/sql/functions/arg-max/) |
| First valid temperature in chronological order | [FIRST_NOT_NULL(V)](/dbms-v2/sql/functions/first-not-null/) |
| Check for a lost small value when large positive and negative numbers cancel out | [Compare SUM, KSUM, and NSUM](#example-7) |

| Function | Meaning |
|---|---|
| FIRST_NOT_NULL(value) | The first non-NULL value in input order |
| LAST_NOT_NULL(value) | The last non-NULL value in input order |
| ARG_MIN(value,key) | The value of the row with the minimum valid key |
| ARG_MAX(value,key) | The value of the row with the maximum valid key |
| KSUM(value) | A floating-point sum that uses a correction term |
| NSUM(value) | A sum that corrects the accumulation of values of differing magnitude |

The "first" and "last" of `FIRST_NOT_NULL` and `LAST_NOT_NULL` mean **input order, not time**. They do not sort by time automatically, so fix the order with an `ORDER BY` in the derived query. Without one the result can vary (compare examples 1 and 2).

`ARG_MIN` and `ARG_MAX` follow two rules.

- When comparison keys tie, the aggregate keeps **the first row it receives**. Changing the input order can change the result, as in example 2.
- If the value in the selected row is NULL, the function **returns NULL**. It stops at that row even if another candidate has a value. See `ARG_MAX` in example 1.

Rows with a NULL or NaN comparison key are ineligible.

The result keeps the type of the selected value, including the precision and scale of a DECIMAL or the elements of an array. With no input, the result is NULL. You cannot use an array itself as the comparison key for `ARG_MIN` or `ARG_MAX`.

KSUM uses the Kahan algorithm and NSUM the Neumaier algorithm; both convert the input to DOUBLE and return a DOUBLE. NULL and non-finite values are excluded. When there is no valid input, or the accumulation and final result are non-finite, the answer is NULL.

A corrected sum is still finite-precision floating-point arithmetic. It reduces the error without guaranteeing a mathematically exact answer on every input (example 7). When you need exact decimal arithmetic, as with money, consider the DECIMAL type rather than a corrected sum.

For argument order and restrictions, see [Syntax for selection aggregates and compensated sums](/dbms-v2/sql/functions/aggregation/#first_not_null).

Here is how to read the columns of `TS13_AGG` as temperatures and alarm severity levels.

| ID | Group K | Temperature V | Severity Q | What matters for row selection |
|---:|---:|---:|---:|---|
| 1 | 1 | NULL | 4 | Highest severity, no temperature reading at this instant |
| 2 | 1 | 20 | 2 | First row with severity 2 in ascending ID order |
| 3 | 1 | 30 | 2 | First row with severity 2 in descending ID order |
| 4 | 1 | 40 | NULL | Temperature available, excluded from the severity comparison |
| 5 | 2 | NULL | NULL | Separate group with neither a value nor a comparison key |

The [compensated sum example](#example-7) uses a separate table, `TS13_SUM`, created by the same setup script.

Review the [shared setup and cleanup steps](/dbms-v2/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Select by input order and minimum or maximum key](#example-1) | Success |
| 2 | [Tie selection with the input order reversed](#example-2) | Success |
| 3 | [Excluding NULL values from the input explicitly](#example-3) | Success |
| 4 | [Every value and key is NULL](#example-4) | Success |
| 5 | [An aggregate with no input](#example-5) | Success |
| 6 | [Preserving the DECIMAL payload type](#example-6) | Success |
| 7 | [Comparing KSUM and NSUM under large-value cancellation](#example-7) | Success |
| 8 | [A corrected sum over ordinary valid observations](#example-8) | Success |
| 9 | [Use an array as a selection key](#example-9) | Expected error |
| 10 | [Call a selection aggregate with the wrong number of arguments](#example-10) | Expected error |

## 1. Select by input order and minimum or maximum key {#example-1}

`ORDER BY ID` fixes the input order. Compare the four results.

- `FIRST_NOT_NULL(V)` skips the NULL in the first row and returns 20.
- `LAST_NOT_NULL(V)` returns 40, the last non-NULL value.
- `ARG_MIN(V,Q)` looks for the smallest Q, which is 2. Two rows have that key. The first one has V = 20.
- `ARG_MAX(V,Q)` selects the first row, which has the highest Q, 4. Its V is NULL, so the result is **NULL**.

That last result matters especially. It does not move on to another row that has a value, so a NULL from `ARG_MAX` can mean "the selected row's value is NULL" rather than "there was no candidate".

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/01.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/01.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | NULL |


## 2. Tie Selection with the Input Order Reversed {#example-2}

Reversing the input with `ORDER BY ID DESC` changes three results. `FIRST_NOT_NULL` now returns 40 and `LAST_NOT_NULL` returns 20, the reverse of example 1. Of the two rows tied for minimum Q, the one with V = 30 comes first, so `ARG_MIN(V,Q)` returns 30.

The data is the same yet the result differs, so always fix the input order with an `ORDER BY` when using these functions. Without one the result can change from run to run.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/02.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/02.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID DESC) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 40 | 20 | 30 | NULL |


## 3. Excluding NULL Values from the Input Explicitly {#example-3}

Rows whose V is NULL are filtered first with `WHERE V IS NOT NULL`. `ARG_MAX(V,Q)`, which was NULL in example 1, now returns 20. That is because the row with Q=4 left the input, making 2 the largest remaining key. When you want "the largest key among rows that have a value", filter the input up front like this.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/03.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/03.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE V IS NOT NULL ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | 20 |


## 4. Every Value and Key Is NULL {#example-4}

The single row with K=2 has NULL for both V and Q, so all four results are NULL. `FIRST_NOT_NULL` is NULL because there is no non-NULL value, and `ARG_MIN` and `ARG_MAX` are NULL because there is no valid key.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/04.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/04.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE K=2 ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 5. An Aggregate with No Input {#example-5}

Leaving no rows at all with `ID<0` likewise gives all NULLs. The result matches example 4, so a NULL alone cannot distinguish "there was no input" from "there was input and the value was NULL". When you must tell them apart, query `COUNT(*)` alongside.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/05.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/05.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE ID<0 ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 6. Preserving the DECIMAL Payload Type {#example-6}

Running the same aggregates on the DECIMAL column P gives 20.25, 40.25, and 20.25. A selection aggregate does not convert the chosen value to DOUBLE; it **keeps the original type and precision as they are**. An ARRAY payload is likewise preserved. That means no digits are shaved off when you select a money column.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/06.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/06.json)

```sql
SELECT FIRST_NOT_NULL(P),LAST_NOT_NULL(P),ARG_MIN(P,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(P) | LAST_NOT_NULL(P) | ARG_MIN(P,Q) |
| --- | --- | --- |
| 20.25 | 40.25 | 20.25 |


## 7. Comparing KSUM and NSUM under Large-Value Cancellation {#example-7}

The input is `1e16`, `1`, and `-1e16`, and the mathematically exact answer is **1**. Adding 1 to 1e16 loses the 1 entirely to the representation limit of DOUBLE, and subtracting 1e16 from that state leaves 0.

| Function | Result | Explanation |
|---|---|---|
| `SUM` | 0 | Adds without correction and loses the 1. |
| `KSUM` | 0 | Even the Kahan correction cannot recover the 1 in this order. |
| `NSUM` | 1 | The Neumaier correction recovers the 1 and gives the exact answer. |

KSUM is not always better than SUM, nor is NSUM always exact. For sums whose values differ widely in magnitude, compare all three results on your real data like this.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/07.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/07.json)

```sql
SELECT SUM(V),KSUM(V),NSUM(V) FROM (SELECT ID,V FROM TS13_SUM ORDER BY ID) s;
```

The result is **1 rows**.

| SUM(V) | KSUM(V) | NSUM(V) |
| --- | --- | --- |
| 0 | 0 | 1 |


## 8. A Corrected Sum over Ordinary Valid Observations {#example-8}

The V values with K=1 are NULL, 20, 30, and 40, and both KSUM and NSUM give 90. NULLs are excluded from the addition, and when the magnitudes do not differ much the two algorithms agree. That means there is no particular need for a corrected sum over ordinary measurement values.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/08.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/08.json)

```sql
SELECT KSUM(V),NSUM(V) FROM TS13_AGG WHERE K=1;
```

The result is **1 rows**.

| KSUM(V) | NSUM(V) |
| --- | --- |
| 90 | 90 |


## 9. Using an ARRAY as the Selection Key Is Rejected {#example-9}

An ARRAY cannot be ordered on a single scale and so cannot serve as a comparison key. An ARRAY can be the value but not the key, so the types supported for value and for key differ.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/09.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/09.json)

```sql
SELECT ARG_MIN(V,AR) FROM TS13_RAW;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2037 - Function [ARG_MIN] argument data type does not match.
```


## 10. A Selection Aggregate with the Wrong Argument Count {#example-10}

`ARG_MAX` takes two arguments, a value and a key. Called with one argument there is no way to know what to select by, so it is rejected. When you simply need the maximum value, use `MAX`.

[Download SQL](/assets/dbms-9.0/time-series-sql/aggregates/10.sql) · [Full result JSON](/assets/dbms-v2/en/9.0/time-series-sql/aggregates/10.json)

```sql
SELECT ARG_MAX(V) FROM TS13_AGG;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2036 - Function [ARG_MAX] has an invalid argument.
```
