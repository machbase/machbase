---
type: docs
title: '14.5 Further Sampling Uses'
weight: 50
toc: true
aliases:
  - /dbms-9.0/time-series-sql/sampling-advanced/
---

{{< dbms_since "v9.0.0" >}}

This section covers three further features.

- **EXPECT KEYS**: includes devices with no observations at all on the same output axis.
  Use it to pin down a machine list and find "the machines that reported nothing today".
- **Cross PREV**: fills an empty bucket with the output value of a **different** aggregate in the
  same SELECT.
- **The SUBSAMPLE window form**: instead of filtering rows, it returns only whether each was
  selected, as a BOOL, and you filter in the outer query yourself.

## EXPECT KEYS and Cross PREV

`EXPECT KEYS` **adds** the expected keys to the observed key set.
**It is not a predicate that restricts** the emitted keys to that list.
So even with `EXPECT KEYS('A','Z')`, if the input holds C then C is emitted too.
To see only particular keys you must also use an input `WHERE`. The examples below take that form.

It requires an explicit `FROM`/`TO` and **a single** series key (example 7), and a NULL expected key
cannot be used.
`FILL(NONE)` creates no empty rows at all, so writing expected keys has no effect under it
(example 3).

`PREV(alias) MAX AGE duration` points at a **different** aggregate alias in the same SELECT.
Writing `PREV(B)` in the policy slot for A fills A's empty buckets with B's preceding value
(example 5).
The source and target types must match, and the duration is specified in the policy of **the output
that receives** the value.
Referencing an alias that does not exist is rejected (example 8).

## The SUBSAMPLE Window Form

[The SUBSAMPLE clause](../subsample/) thins rows directly, whereas the window form returns, for each
original row, "was it selected?" as a BOOL.
Filtering that value with a `WHERE` in the outer SELECT gives the same result (example 6).
This form is convenient when you want to see the unselected rows as well, or to combine the
selection with other predicates.

`OVER` requires an `ORDER BY`.
`lttb`, `minmax`, `m4`, and `sdt` take an additional time argument, while `uniform` and `cadence`
use the sort order of the `OVER` as it is.
Only `sdt` supports `PARTITION BY`, and it does not combine with a separate ROWS or RANGE frame.

The full definition of the writing order and argument restrictions is in
[the full BNF of the SUBSAMPLE clause and the window form](../../reference/sql/syntax/subsample-syntax/).

