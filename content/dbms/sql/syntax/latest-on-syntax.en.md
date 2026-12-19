---
type: dbms
title: LATEST ON for the latest observation per key
weight: 82
toc: true
description: Get each sensor's latest timestamp and the reading from the same row. Its latest value may differ from its maximum.
aliases:
  - /dbms/reference/sql/syntax/latest-on-syntax/
  - /dbms-9.0/reference/sql/syntax/latest-on-syntax/
---

{{< dbms_since "v9.0.0" >}}

In Standard Edition, compare timestamps to select the latest row for each group. If a temperature fell from 30 to 20, the latest reading is 20 and the maximum is 30. Using the tag name as the key returns each device's most recent state in one row.

{{< dbms-path "Select the latest observation" "Filter candidates with WHERE" "Group with PARTITION BY" "Select the latest time with LATEST ON" "Resolve ties" "Display with ORDER BY" >}}

In the BNF, `ε` means the clause can be omitted.

## BNF {#bnf}

{{< sql_syntax name="latest" >}}

```bnf
<latest_opt> ::= ε | "LATEST" "ON" <column> "PARTITION" "BY"
                    <column_list> <tie_opt>
<column_list> ::= <column> | <column_list> "," <column>
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

Place `LATEST ON` after `WHERE` and before `SAMPLE BY` and `GROUP BY`. Its DATETIME column must match the input time axis. A key appears only if at least one row matches `WHERE`. The final `ORDER BY` affects only the display order of the selected rows.

| Question | Where to put the predicate |
|---|---|
| Which row recorded the most recent alarm? | Apply the alarm condition in `WHERE` before `LATEST ON` |
| Which devices had an alarm on their most recent reading? | Choose the latest row in an inner SELECT, then check its status in the outer `WHERE` |

If a VARCHAR component is not last in a composite key, the result might include more than one latest row for the same group. See [LATEST ON](/dbms/query/latest/) for tested numeric keys followed by a final VARCHAR, and for boundary cases.

An ambiguous choice at a timestamp raises `ERR-02391`. Use `TIE ERROR` to detect it or specify a
unique, non-NULL order with `TIE FIRST BY` or `TIE LAST BY`. Add an ID if sequence numbers also tie.
[Resolve ties](/dbms/troubleshooting/tie-conflict/#tie-policies)

## Runnable examples {#runnable-examples}

Run this after [the common exercise setup](/dbms/query/#exercise-setup).

```sql
SELECT NAME,VALUE FROM TS13_STATUS  LATEST ON TIME PARTITION BY NAME ORDER BY NAME;
```

The example returns 5 for `alpha`, 42 for `beta`, and 18 for `gamma`. Compare [changing the query range](/dbms/query/latest/#example-2) with [handling ties at the latest timestamp](/dbms/query/latest/#example-9).
