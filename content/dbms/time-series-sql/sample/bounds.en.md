---
type: docs
title: '13.3.4 Input Range and Output Range'
weight: 40
toc: true
aliases:
  - /dbms-8.9/time-series-sql/sample/bounds/
---

{{< dbms_since "v8.9.0" >}}

There are two places that set a time range, and they do different jobs. That distinction is the
point of this section.

| Clause | Role |
|---|---|
| `WHERE` | Chooses **the source observations to use** for aggregation and filling. |
| `FROM` / `TO` | Sets **the range of buckets to emit**. It is `[FROM, TO)`, so TO is excluded. |

The two are not reconciled automatically.
Widening the end time of `WHERE` does not extend the output axis to that time (example 1), and
widening `FROM` does not automatically bring in the source observations for that span.

In practice you use the combination of **a generous input and an output narrowed to the span you
want**.
That secures the evidence needed to fill the first bucket of the span (example 3).

Interpolating the first bucket of the output span requires a real observation **before** `FROM`.
If that observation passed `WHERE`, it is used as filling evidence even though it lies outside the
output range (example 3).
Conversely, FILL never reads back an observation that `WHERE` filtered out, so that slot becomes
NULL (example 4).
Comparing the two examples side by side makes the difference clear.

When `FROM` equals `TO` the range is empty and the result is 0 rows (example 5). A reversed range
is an error (example 7).
An explicit `FROM`/`TO` can be used only with CALENDAR alignment or the default alignment, and not
together with `ALIGN TO FIRST OBSERVATION` (example 8).
That is because aligning to the first observation and setting the output range directly are two
different bases.

The examples below use absolute nanoseconds through `FROM_TIMESTAMP` to avoid per-session
differences in parsing date strings.
In the input TS13_FILL, A observed 20, 24, and 30 at 0, 2, and 5 seconds respectively.

The full definition of the writing order and argument restrictions is in
[the full BNF of SAMPLE, FILL, ALIGN, and EXPECT KEYS](../../../reference/sql/syntax/sample-fill-syntax/).

Check [the common setup and cleanup](../../#exercise-setup) first. The SQL below runs after setup.sql.

## Choosing an Example

| No. | Purpose | Run |
| --- | --- | --- |
| 1 | [WHERE alone does not extend the output axis](#example-1) | Working |
| 2 | [The output TO is excluded](#example-2) | Working |
| 3 | [Interpolating the first output from real evidence outside FROM](#example-3) | Working |
| 4 | [When WHERE removes an endpoint it is not sought again](#example-4) | Working |
| 5 | [An empty output range](#example-5) | Working |
| 6 | [Output to the left is NULL without PREV evidence](#example-6) | Working |
| 7 | [A reversed output range is rejected](#example-7) | Error check |
| 8 | [FIRST OBSERVATION conflicts with an explicit range](#example-8) | Error check |

## 1. WHERE Alone Does Not Extend the Output Axis {#example-1}

Without `FROM` and `TO`, the output axis is built only from **the buckets that have observations**.
So only the 3 rows at 0, 2, and 5 seconds come out, and 1, 3, and 4 seconds in between are
absent.
To have the query span appear in the result as it is, `FROM` and `TO` must be set explicitly.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/01.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s  FILL(NONE)
) s ORDER BY NAME,B;
```

The result is **3 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. The Output TO Is Excluded {#example-2}

Setting `FROM` to 0 seconds and `TO` to 5 seconds yields 5 rows for the buckets from 0 to 4
seconds.
`TO` is **excluded**, so the 5-second bucket is absent from the result and the observation of 30 in
that slot is not emitted either.
To see through 5 seconds, set `TO` to 6 seconds.
The complaint that "the last time is missing" almost always comes from this half-open range.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/02.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

The result is **5 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |


## 3. Interpolating the First Output from Real Evidence outside FROM {#example-3}

The output starts at 1 second, and the first bucket at 1 second is filled with 22.
`WHERE` did not filter out the 0-second observation, so the 20 at 0 seconds — **outside** the
output range — served as interpolation evidence and produced the 22 between 20 and 24.
This is why you specify "a wide input and a narrow output".

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/03.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

The result is **4 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |


## 4. When WHERE Removes an Endpoint It Is Not Sought Again {#example-4}

The output range matches example 3, but `TIME>=2 seconds` is added to `WHERE`.
The 0-second observation drops out of the input, so the left-hand evidence for the 1-second bucket
disappears and it becomes NULL.
FILL does not read back an observation that `WHERE` removed.
When the first bucket of a span is unexpectedly NULL, check the `WHERE` range first.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/04.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A' AND TIME>=FROM_TIMESTAMP(1798729202000000000)
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729205000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

The result is **4 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |


## 5. An Empty Output Range {#example-5}

`FROM` and `TO` are both 2 seconds. `[2, 2)` is an empty range, so the result is 0 rows.
That follows from the rule that `TO` is excluded; it is not an error.
To see a single bucket, set `TO` one interval later.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/05.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729202000000000) TO FROM_TIMESTAMP(1798729202000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

The result is **0 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |


## 6. Output to the Left Is NULL without PREV Evidence {#example-6}

`FROM` is set to -1 second, earlier than the first observation.
The -1-second bucket has no preceding observation to inherit and is NULL, while from 0 seconds
onward the observations and PREV filling give 20, 20, and 24.
Widening the output range earlier than the start of the data does not fill that span.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/06.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729203000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

The result is **4 rows**.

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |


## 7. A Reversed Output Range Is Rejected {#example-7}

When the start is later than the end, as with `FROM` 6 seconds and `TO` 0 seconds, it is rejected.
Unlike `FROM = TO`, which means an empty range (example 5), a reversed range is treated as an
error.

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/07.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729206000000000) TO FROM_TIMESTAMP(1798729200000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2229 - Invalid argument value for function (SAMPLE FROM/TO).
```


## 8. FIRST OBSERVATION Conflicts with an Explicit Range {#example-8}

`ALIGN TO FIRST OBSERVATION` aligns the bucket boundaries to the first observation time, while
`FROM`/`TO` set the boundaries directly. The two bases conflict, so they cannot be used together.
When using `FROM`/`TO`, use `ALIGN TO CALENDAR` or the default alignment.
For the differences between the alignment modes, see [bucket alignment](../alignment/).

[Download SQL](/assets/dbms-8.9/time-series-sql/sample/bounds/08.sql) · [Full result JSON](/assets/dbms-8.9/time-series-sql/sample/bounds/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL) ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

This SQL is an example for checking the error behavior. The actual diagnostic:

```text
2384 - SAMPLE BY FROM/TO requires ALIGN TO CALENDAR or the default alignment.
```
