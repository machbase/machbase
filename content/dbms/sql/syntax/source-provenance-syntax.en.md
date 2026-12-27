---
type: dbms
title: TIMESTAMP, WITH SOURCE, and WITH PROVENANCE
weight: 85
toc: true
description: Trace selected readings and the observations used to interpolate or fill gaps. Distinguish a stored NULL from a missing match.
aliases:
  - /dbms/reference/sql/syntax/source-provenance-syntax/
  - /dbms-9.0/reference/sql/syntax/source-provenance-syntax/
---

{{< dbms_since "v9.0.0" >}}

In Standard Edition, declare the time axis and row identifiers for the input, then include provenance in the final result. In the BNF, `ε` means the part may be omitted.

| Syntax | Where to specify it | Role |
|---|---|---|
| `TIMESTAMP(ts)` | After the input or its alias | Select the DATETIME axis to use for comparison |
| `WITH SOURCE(ID(...))` | After that input's time axis | Specify source row and clock information |
| `WITH PROVENANCE AS P` | Before the final ORDER BY and LIMIT | Show provenance in JSON result column P |

## BNF {#bnf}

{{< sql_syntax name="source" >}}

{{< sql_syntax name="provenance" >}}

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

## Declared items {#declared-items}

| Item | Type and rules |
|---|---|
| TIMESTAMP | The DATETIME column used for comparison. For TAG, BASETIME when omitted |
| ID | A single non-NULL value or a combination of non-NULL values that identifies the source row |
| CLOCK_DOMAIN | String naming the clock. The default for a new source is utc. |
| CLOCK_SESSION | Session identifier required for a non-UTC clock. Cannot be NULL. |
| ORIGINAL_TIME and RECEIVED_TIME | The source and receive DATETIME. NULL when not provided |
| CLOCK_VERSION | A scalar for the external correction version |
| CLOCK_ERROR | Non-negative integer nanoseconds. Omission and NULL mean unknown |

SOURCE uses that input's public columns and the permitted scalar expressions. Do not use
aggregates, windows, subqueries, ARRAY, JSON, or VECTOR in ID. Do not give the same ID to
different source rows. A differing domain or session is a join error, and CLOCK_ERROR is not added
to the tolerance automatically. Specifying a domain alone does not convert times. A derived
SAMPLE inherits the clock, and a bucket without a real observation can remain unknown.

Place WITH PROVENANCE after SUBSAMPLE and before the final ORDER BY and LIMIT. The JSON column defaults to _provenance. A name conflict causes an error. Data values and row counts remain unchanged. The ordinals in sources and columns start at 1. JSON array indexes start at 0. Timestamps, intervals, and deltas are exact decimal strings in nanoseconds. delta_ns is the selected time minus the reference time. Use selected, left, right, status, observed, and reason to distinguish stored NULLs, missing matches, interpolation endpoints, and filled values.

### UNION ALL and provenance {#union-provenance}

Combining SELECT branches that each use `WITH PROVENANCE` with `UNION ALL` raises `ERR-02010` (`E_PROVENANCE_UNION_ALL`), including in a subquery or a VIEW.
Run the queries separately to keep provenance. Adding it on just one side can produce unequal column counts because it adds a JSON column.

## Runnable examples {#runnable-examples}

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT e.ID,m.VALUE FROM TS13_EVENT e WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ASOF JOIN TS13_MOTOR m WITH SOURCE(ID(ID),CLOCK_DOMAIN('utc'))
ON e.NAME=m.NAME TOLERANCE 5s WHERE e.ID=2
WITH PROVENANCE AS P;
```

The result shows event ID 2, a reading of 324, and provenance column `P`. The alarm occurred at second 21 and the reading at second 18, so `delta_ns` is `-3000000000`. A tolerance of five seconds makes this observation eligible. See [Full JSON and field definitions](/dbms/query/provenance/).
