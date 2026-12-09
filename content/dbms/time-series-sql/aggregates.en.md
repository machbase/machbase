---
type: docs
title: '13.7 Selection Aggregates and Corrected Sums'
weight: 70
toc: true
aliases:
  - /dbms-8.9/time-series-sql/aggregates/
---

{{< dbms_since "v8.9.0" >}}

This section covers two separate problems.

The first is needing **"the value of another column, in the row chosen by some criterion"**.
`MAX(VALUE)` gives you the largest value but not "the machine name at the largest value".
`ARG_MAX(machine, VALUE)` separates the value from the selection criterion and gives that answer.

The second is **a sum mixing large and small numbers**.
Floating-point addition loses the small values when the magnitudes differ widely.
KSUM and NSUM collect the discarded digits separately to reduce the error.

| Function | Meaning |
|---|---|
| FIRST_NOT_NULL(value) | The first non-NULL value in input order |
| LAST_NOT_NULL(value) | The last non-NULL value in input order |
| ARG_MIN(value,key) | The value of the row with the minimum valid key |
| ARG_MAX(value,key) | The value of the row with the maximum valid key |
| KSUM(value) | A floating-point sum that uses a correction term |
| NSUM(value) | A sum that corrects the accumulation of values of differing magnitude |

The "first" and "last" of `FIRST_NOT_NULL` and `LAST_NOT_NULL` mean **input order, not time**.
They do not sort by time automatically, so fix the order with an `ORDER BY` in the derived query.
Without one the result can vary (compare examples 1 and 2).

`ARG_MIN` and `ARG_MAX` follow two rules.

- On a tie in key, **the row that came first in the input** is kept.
- If the selected row's value is NULL, **NULL is returned as is**.
  It does not move on to the next candidate that has a value (the `ARG_MAX` of example 1).

Rows whose key is NULL or NaN are excluded from the candidates.

A selection result preserves the value's type, including DECIMAL precision and scale and an ARRAY
payload. An empty input gives NULL. An ARRAY cannot be used as the comparison key of ARG_MIN or
ARG_MAX.

KSUM uses the Kahan algorithm and NSUM the Neumaier algorithm; both convert the input to DOUBLE and
return a DOUBLE. NULL and non-finite values are excluded. When there is no valid input, or the
accumulation and final result are non-finite, the answer is NULL.

A corrected sum is still finite-precision floating-point arithmetic.
It reduces the error without guaranteeing a mathematically exact answer on every input (example 7).
When you need exact decimal arithmetic, as with money, consider the DECIMAL type rather than a
corrected sum.

