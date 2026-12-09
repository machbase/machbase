---
type: docs
title: 'SAMPLE BY / FILL / ALIGN TO / EXPECT KEYS'
weight: 83
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/sample-fill-syntax/
---

{{< dbms_since "v8.9.0" >}}

Used in the Standard Edition. In the BNF, ε means omission. expression, column, alias, and
source mean a SELECT expression, a column, an alias, and a table or derived query
respectively. Apply the type, range, and combination restrictions below the BNF together with
it.

## BNF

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

Write the SAMPLE clause after WHERE and LATEST and before GROUP BY.

## Interval, Range, and Alignment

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

## Filling and Types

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

## Runnable Examples

Run this after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

See [13.3 Range, filling, and time zones](../../../../time-series-sql/sample/) and
[13.5 Expected keys and cross PREV](../../../../time-series-sql/sampling-advanced/).
