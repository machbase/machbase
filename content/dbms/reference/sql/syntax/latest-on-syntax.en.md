---
type: docs
title: 'LATEST ON'
weight: 82
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/latest-on-syntax/
---

{{< dbms_since "v9.0.0" >}}

Used in the Standard Edition. In the BNF, ε means omission. expression, column, alias, and
source mean a SELECT expression, a column, an alias, and a table or derived query
respectively. Apply the type, range, and combination restrictions below the BNF together with
it.

## BNF

```bnf
<latest_opt> ::= ε | "LATEST" "ON" <column> "PARTITION" "BY"
                    <column_list> <tie_opt>
<column_list> ::= <column> | <column_list> "," <column>
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

Place it after WHERE and before SAMPLE BY and GROUP BY. The LATEST column must be the same as
the designated DATETIME time axis. It returns one latest row per key from the input that passed
WHERE. A key with no input is not emitted. The default on a tie is ERROR; specify FIRST or LAST
with non-NULL, unique BY keys. The final ORDER BY is the output order.

In a composite key, an arrangement where VARCHAR is not last may fail to reduce the same group to
a single latest row. For verified numeric keys, the VARCHAR-last ordering, and the edge cases, see
[14.2 LATEST ON](../../../../time-series-sql/latest/).

An ambiguous choice at a timestamp raises `ERR-02391`. Use `TIE ERROR` to detect it or specify a
unique, non-NULL order with `TIE FIRST BY` or `TIE LAST BY`. Add an ID if sequence numbers also tie.
[Resolve ties](../../../../troubleshooting/tie-conflict/#tie-policies)

## Runnable Examples

Run this after [the common exercise setup](../../../../time-series-sql/#exercise-setup).

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```