The full definition of the writing order and argument restrictions is in
[the syntax of the selection aggregate and corrected sum functions](../../reference/sql/functions/aggregation/#first_not_null).

The examples below use TS13_AGG. The V of the four rows with K=1 are NULL, 20, 30, and 40 in order,
and their Q are 4, 2, 2, and NULL. The single row with K=2 has NULL for both V and Q.

Check [the common setup and cleanup](../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Selecting by input order and by extreme key](#example-1) | Working |
| 2 | [Tie selection with the input order reversed](#example-2) | Working |
| 3 | [Excluding NULL values from the input explicitly](#example-3) | Working |
| 4 | [Every value and key is NULL](#example-4) | Working |
| 5 | [An aggregate with no input](#example-5) | Working |
| 6 | [Preserving the DECIMAL payload type](#example-6) | Working |
| 7 | [Comparing KSUM and NSUM under large-value cancellation](#example-7) | Working |
| 8 | [A corrected sum over ordinary valid observations](#example-8) | Working |
| 9 | [Using an ARRAY as the selection key is rejected](#example-9) | Error check |
| 10 | [A selection aggregate with the wrong argument count](#example-10) | Error check |

## 1. Selecting by Input Order and by Extreme Key {#example-1}

The order is fixed with `ORDER BY ID`. Read the four results one by one.

- `FIRST_NOT_NULL(V)` skips the NULL in the first row and returns 20.
- `LAST_NOT_NULL(V)` is the last non-NULL, 40.
- `ARG_MIN(V,Q)` looks for the row whose Q is the smallest, 2. There are two such rows, so it is
  20, the V of the one that came first.
- `ARG_MAX(V,Q)` picks the first row whose Q is the largest, 4, and that row's V is NULL, so the
  result is **NULL**.

That last result matters especially. It does not move on to another row that has a value, so a NULL
from `ARG_MAX` can mean "the selected row's value is NULL" rather than "there was no candidate".

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/01.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | NULL |


## 2. Tie Selection with the Input Order Reversed {#example-2}

Only the order is reversed with `ORDER BY ID DESC`, yet three results change.
`FIRST_NOT_NULL` becomes 40 and `LAST_NOT_NULL` 20, exactly the opposite of example 1, and
`ARG_MIN(V,Q)` becomes 30, the V of whichever tied row comes first in this order.

The data is the same yet the result differs, so always fix the input order with an `ORDER BY` when
using these functions. Without one the result can change from run to run.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/02.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID DESC) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 40 | 20 | 30 | NULL |


## 3. Excluding NULL Values from the Input Explicitly {#example-3}

Rows whose V is NULL are filtered first with `WHERE V IS NOT NULL`.
`ARG_MAX(V,Q)`, which was NULL in example 1, now returns 20.
That is because the row with Q=4 left the input, making 2 the largest remaining key.
When you want "the largest key among rows that have a value", filter the input up front like this.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/03.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE V IS NOT NULL ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| 20 | 40 | 20 | 20 |


## 4. Every Value and Key Is NULL {#example-4}

The single row with K=2 has NULL for both V and Q, so all four results are NULL.
`FIRST_NOT_NULL` is NULL because there is no non-NULL value, and `ARG_MIN` and `ARG_MAX` are NULL
because there is no valid key.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/04.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE K=2 ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 5. An Aggregate with No Input {#example-5}

Leaving no rows at all with `ID<0` likewise gives all NULLs.
The result matches example 4, so a NULL alone cannot distinguish "there was no input" from "there
was input and the value was NULL".
When you must tell them apart, query `COUNT(*)` alongside.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/05.json)

```sql
SELECT FIRST_NOT_NULL(V),LAST_NOT_NULL(V),ARG_MIN(V,Q),ARG_MAX(V,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG WHERE ID<0 ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(V) | LAST_NOT_NULL(V) | ARG_MIN(V,Q) | ARG_MAX(V,Q) |
| --- | --- | --- | --- |
| NULL | NULL | NULL | NULL |


## 6. Preserving the DECIMAL Payload Type {#example-6}

Running the same aggregates on the DECIMAL column P gives 20.25, 40.25, and 20.25.
A selection aggregate does not convert the chosen value to DOUBLE; it **keeps the original type and
precision as they are**.
An ARRAY payload is likewise preserved.
That means no digits are shaved off when you select a money column.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/06.json)

```sql
SELECT FIRST_NOT_NULL(P),LAST_NOT_NULL(P),ARG_MIN(P,Q) FROM (SELECT ID,K,V,Q,P FROM TS13_AGG  ORDER BY ID) s;
```

The result is **1 rows**.

| FIRST_NOT_NULL(P) | LAST_NOT_NULL(P) | ARG_MIN(P,Q) |
| --- | --- | --- |
| 20.25 | 40.25 | 20.25 |


## 7. Comparing KSUM and NSUM under Large-Value Cancellation {#example-7}

The input is `1e16`, `1`, and `-1e16`, and the mathematically exact answer is **1**.
Adding 1 to 1e16 loses the 1 entirely to the representation limit of DOUBLE, and subtracting 1e16
from that state leaves 0.

| Function | Result | Explanation |
|---|---|---|
| `SUM` | 0 | Adds without correction and loses the 1. |
| `KSUM` | 0 | Even the Kahan correction cannot recover the 1 in this order. |
| `NSUM` | 1 | The Neumaier correction recovers the 1 and gives the exact answer. |

KSUM is not always better than SUM, nor is NSUM always exact.
For sums whose values differ widely in magnitude, compare all three results on your real data like
this.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/07.json)

```sql
SELECT SUM(V),KSUM(V),NSUM(V) FROM (SELECT ID,V FROM TS13_SUM ORDER BY ID) s;
```

The result is **1 rows**.

| SUM(V) | KSUM(V) | NSUM(V) |
| --- | --- | --- |
| 0 | 0 | 1 |


## 8. A Corrected Sum over Ordinary Valid Observations {#example-8}

The V values with K=1 are NULL, 20, 30, and 40, and both KSUM and NSUM give 90.
NULLs are excluded from the addition, and when the magnitudes do not differ much the two algorithms
agree.
That means there is no particular need for a corrected sum over ordinary measurement values.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/08.json)

```sql
SELECT KSUM(V),NSUM(V) FROM TS13_AGG WHERE K=1;
```

The result is **1 rows**.

| KSUM(V) | NSUM(V) |
| --- | --- |
| 90 | 90 |


## 9. Using an ARRAY as the Selection Key Is Rejected {#example-9}

An ARRAY cannot be ordered on a single scale and so cannot serve as a comparison key.
An ARRAY can be the value but not the key, so the types supported for value and for key differ.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/09.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/09.json)

```sql
SELECT ARG_MIN(V,AR) FROM TS13_RAW;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2037 - Function [ARG_MIN] argument data type does not match.
```


## 10. A Selection Aggregate with the Wrong Argument Count {#example-10}

`ARG_MAX` takes two arguments, a value and a key.
Called with one argument there is no way to know what to select by, so it is rejected.
When you simply need the maximum value, use `MAX`.

[Download SQL](/assets/dbms-8.9/time-series-sql/aggregates/10.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/aggregates/10.json)

```sql
SELECT ARG_MAX(V) FROM TS13_AGG;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2036 - Function [ARG_MAX] has an invalid argument.
```
