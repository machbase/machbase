---
type: dbms
title: EXPECT KEYS, PREV across columns, and sample filters
weight: 50
toc: true
description: Show devices with no readings, fill from another aggregate's previous value, or narrow the display after selecting samples.
aliases:
  - /dbms/time-series-sql/sampling-advanced/
  - /dbms-9.0/time-series-sql/sampling-advanced/
---

{{< dbms_since "v9.0.0" >}}

A missing device on a dashboard and a gap in an existing device's timeline call for different checks.

| Symptom or task | Feature to use |
|---|---|
| Device Z sent no readings during the entire period | [EXPECT KEYS and an explicit output period](#example-1) |
| Inspect empty intervals for device A | [FILL policies](/dbms/query/sample/fill/) |
| Fill a gap with the previous value from another aggregate column | [PREV(alias) and MAX AGE](#example-5) |
| Check which original rows were selected or omitted | [Mark selected rows with a window function](#example-6) |
| Sample the full input, then restrict only the display range | [Apply an outer WHERE after selection](#keep-filter) |

## EXPECT KEYS and Cross PREV {#expect-keys-and-cross-prev}

`EXPECT KEYS` **adds** the expected keys to the observed key set. **It is not a predicate that restricts** the emitted keys to that list. So even with `EXPECT KEYS('A','Z')`, if the input holds C then C is emitted too. To see only particular keys you must also use an input `WHERE`. The examples below take that form.

Specify `FROM`, `TO`, and **one** series key (example 7). An expected key cannot be NULL. `FILL(NONE)` creates no rows for empty intervals. With the same `EXPECT KEYS('A','Z')`, [example 1](#example-1) gives 12 rows across two devices and six times. [Example 3](#example-3) returns only the three readings for A.

`PREV(alias) MAX AGE duration` references **another** aggregate alias in the same SELECT. With `PREV(B)` in the policy for A, an empty bucket in A takes the previous value of B (example 5). The types must be compatible. Set the age limit in the policy for the **receiving** column. Referencing a nonexistent alias causes an error (example 8).

## The SUBSAMPLE Window Form {#the-subsample-window-form}

[The SUBSAMPLE clause](/dbms/query/subsample/) thins rows directly, whereas the window form returns, for each original row, "was it selected?" as a BOOL. Filtering that value with a `WHERE` in the outer SELECT gives the same result (example 6). This form is convenient when you want to see the unselected rows as well, or to combine the selection with other predicates.

`OVER` requires an `ORDER BY`. `lttb`, `minmax`, `m4`, and `sdt` take an additional time argument, while `uniform` and `cadence` use the sort order of the `OVER` as it is. Only `sdt` supports `PARTITION BY`, and it does not combine with a separate ROWS or RANGE frame.

For the clause order and argument restrictions, see [the full BNF of the SUBSAMPLE clause and the window form](/dbms/sql/syntax/subsample-syntax/).

Review the [shared setup and cleanup steps](/dbms/query/#exercise-setup). Run `setup.sql` before trying the SQL below.

## Choose an example {#choose-an-example}

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [Include device Z even when it sends no data](#example-1) | Success |
| 2 | [Fill unobserved buckets with a constant](#example-2) | Success |
| 3 | [Why NONE omits empty rows even with EXPECT KEYS](#example-3) | Success |
| 4 | [Apply LINEAR per key between FROM and TO](#example-4) | Success |
| 5 | [Fill from another column with separate PREV age limits](#example-5) | Success |
| 6 | [Filter rows with a SUBSAMPLE window function](#example-6) | Success |
| 7 | [EXPECT KEYS without an output range](#example-7) | Expected error |
| 8 | [PREV references an unknown alias](#example-8) | Expected error |

## 1. Include device Z even when it sends no data {#example-1}

The input takes only A through `WHERE NAME='A'`, yet Z appears in the result. That is because `EXPECT KEYS('A','Z')` added Z to the output keys. A gives 6 buckets and Z gives 6, for 12 rows in all.

Z has no observations at all, so every bucket is NULL. No fake evidence is invented for a key with no values, so "a machine that reported no data" can be surfaced as NULL rather than dropped from the screen.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

The table shows the first 8 of **12 rows**.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |
| Z | 0 | NULL |
| Z | 1 | NULL |


## 2. Fill unobserved buckets with a constant {#example-2}

Switching to `FILL(0)` makes every bucket of Z 0. For an aggregate that counts rows 0 is right, but for a MAX value as here it can be misread as "the measurement was 0". When filling unobserved keys with 0, confirm that 0 means the right thing for your work.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

The table shows the first 8 of **12 rows**.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 0 |
| A | 2 | 24 |
| A | 3 | 0 |
| A | 4 | 0 |
| A | 5 | 30 |
| Z | 0 | 0 |
| Z | 1 | 0 |


## 3. Why NONE omits empty rows even with EXPECT KEYS {#example-3}

`FILL(NONE)` creates no rows for empty buckets at all. So even with Z written in `EXPECT KEYS`, Z does not appear in the result at all, and A keeps only its 3 observed rows at 0, 2, and 5 seconds. `EXPECT KEYS` has an effect only when FILL creates rows.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

The query returns **3 rows**.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 4. Apply LINEAR per key between FROM and TO {#example-4}

Taking A and B as input and adding an expected key gives 3 keys × 6 buckets = 18 rows. Interpolation is computed **separately per key**. A has an observation at 0 seconds and fills from 20 through 30, but B's first observation is at 1 second, so its 0-second bucket has no left endpoint and is NULL. Even within one query, the interpolable span differs per key.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME IN('A','B') SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
 EXPECT KEYS('A','B','Z')) s ORDER BY NAME,B;
```

The table shows the first 8 of **18 rows**.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |
| B | 0 | NULL |
| B | 1 | 10 |


## 5. Fill from another column with separate PREV age limits {#example-5}

Here `A` and `B` refer to two aggregate columns calculated from `TS13_MIX`. The alias `A` denotes the average and `B` the maximum. These aliases are independent of the device names used earlier. The bucket at 0 seconds contains 10 and 30, giving AVG 20 and MAX 30. The bucket at 1 second is empty. With `FILL(PREV(B) ..., PREV(A) ...)` the two columns **swap their previous values**.

- Column A takes `PREV(B)` and becomes **30**, the B of the preceding bucket.
- Column B takes `PREV(A)` and becomes **20**, the A of the preceding bucket.

The 2-second bucket has the observation 40, so both are 40, and the empty 3-second bucket crosses over again and gives 40 for both. The two outputs can be given different `MAX AGE` values, and a filled value never becomes a new evidence time.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/05.json)

```sql
SELECT CAST((TO_TIMESTAMP(BUCKET)-1798729200000000000)/1000000000 AS LONG) AS SECOND,A,B
FROM (SELECT TIME AS BUCKET,AVG(V) AS A,MAX(V) AS B FROM TS13_MIX TIMESTAMP(TIME)
 SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729204000000000)
 FILL(PREV(B) MAX AGE 2s,PREV(A) MAX AGE 1s)) s ORDER BY BUCKET;
```

The query returns **4 rows**.

| SECOND | A | B |
| --- | --- | --- |
| 0 | 20 | 30 |
| 1 | 30 | 20 |
| 2 | 40 | 40 |
| 3 | 40 | 40 |


## 6. Filter rows with a SUBSAMPLE window function {#example-6}

`lttb(TIME,V,4) OVER(ORDER BY TIME)` returns a BOOL per row saying whether it was selected, and the outer `WHERE KEEP` keeps only the selected rows. The resulting IDs 0, 3, 4, and 7 match [example 1 of the LTTB clause form](/dbms/query/subsample/lttb/#example-1).

Querying `KEEP` without filtering shows which rows were selected across the whole input, which is useful for verifying an algorithm's selection.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/06.json)

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

The query returns **4 rows**.

| ID | V |
| --- | --- |
| 0 | 0 |
| 3 | 7 |
| 4 | -1 |
| 7 | 3 |

### Filter after selecting samples {#keep-filter}

Use `UNIFORM(4)` on the shared `TS13_SUB` data in place of LTTB. Compare the rows selected from all eight IDs, 0 through 7, with the rows selected after limiting the input to the first five.

| ID filter placement | Input for selection | IDs left on screen after selection |
|---|---|---|
| Outer SELECT | Select 0, 2, 5, 7 from IDs 0–7, then remove IDs 5 and above | 0, 2 |
| Inner SELECT | Select four rows from IDs 0–4 | 0, 1, 3, 4 |

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
) q WHERE KEEP AND ID < 5 ORDER BY ID;
```

To inspect the selection and range filter separately, split them into two levels. The result is the same.

```sql
SELECT ID FROM (
    SELECT ID FROM (
        SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
    ) q WHERE KEEP
) picked WHERE ID < 5 ORDER BY ID;
```

Placing the ID condition inside the window query reduces its input to five rows. Sampling those five rows yields **0, 1, 3 and 4**.

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB WHERE ID < 5
) q WHERE KEEP ORDER BY ID;
```

## 7. EXPECT KEYS without an output range {#example-7}

Writing `EXPECT KEYS` without `FROM` and `TO` is rejected. A key with no observations offers no basis at all for creating buckets, so you must state which span to fill through the output range. There must also be a single series key.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/07.json)

```sql
SELECT NAME,TIME,MAX(VALUE) FROM TS13_FILL SAMPLE BY 1s FILL(NULL) EXPECT KEYS('A','Z');
```

This statement deliberately triggers the following diagnostic.

```text
2010 - Syntax error: near token (EXPECT KEYS requires one key and FROM/TO).
```


## 8. PREV references an unknown alias {#example-8}

The `MISSING` alias that `PREV(MISSING)` points at is absent from the SELECT, so it is rejected. A cross PREV can reference only **a public aggregate alias** in the same SELECT. The error message names the offending alias as written, which makes a typo easy to find.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.sql) · [Full result JSON](/assets/dbms/en/9.0/time-series-sql/advanced/sampling/08.json)

```sql
SELECT TIME,AVG(V) AS A FROM TS13_MIX TIMESTAMP(TIME) SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV(MISSING) MAX AGE 2s);
```

This statement deliberately triggers the following diagnostic.

```text
2374 - Invalid FILL PREV reference (MISSING). The alias does not exist in the SELECT outputs.
```

## Calendar buckets {#calendar-buckets}

{{< dbms_since "v9.0.0" >}}

On Standard, specify a region in `ALIGN TO CALENDAR TIME ZONE` for local calendar boundaries. A daylight saving transition can produce a 23- or 25-hour day.

[A calendar day and 24 hours](/dbms/query/date-arithmetic/)

## Daily aggregation from midnight in Seoul {#daily-aggregation-from-midnight-in-seoul}

{{< dbms_since "v9.0.0" >}}

This exercise is independent of the shared setup. Use a separate Standard connection and check that `MB90_motor` is absent. The session time zone determines how input times are interpreted. `ALIGN TO CALENDAR TIME ZONE` sets the dates for aggregation. Both use Seoul below.

```sql
ALTER SESSION SET TIMEZONE = 'Asia/Seoul';
CREATE TAG TABLE MB90_motor (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO MB90_motor VALUES ('tag1','2020-01-01 08:00:00',10);
INSERT INTO MB90_motor VALUES ('tag1','2020-01-01 12:00:00',20);
EXEC TABLE_FLUSH(MB90_motor);
SELECT NAME, TIME, AVG(VALUE)
FROM MB90_motor
WHERE NAME = 'tag1'
  AND TIME >= '2020-01-01 00:00:00'
  AND TIME <  '2020-01-02 00:00:00'
SAMPLE BY 1d
ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul'
ORDER BY TIME;
```

The measurements for `tag1` at 08:00 and 12:00 on January 1, 2020 fall on the same date. The query returns one row at midnight in Seoul with an average of `(10 + 20) ÷ 2 = 15`. Check the result, drop just the table you created, and close the practice connection.

```sql
DROP TABLE MB90_motor;
```
