---
type: docs
title: 'TIMESTAMP / WITH SOURCE / WITH PROVENANCE'
weight: 85
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/source-provenance-syntax/
---

{{< dbms_since "v8.9.0" >}}

Used in the Standard Edition. In the BNF, ε means omission. expression, column, alias, and
source mean a SELECT expression, a column, an alias, and a table or derived query
respectively. Apply the type, range, and combination restrictions below the BNF together with
it.

## BNF

```bnf
<annotated_source> ::= <source> <alias_opt> <timestamp_opt> <source_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<source_opt> ::= ε | "WITH" "SOURCE" "(" <source_items> ")"
<source_items> ::= <source_item> | <source_items> "," <source_item>
<source_item> ::= "ID" "(" <expression_list> ")"
                | "CLOCK_DOMAIN" "(" <expression> ")"
                | "CLOCK_SESSION" "(" <expression> ")"
                | "ORIGINAL_TIME" "(" <expression> ")"
                | "RECEIVED_TIME" "(" <expression> ")"
                | "CLOCK_VERSION" "(" <expression> ")"
                | "CLOCK_ERROR" "(" <expression> ")"
<expression_list> ::= <expression> | <expression_list> "," <expression>
<provenance_opt> ::= ε | "WITH" "PROVENANCE" <alias_clause_opt>
<alias_clause_opt> ::= ε | "AS" <alias>
```

## Declared Items

| Item | Type and rules |
|---|---|
| TIMESTAMP | The DATETIME column used for comparison. For TAG, BASETIME when omitted |
| ID | A stable, non-NULL scalar tuple identifying the source row |
| CLOCK_DOMAIN | A clock name string. utc by default for a new source input |
| CLOCK_SESSION | A non-UTC execution session. Required and non-NULL when not UTC |
| ORIGINAL_TIME and RECEIVED_TIME | The source and receive DATETIME. NULL when not provided |
| CLOCK_VERSION | A scalar for the external correction version |
| CLOCK_ERROR | Non-negative integer nanoseconds. Omission and NULL mean unknown |

SOURCE uses that input's public columns and the permitted scalar expressions. Do not use
aggregates, windows, subqueries, ARRAY, JSON, or VECTOR in ID. Do not give the same ID to
different source rows. A differing domain or session is a join error, and CLOCK_ERROR is not added
to the tolerance automatically. Specifying a domain alone does not convert times. A derived
SAMPLE inherits the clock, and a bucket without a real observation can remain unknown.

Write WITH PROVENANCE after SUBSAMPLE and before the final ORDER BY or LIMIT. The default name of
the JSON column is _provenance, and a collision with an existing column name is an error. It keeps
the data row count and values. The ordinals of sources and columns start at 1, while JSON array
positions start at 0. Times, durations, and deltas are exact decimal nanosecond strings. delta_ns
is the selected time minus the reference time. Use selected, left, right, status, observed, and
reason to distinguish a genuine NULL, a non-match, the two ends of an interpolation, and a fill.

## Runnable Examples

Run this after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

See [13.9 Reading the full JSON and READ source provenance](../../../../time-series-sql/provenance/).