Check [the common setup and cleanup](../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [A shared axis for the unobserved device Z](#example-1) | Working |
| 2 | [Representing unobserved buckets with a constant](#example-2) | Working |
| 3 | [Even with EXPECT KEYS, NONE creates no empty rows](#example-3) | Working |
| 4 | [Per-key LINEAR with FROM/TO](#example-4) | Working |
| 5 | [Cross PREV with a different duration per output](#example-5) | Working |
| 6 | [Filtering on selection with the SUBSAMPLE window form](#example-6) | Working |
| 7 | [A missing output range for EXPECT KEYS](#example-7) | Error check |
| 8 | [The PREV target alias is absent](#example-8) | Error check |

## 1. A Shared Axis for the Unobserved Device Z {#example-1}

The input takes only A through `WHERE NAME='A'`, yet Z appears in the result.
That is because `EXPECT KEYS('A','Z')` added Z to the output keys.
A gives 6 buckets and Z gives 6, for 12 rows in all.

Z has no observations at all, so every bucket is NULL.
No fake evidence is invented for a key with no values, so "a machine that reported no data" can be
surfaced as NULL rather than dropped from the screen.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

The first 8 of **12 rows**.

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


## 2. Representing Unobserved Buckets with a Constant {#example-2}

Switching to `FILL(0)` makes every bucket of Z 0.
For an aggregate that counts rows 0 is right, but for a MAX value as here it can be misread as "the
measurement was 0".
When filling unobserved keys with 0, confirm that 0 means the right thing for your work.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

The first 8 of **12 rows**.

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


## 3. Even with EXPECT KEYS, NONE Creates No Empty Rows {#example-3}

`FILL(NONE)` creates no rows for empty buckets at all.
So even with Z written in `EXPECT KEYS`, Z does not appear in the result at all, and A keeps only
its 3 observed rows at 0, 2, and 5 seconds.
`EXPECT KEYS` has an effect only when FILL creates rows.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
 EXPECT KEYS('A','Z')) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | SECOND | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 4. Per-Key LINEAR with FROM/TO {#example-4}

Taking A and B as input and adding an expected key gives 3 keys × 6 buckets = 18 rows.
Interpolation is computed **separately per key**.
A has an observation at 0 seconds and fills from 20 through 30, but B's first observation is at 1
second, so its 0-second bucket has no left endpoint and is NULL.
Even within one query, the interpolable span differs per key.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS SECOND,V
FROM (SELECT NAME,TIME AS B,MAX(VALUE) AS V FROM TS13_FILL
 WHERE NAME IN('A','B') SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
 EXPECT KEYS('A','B','Z')) s ORDER BY NAME,B;
```

The first 8 of **18 rows**.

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


## 5. Cross PREV with a Different Duration per Output {#example-5}

The 0-second bucket of TS13_MIX receives 10 and 30, so AVG is 20 and MAX is 30.
The 1-second bucket is empty, and since the policy is `FILL(PREV(B) ..., PREV(A) ...)` the values
**cross over**.

- Column A takes `PREV(B)` and becomes **30**, the B of the preceding bucket.
- Column B takes `PREV(A)` and becomes **20**, the A of the preceding bucket.

The 2-second bucket has the observation 40, so both are 40, and the empty 3-second bucket crosses
over again and gives 40 for both.
The two outputs can be given different `MAX AGE` values, and a filled value never becomes a new
evidence time.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/05.json)

```sql
SELECT CAST((TO_TIMESTAMP(BUCKET)-1798729200000000000)/1000000000 AS LONG) AS SECOND,A,B
FROM (SELECT TIME AS BUCKET,AVG(V) AS A,MAX(V) AS B FROM TS13_MIX TIMESTAMP(TIME)
 SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729204000000000)
 FILL(PREV(B) MAX AGE 2s,PREV(A) MAX AGE 1s)) s ORDER BY BUCKET;
```

The result is **4 rows**.

| SECOND | A | B |
| --- | --- | --- |
| 0 | 20 | 30 |
| 1 | 30 | 20 |
| 2 | 40 | 40 |
| 3 | 40 | 40 |


## 6. Filtering on Selection with the SUBSAMPLE Window Form {#example-6}

`lttb(TIME,V,4) OVER(ORDER BY TIME)` returns a BOOL per row saying whether it was selected, and the
outer `WHERE KEEP` keeps only the selected rows.
The resulting IDs 0, 3, 4, and 7 match
[example 1 of the LTTB clause form](../subsample/lttb/#example-1).

Querying `KEEP` without filtering shows which rows were selected across the whole input, which is
useful for verifying an algorithm's selection.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/06.json)

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

The result is **4 rows**.

| ID | V |
| --- | --- |
| 0 | 0 |
| 3 | 7 |
| 4 | -1 |
| 7 | 3 |

### Filter after selecting samples {#keep-filter}

The shared `TS13_SUB` table contains eight rows numbered 0 through 7. Sampling all rows first
selects 0, 2, 5 and 7. Keeping IDs below 5 then returns **0 and 2**.

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
) q WHERE KEEP AND ID < 5 ORDER BY ID;
```

To inspect the selection and range filter separately, split them into two levels. The result is the
same.

```sql
SELECT ID FROM (
    SELECT ID FROM (
        SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB
    ) q WHERE KEEP
) picked WHERE ID < 5 ORDER BY ID;
```

Placing the ID condition inside the window query reduces its input to five rows. Sampling those five
rows yields **0, 1, 3 and 4**.

```sql
SELECT ID FROM (
    SELECT ID, UNIFORM(4) OVER (ORDER BY TIME) AS KEEP FROM TS13_SUB WHERE ID < 5
) q WHERE KEEP ORDER BY ID;
```

## 7. A Missing Output Range for EXPECT KEYS {#example-7}

Writing `EXPECT KEYS` without `FROM` and `TO` is rejected.
A key with no observations offers no basis at all for creating buckets, so you must state which
span to fill through the output range.
There must also be a single series key.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/07.json)

```sql
SELECT NAME,TIME,MAX(VALUE) FROM TS13_FILL SAMPLE BY 1s FILL(NULL) EXPECT KEYS('A','Z');
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2010 - Syntax error: near token (EXPECT KEYS requires one key and FROM/TO).
```


## 8. The PREV Target Alias Is Absent {#example-8}

The `MISSING` alias that `PREV(MISSING)` points at is absent from the SELECT, so it is rejected.
A cross PREV can reference only **a public aggregate alias** in the same SELECT.
The error message names the offending alias as written, which makes a typo easy to find.

[Download SQL](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.sql) · [Full result JSON](/assets/dbms-9.0/time-series-sql/advanced/sampling/08.json)

```sql
SELECT TIME,AVG(V) AS A FROM TS13_MIX TIMESTAMP(TIME) SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV(MISSING) MAX AGE 2s);
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2374 - Invalid FILL PREV reference (MISSING). The alias does not exist in the SELECT outputs.
```

## Calendar buckets

{{< dbms_since "v9.0.0" >}}

On Standard, specify a region in `ALIGN TO CALENDAR TIME ZONE` for local calendar boundaries. A
daylight saving transition can produce a 23- or 25-hour day.

[One day and 24 hours](../date-arithmetic/)

## Aggregate a day from midnight in Seoul

{{< dbms_since "v9.0.0" >}}

Use a dedicated Standard connection. Set the zone for interpreting input and for aligning the
calendar. Both readings land in the same day with mean 15.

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
DROP TABLE MB90_motor;
```
