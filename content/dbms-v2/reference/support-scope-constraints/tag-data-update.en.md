---
type: dbms-v2
title: "Requirements for correcting TAG measurements"
weight: 40
toc: true
original: /dbms/reference/support-scope-constraints/tag-data-update/
description: "Check the target rows and the affected aggregation intervals before correcting a value at a specific time."
---

In the [TAG correction exercise](/dbms-v2/tables/tag/tag-data-update-correction/), compare the original data before and after the change. To correct device attributes in metadata, follow the [TAG metadata](/dbms-v2/tables/tag/tag-metadata/) procedure.

{{< dbms_since "v8.7.0" >}}

For example, to correct thermometer `TEMP-01`’s 12:30 reading from 99.0 to 25.0, first verify that it is a time-based TAG table and the column holds measurement data.

| What to change | Method |
|---|---|
| A reading at a particular instant | Include both a tag and a time condition in `UPDATE table_name SET ... WHERE ...`. |
| Thermometer installation location | Update tag attributes with `UPDATE ... METADATA`. |
| Recorded tag name or measurement time | Unavailable as a SET target for measurement UPDATE. See [Preserve and correct the original data](/dbms-v2/tables/tag/tag-data-update-correction/#design-correction-tag). |
| A minute average already computed | After correcting the source, check [whether you can rebuild the ROLLUP](/dbms-v2/reference/support-scope-constraints/rollup/). |

{{< dbms_since "v8.7.0" >}} Applies to user-created time-based TAG tables in Standard Edition.
Cluster Edition does not support TAG data UPDATE. Direct UPDATE on internal TAG storage tables is also unsupported.

## WHERE predicate support {#where-predicate-support}

An O below means **you can use that predicate as part of a combination**. `name = 'tag-01'` alone lacks the time condition. `time = t1` alone lacks the tag condition. Both fail. Combine one tag selection and at least one BASETIME condition with `AND`.

| WHERE Predicate | Support | Notes |
|-----------|:---:|------|
| `name = 'tag-01'` | O | Select one tag |
| `name = ?`, `name = :tag_name` | O | Select one tag with a positional/named bind |
| `? = name`, `:tag_name = name` | O | Reversed equality is also supported. Prefer placing the column on the left. |
| `name IN ('tag-01', 'tag-02')` | O | Literal and bind value lists are supported. Subquery `IN` is unsupported. |
| `name LIKE 'tag-%'` | O | Expand to tags matching the pattern |
| `time = t1` | O | BASETIME equality predicate |
| `time = ?`, `time = :base_time` | O | Specify base time with a positional/named bind |
| `? = time`, `:base_time = time` | O | Reversed equality supported |
| `time BETWEEN t1 AND t2` | O | Both endpoints inclusive |
| `time >= t1 AND time < t2` | O | Combinations of `>`, `>=`, `<`, and `<=` supported |
| `time >= ? AND time < ?` | O | Bind markers supported for range bounds |
| One-sided time predicate | O | For example, `time >= t1` |
| Data column predicate | O | For example, `value > 100`, combined with tag/time predicates |
| UPDATE without predicates | X | An UPDATE on all TAG data is unsupported. |
| Time predicate without tag selection | X | Target tags must be specified |
| Tag predicate without a time predicate | X | A BASETIME range must be specified |
| `OR` predicate | X | Not allowed in TAG data UPDATE predicates |
| Subquery/aggregate expression | X | Cannot be used to select rows for UPDATE. |
| Tag/axis columns wrapped in functions or expressions | X | Tag selectors and BASETIME predicates must reference columns directly |

In `name = 'TEMP-01' AND time >= t1 AND time < t2`, for example, replace `t1` and `t2` with actual start and end times. This avoids overlapping the next interval at the boundary. Multiple rows at the same instant can all qualify, so check the matching count and values before making changes.

Parameters replace only the predicate values. Running the same prepared statement again selects rows using the newly bound values. No match returns an affected row count of 0 without an error.

## SET target support {#set-target-support}

| SET Target | Support | Notes |
|---------|:---:|------|
| Data column | O | User data columns such as `value` and auxiliary columns |
| `SUMMARIZED` data column | O | Updates original TAG data |
| Multiple data columns | O | Can be specified in the same UPDATE |
| `name` (PRIMARY KEY) | X | Tag names cannot be changed |
| `time` (BASETIME) | X | The time axis column cannot be changed |
| Metadata column | X | Use `UPDATE table_name METADATA SET ...` |
| Hidden/system column | X | Internal columns cannot be UPDATE targets |

SET expressions may use constants, bind variables, arithmetic, functions, `CASE`, and string concatenation without existing row column references, and NULL if column constraints allow it. SET right-hand expressions cannot reference existing row columns, subqueries, or aggregates.


`SET value = 25.0` is valid. The server rejects `SET value = value + 1` because it reads a value from the existing row. If you need the current value to calculate a correction, check the target rows and values first and supply the calculated result.

## Verify the change {#verify-the-change}

1. Follow [Check and correct readings](/dbms-v2/tables/tag/tag-data-update-correction/) to query the original rows with the same conditions. If the count is 0 immediately after insertion, repeat the query before resubmitting data or widening the target.
2. If you need to preserve the original reading, keep the corrected value and correction flag in separate columns. Distinguish NULL for an invalid measurement from a valid reading of 0.
3. Reread the modified interval and compare it with the stored aggregates. If an update across several tags fails, identify what changed and what remains before retrying.

<a id="related-syntax-and-diagnostics-ref"></a>

## Related syntax and diagnostics {#related-syntax-and-diagnostics}

See [TAG data UPDATE](/dbms-v2/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind) for syntax and parameters, [Named Bind Parameter](/dbms-v2/sql/syntax/named-bind-parameter-syntax/) for binding by name and position in each SDK, and [TAG restrictions and troubleshooting](/dbms-v2/tables/tag/constraints-errors-troubleshooting/) for diagnostics.
