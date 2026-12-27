---
type: dbms
title: SAMPLE BY, FILL, and time boundaries
weight: 83
toc: true
description: Group observations into equal time intervals and choose how to display empty intervals. Compare SUBSAMPLE for charts that need actual readings.
aliases:
  - /dbms/reference/sql/syntax/sample-fill-syntax/
  - /dbms-9.0/reference/sql/syntax/sample-fill-syntax/
---

{{< dbms_since "v9.0.0" >}}

Use this clause in Standard Edition to calculate interval statistics. It produces a new aggregate for each time bucket. For original observations, see [Select source samples](/dbms/sql/syntax/subsample-syntax/). In BNF, `ε` marks an optional part.

{{< dbms-path "Order of time bucket clauses" "SAMPLE BY interval" "FROM and TO" "FILL" "ALIGN TO" "EXPECT KEYS" >}}

After the interval, include only the clauses you need in the order shown. Use `FROM` and `TO` together.

## BNF {#bnf}

{{< sql_syntax name="sample" >}}

```bnf
<sample_opt> ::= ε | "SAMPLE" "BY" <interval> <bounds_opt> <fill_opt>
                    <align_opt> <expected_opt>
<bounds_opt> ::= ε | "FROM" <datetime_expression> "TO" <datetime_expression>
<fill_opt> ::= ε | "FILL" "(" <fill_list> ")"
<fill_list> ::= <fill_policy> | <fill_list> "," <fill_policy>
<fill_policy> ::= "NONE" | "NULL" | <typed_constant>
                | "PREV" "MAX" "AGE" <positive_fixed_duration>
                | "PREV" "(" <aggregate_alias> ")" "MAX" "AGE" <positive_fixed_duration>
                | "LINEAR" "MAX" "GAP" <positive_fixed_duration>
<align_opt> ::= ε
              | "ALIGN" "TO" "CALENDAR" <timezone_opt> <offset_opt>
              | "ALIGN" "TO" "FIRST" "OBSERVATION"
<timezone_opt> ::= ε | "TIME" "ZONE" <zone_name_expression>
<offset_opt> ::= ε | "WITH" "OFFSET" <offset_expression>
<expected_opt> ::= ε | "EXPECT" "KEYS" "(" <key_list> ")"
<key_list> ::= <key_value> | <key_list> "," <key_value>
<interval> ::= <positive_count_with_unit> | <unit>
<unit> ::= "ns" | "us" | "ms" | "s" | "m" | "h" | "d" | "w" | "mo" | "y"
```

Place `SAMPLE BY` after `WHERE` and `LATEST ON` and before `GROUP BY`. To aggregate only readings within a period, constrain the input with WHERE. To let observations outside the period supply fill values, restrict only the output with FROM and TO.

## Interval, range, and alignment {#interval-range-and-alignment}

- The interval joins a number and a unit, such as 1s, 15m, or 1mo, and uses a single unit. Series
  are split by the non-aggregate keys, and the designated time is emitted as the bucket start.
- WHERE governs the input, while FROM/TO give the output range [FROM,TO). Real observations
  outside it that were not removed from the input can still serve as FILL evidence. FROM=TO yields
  0 rows, and a reversed range is an error.
- The default CALENDAR is the session's UTC offset. Specify an IANA name the product supports in
  TIME ZONE. Result display and input string parsing follow the session. `WITH OFFSET '00:30'`
  shifts the boundaries. A day in a local calendar can be 23 or 25 hours under DST.
- With FIRST OBSERVATION the origin is the minimum real observation per series, and it is not used
  together with FROM/TO. An explicit FROM under CALENDAR is the output origin.
- EXPECT KEYS adds expected keys to the observed keys. It requires a single series key and an
  explicit FROM/TO, and a NULL expected key is rejected. FILL(NONE) creates no empty rows, not even
  for an expected key.

To display bucket timestamps in nanoseconds, convert the time column directly as in `SELECT TO_TIMESTAMP(TM), COUNT(*), AVG(X)`.
For readings 10, 20, 30, 40 one second apart starting at a bucket boundary, `SAMPLE BY 2s` still returns two buckets of two rows, averaging 15 and 35.

## Filling and types {#filling-and-types}

| Policy | Value in an empty bucket |
|---|---|
| Omitted and NONE | The row is omitted |
| NULL and a constant | NULL, or a constant checked against the output type |
| PREV | The previous value, within MAX AGE, from a bucket that had a real observation |
| PREV(alias) | The previous value of another aggregate alias in the same SELECT |
| LINEAR | Interpolation when the gap between two observed buckets is within MAX GAP |

A duration is a positive fixed duration using ns/us/ms/s/m/h/d/w, or a compound duration such as
1h30m. Months and years cannot be used in a fixed duration. The boundaries are inclusive. PREV
does not refresh the age from a filled value, LINEAR does not extrapolate, and neither overwrites
a real NULL.
A single policy applies to every aggregate. Multiple policies correspond one-to-one to the public
aggregates in order, excluding the time, series key, and provenance columns from the count. Do not
mix NONE with other policies.
A cross PREV requires the source and target aggregate types to match, and string families are not
supported.
LINEAR promotes numbers into the DOUBLE family, and widens DECIMAL while preserving its integer
digits.
A LINEAR series key is at most one, counting hidden GROUP keys.

A missing duration is ERR-02369, an invalid duration is ERR-02370, and a policy count mismatch is
ERR-02373. A conflict between FROM/TO and FIRST OBSERVATION is ERR-02384.

## Runnable examples {#runnable-examples}

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

In the exercise, A has readings of 20 at second 0, 24 at second 2, and 30 at second 5. The gaps between observations are 2 and 3 seconds, both within `MAX GAP 4s`. Second 6 is the exclusive output end.

| Bucket start (s) | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---:|---:|---:|---:|---:|---:|
| Aggregate value | 20 | 22 | 24 | 26 | 28 | 30 |
| Rationale | Measured | Interpolated | Measured | Interpolated | Interpolated | Measured |

See [Ranges, fill, and time zones](/dbms/query/sample/) and [Expected keys and cross-column PREV](/dbms/query/sampling-advanced/).
