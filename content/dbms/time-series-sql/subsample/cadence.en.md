---
type: docs
title: '13.4.5 CADENCE: Selecting at a Fixed Row Spacing'
weight: 50
toc: true
aliases:
  - /dbms-8.9/time-series-sql/subsample/cadence/
---

{{< dbms_since "v8.9.0" >}}

CADENCE thins at a fixed spacing, as in "one row every n rows".
It looks at neither the value nor the time and only counts row order, which makes it the simplest
and cheapest option.
It suits skimming a log or sampling the source at a fixed ratio.

[UNIFORM](../uniform/) specifies "how many in total", while CADENCE specifies "every how many
rows".
As the data grows, UNIFORM's result row count stays the same while CADENCE's grows with it.

## How It Works

`cadence(stride[, seed])` selects in the following order.

1. Always keep **the first row**.
2. Keep the row at position `stride + seed`, then one row every `stride` thereafter.
3. Always keep **the last row**.

The result is therefore not just the positions that are multiples of stride.
Both ends are always included, and when the final stretch is shorter than stride, that row and the
last row can come out adjacent to each other (example 1).

`seed` is not a random seed but **an offset that pushes the first selected position later**.
Omitted it is 0, and the same input with the same values always gives the same result.

When `stride` is larger than the input row count, only the first row remains.

## Arguments and Restrictions

| Item | Content |
|---|---|
| `stride` | An integer from 1 to 2147483647. |
| `seed` | An optional integer offset. Omitted it is 0. |
| What is counted | Rows are counted regardless of value, so rows with NULL and NaN values are candidates too. |
| Preserved | The DECIMAL, ARRAY, and string payload columns of a selected row are preserved as they are. |

[LTTB](../lttb/), [MINMAX](../minmax/), and [M4](../m4/), which use the magnitude of the value,
conversely exclude NULL times and NULL, NaN, and Inf values from the candidates.
The full definition of the writing order and argument restrictions is in
[the full BNF of the SUBSAMPLE clause and the window form](../../../reference/sql/syntax/subsample-syntax/).

When using the clause form, the designated time column must be included directly in the SELECT list (example 5).
TIME_NS in the SQL below is a column added to check the source time, unaffected by the display time zone.

![The source signal compared with the points CADENCE selects](/assets/dbms-8.9/time-series-sql/plots/cadence.svg)

The grey line is the source and the coloured points are the selected observations.

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A three-row spacing and the last row](#example-1) | Working |
| 2 | [An explicit seed of 0 and a two-row spacing](#example-2) | Working |
| 3 | [A stride of 1 keeps every row](#example-3) | Working |
| 4 | [An invalid algorithm argument](#example-4) | Error check |
| 5 | [The clause form without emitting the selected time](#example-5) | Error check |
| 6 | [A stride of 3 with an explicit seed of 1](#example-6) | Working |

## 1. A Three-Row Spacing and the Last Row {#example-1}

The first row ID 0 is kept, and every 3 rows ID 3 and ID 6 are picked.
The next position is the 9th row, which is beyond the data, so the last row ID 7 is added, giving 4
rows.
ID 6 and ID 7 come out one row apart because the last row is always preserved.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/cadence/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3) ORDER BY TIME;
```

The result is **4 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. An Explicit seed of 0 and a Two-Row Spacing {#example-2}

A `seed` of 0 is the same as omitting it. Every 2 rows IDs 0, 2, 4, and 6 are picked, and the last
row ID 7 is added, giving 5 rows.
Reducing stride increases the result row count.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/cadence/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(2,0) ORDER BY TIME;
```

The result is **5 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. A stride of 1 Keeps Every Row {#example-3}

A `stride` of 1 picks every single row, so all 8 input rows remain.
That is the same as not thinning at all, so the result is not reduced.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/cadence/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(1) ORDER BY TIME;
```

The result is **8 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 4. An Invalid Algorithm Argument {#example-4}

`stride` must be 1 or more. 0 would mean no spacing and is rejected.
The per-algorithm lower bounds are a `stride` of 1 for CADENCE, a `target` of 2 for LTTB, MINMAX,
M4, and UNIFORM, and a finite tolerance of 0 or more for SDT.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/cadence/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(0);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. The Clause Form without Emitting the Selected Time {#example-5}

It is rejected because the time column designated with `TIMESTAMP()` is absent from the SELECT list.
That is because the result would not show which times were selected.
Include `TIME` in the SELECT as in example 1.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/cadence/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. A stride of 3 with an Explicit seed of 1 {#example-6}

A `seed` of 1 pushes the first selected position to the 4th row, which is `stride + seed`.
So ID 4 is selected instead of ID 3, the next position is beyond the range, and only the first row
ID 0 and the last row ID 7 are added, giving 3 rows.
Comparing with example 1 shows how `seed` shifts every selected position.

[Download SQL](/assets/dbms-8.9/time-series-sql/subsample/cadence/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/subsample/cadence/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3,1) ORDER BY TIME;
```

The result is **3 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |
