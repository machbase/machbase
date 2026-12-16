---
type: docs
title: '14.4.6 SDT: Compressing Observations by Tolerance'
weight: 60
toc: true
aliases:
  - /dbms-9.0/time-series-sql/subsample/sdt/
---

{{< dbms_since "v9.0.0" >}}

SDT (Swinging Door Trending) removes intermediate observations along stretches of a signal. Set
`compdev` to control the compression tolerance. The number of retained rows depends on the signal.

**For positive tolerances, linear interpolation between retained points can differ from an original
observation by up to `2 × compdev` at its timestamp.** For a maximum temperature error of 0.5 °C,
use `compdev` of 0.25 or less.

## The compdev Tolerance

`compdev` is a tolerance expressed in **the same unit as the value**.
If the temperature is stored in Celsius, `0.5` means 0.5 degrees. It is not a ratio.

- A larger `compdev` reduces more rows but increases the error of the recovered values.
- With `0`, only observations lying exactly on the straight line are discarded (example 3).
  If a value departs from the line even slightly, it is kept (examples 1 and 6).

`compdev` must be a constant and takes no bind parameter.

### Calculate the reconstruction error {#linear-error}

Apply `compdev=1` to three points one second apart. Use an unused table name throughout this
example.

```sql
CREATE LOG TABLE DOC_SDT (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_SDT VALUES (0, FROM_TIMESTAMP(0), 0);
INSERT INTO DOC_SDT VALUES (1, FROM_TIMESTAMP(1000000000), 0);
INSERT INTO DOC_SDT VALUES (2, FROM_TIMESTAMP(2000000000), 2.5);
SELECT id, tm, v FROM DOC_SDT TIMESTAMP(tm) SUBSAMPLE SDT(v, 1) ORDER BY tm;
DROP TABLE DOC_SDT;
```

| ID | Original | Retained | Linear estimate | Absolute error |
|---|---:|:---:|---:|---:|
| 0 | 0 | ✓ | 0 | 0 |
| 1 | 0 | — | 1.25 | 1.25 |
| 2 | 2.5 | ✓ | 2.5 | 0 |

Only IDs 0 and 2 remain. Compression checks whether a slope can pass through the tolerance bands.
Reconstruction uses the line through the two retained observations. Its midpoint is `(0 + 2.5) / 2 =
1.25`. The error exceeds 1 but stays within the bound of 2.

## NULL Handling

| Setting | Behavior |
|---|---|
| `RESPECT NULLS` (default) | Keeps an invalid input as a range boundary. The break shows up in the result. |
| `IGNORE NULLS` | Skips an invalid input and joins what precedes and follows into one range. |

## Arguments and Restrictions

| Item | Content |
|---|---|
| `value` | The numeric expression whose magnitude is compared. A DECIMAL argument is not supported. |
| `compdev` | A finite numeric constant of 0 or more. |
| Preserved | The DECIMAL, ARRAY, and string payload columns of a selected row are preserved as they are. |

To use it together with a JOIN, GROUP BY, SAMPLE BY, or DISTINCT at the same level, build the input
as a derived query first.
The full definition of the writing order and argument restrictions is in
[the full BNF of the SUBSAMPLE clause and the window form](../../../reference/sql/syntax/subsample-syntax/).

When using the clause form, the designated time column must be included directly in the SELECT list (example 5).
TIME_NS in the SQL below is a column added to check the source time, unaffected by the display time zone.

![The source signal compared with the points SDT selects](/assets/dbms-9.0/time-series-sql/plots/sdt.svg)

The grey line is the source and the coloured points are the selected observations. The SDT figure shows a bending signal at a tolerance of 0.

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A tolerance of 0 on a bending signal](#example-1) | Working |
| 2 | [A temperature tolerance of 0.5](#example-2) | Working |
| 3 | [Even at a tolerance of 0, a straight line keeps only its ends](#example-3) | Working |
| 4 | [An invalid algorithm argument](#example-4) | Error check |
| 5 | [The clause form without emitting the selected time](#example-5) | Error check |
| 6 | [The same temperature input at a tolerance of 0](#example-6) | Working |

## 1. A Tolerance of 0 on a Bending Signal {#example-1}

The values 0, 4, 2, 7, -1, 5, 1, 3 form a zigzag signal that changes direction at every point.
At a tolerance of 0 no observation can be replaced by a straight line, so all 8 rows remain.
SDT reduces a highly variable signal hardly at all.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/sdt/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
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


## 2. A Temperature Tolerance of 0.5 {#example-2}

Only 3 rows remain out of the temperatures 20, 21, 22.25, 23, 24, and 30.
From 20 to 24 the value rises at a nearly constant slope, so the three intermediate observations
(21, 22.25, 23) can be recovered within 0.5 degrees by the line joining 0 and 4 and are discarded.
The jump from 24 to 30, by contrast, cannot be explained within 0.5 degrees, so ID 5 remains.
Compressing gentle rises while preserving sharp ones is exactly SDT's purpose.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/sdt/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5) ORDER BY TIME;
```

The result is **3 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |


## 3. Even at a Tolerance of 0, a Straight Line Keeps Only Its Ends {#example-3}

The values 20, 21, 22, 23, 24, 25 rise by exactly 1 each, forming a perfect straight line.
Every intermediate observation lies exactly on the line joining the two ends, so even at a
tolerance of 0 only the 2 end rows remain.
Comparing with example 1 shows that the same tolerance of 0 gives entirely different results
depending on the shape of the data.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/sdt/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_LINE TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

The result is **2 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 5 | 2027-01-01 00:00:05 | 25 | 1798729205000000000 |


## 4. An Invalid Algorithm Argument {#example-4}

The tolerance must be 0 or more. A negative tolerance has no definable meaning and is rejected.
Infinity and NaN cannot be used either.
The per-algorithm lower bounds are a finite tolerance of 0 or more for SDT, a `target` of 2 for
LTTB, MINMAX, M4, and UNIFORM, and a `stride` of 1 for CADENCE.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/sdt/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,-1);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_SUBSAMPLE_COMPDEV).
```


## 5. The Clause Form without Emitting the Selected Time {#example-5}

It is rejected because the time column designated with `TIMESTAMP()` is absent from the SELECT list.
That is because the result would not show which times were selected.
Include `TIME` in the SELECT as in example 2.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/sdt/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE sdt(V,0.5);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. The Same Temperature Input at a Tolerance of 0 {#example-6}

Taking the same temperature input as example 2 and changing only the tolerance to 0 leaves all 6
rows.
That is because 22.25 departs slightly from the line joining 20 and 23 and cannot be discarded at
a tolerance of 0.
The same data gives 3 rows at a tolerance of 0.5 and 6 rows at a tolerance of 0.
When choosing `compdev`, compare two values like this to see the actual compression ratio.

[Download SQL](/assets/dbms-9.0/time-series-sql/subsample/sdt/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/subsample/sdt/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SDT TIMESTAMP(TIME) SUBSAMPLE sdt(V,0) ORDER BY TIME;
```

The result is **6 rows**.

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 20 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 21 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 22.25 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 23 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | 24 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 30 | 1798729205000000000 |
