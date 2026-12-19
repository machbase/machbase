---
type: dbms
title: Define and query stored ROLLUP aggregates
weight: 180
toc: true
description: Build a rollup from raw TAG data or a lower-level rollup, or store a custom query result in a separate TAG table.
aliases:
  - /dbms/reference/sql/syntax/rollup-syntax/
  - /dbms-9.0/reference/sql/syntax/rollup-syntax/
---

{{< dbms_since >}}

If readings arrive every second but you query them by minute, store precomputed aggregates on a time-based TAG table. First choose the columns, intervals, and conditions your queries need.

| Aggregate to build | Definition | How to verify it |
|---|---|---|
| Minute averages of raw readings | `ON source_tag(value) INTERVAL 1 MIN` | Group by `rollup('min', 1, time)` |
| Hourly aggregates from minute aggregates | `FROM source_rollup INTERVAL 1 HOUR` | Check that the larger interval is a multiple of the smaller one |
| Aggregate only rows matching a condition | Add `WHERE` at the end of a regular definition | Compare the aggregate and source using the same condition |
| Also store the first and last values | Add `EXTENSION` and the required sort order | Compare the sort keys in `FIRST` and `LAST` |
| Store the result of a custom aggregate expression | `INTO (destination_tag) AS (SELECT ...)` | Query the target TAG directly and recompute as needed |

For example, if the first minute has values 10 and 20 and the second has just 30, the minute averages are 15 and 30. Prepare the tables and data in the [creation and query tutorial](/dbms/tables/rollup/create-delete-rollup/#creation-duplicate-name-checks-and-queries-ref).

<a id="create-rollup"></a>

## Creation {#creation}

{{< sql_syntax name="rollup" >}}

{{< sql_syntax name="custom-rollup" >}}

The following block shows the syntax. Omit the brackets and braces when writing a statement.

```text
CREATE ROLLUP [IF NOT EXISTS] name
    ON source_tag [(column_name | json_path_expression)]
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
    [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
    FROM source_rollup
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    [EXTENSION [ORDER BY basetime_column [ASC | DESC], data_column [ASC | DESC] [, ...]]]
    [WHERE predicate];

CREATE ROLLUP [IF NOT EXISTS] name
    INTO (destination_tag)
    AS (SELECT ...)
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }];
```

- EXTENSION optionally accepts ORDER BY sort keys. Do not append an extension_name.
- CREATE uses SEC/MIN/HOUR. Distinguish these from query units such as DAY.
- Ordinary numeric columns can be specified without SUMMARIZED. JSON path aggregation differs from
  whole-document aggregation. Whole-document and automatic WITH ROLLUP creation require SUMMARIZED.
- FROM intervals must be larger integer multiples of the source interval, with matching extension attributes and aggregation modes.
- WAKEUP must be positive, no greater than the aggregation interval, and divide it evenly.
- Custom is Standard-only and requires one source TAG and a precreated target TAG.
  Put WHERE inside SELECT. Direct BASETIME predicates, JOIN, and FROM subqueries are disallowed.
- If the name already exists, `IF NOT EXISTS` keeps the existing definition. SQL syntax and the source must still be checked. Verify the source table, aggregation interval, and schedule in `V$ROLLUP`.

<a id="drop-rollup"></a>

## Deletion {#deletion}

```text
DROP ROLLUP rollup_name;
```

Drop higher-level ROLLUPs that reference others first. Dropping a Custom target TAG is rejected
while related jobs remain. Before using CASCADE on the source TAG, check which related ROLLUPs
will be removed. Manage user Custom target tables with their own lifecycle.

<a id="alter-rollup"></a>

## Control {#control}

Replace `rollup_name` with the actual name and run only the required statements below. To force a hierarchy to catch up, start with the lower-level jobs nearest the source.

```text
ALTER ROLLUP rollup_name STOP;
ALTER ROLLUP rollup_name START;
ALTER ROLLUP rollup_name WAKEUP;
ALTER ROLLUP rollup_name FORCE;
ALTER ROLLUP rollup_name SET WAKEUP INTERVAL 10 SEC;
```

These commands require existing jobs and valid interval conditions.
Jobs start automatically at creation. Repeating an already-started/stopped state may cause an error.
WAKEUP returns without waiting for completion. FORCE waits for the target to catch up with its
source processing range.
For historical source corrections, check [REBUILD's separate support scope](/dbms/sql/syntax/rollup-rebuild-syntax/).

## Queries and candidate selection {#queries-and-candidate-selection}

```text
rollup(time_unit, period, basetime_column [, origin])
```

Quote the unit in single quotes and use a positive integer for the period, as in `rollup('min', 1, time)`. The result is a DATETIME marking the bucket's reference time. Use `rollup()` explicitly to query stored aggregates. Keep the original `DATE_TRUNC` and `GROUP BY` query for comparison against the source. If no applicable rollup exists, query the source directly.

Automatic selection first looks for unconditional candidates matching the column, path, mode,
and FIRST/LAST keys and directions. For ordinary aggregates that can use either kind, nullable value
columns prefer candidates without a sort definition within the same condition category. Confirmed NOT NULL values treat both kinds equally. `COUNT(*)` does not infer a value column's
NOT NULL property. The largest eligible interval dividing the query period is selected next,
followed by registration order for equal intervals. Use ROLLUP_TABLE to fix the dataset.
See the [detailed selection rules](/dbms/tables/rollup/extension-rollup/#ordered-rollup-selection).

For SEC and MIN, the candidate interval is checked against period seconds or minutes. For HOUR, DAY, WEEK, MONTH, and YEAR, candidate selection uses period hours. The calendar calculation for the result bucket is separate. Check the first-of-month requirement for monthly and yearly origins.

When returning name for a per-tag aggregate, include name in GROUP BY. Match the time range, origin, NULL handling, and candidate conditions before comparing with the source. Ordinary numeric ROLLUP supports MIN, MAX, SUM, COUNT, AVG, and SUMSQ. The extension adds FIRST and LAST. Distinguish FIRST and LAST on source rows from the extension required for stored rollups. For JSON, distinguish counting documents from counting rows with a value at a given path.

For runnable creation, query, and error examples, see [Use ROLLUP](/dbms/tables/rollup/) and [query syntax](/dbms/tables/rollup/query-syntax-rollup/).

## Ordered EXTENSION definition {#ordered-extension-definition}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} Composite FIRST/LAST and ordered EXTENSION ROLLUP are supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series. Check the edition limits below.

```text
CREATE ROLLUP [IF NOT EXISTS] name
    ON source_tag (numeric_column)
    INTERVAL n { SEC | MIN | HOUR }
    [WAKEUP INTERVAL m { SEC | MIN | HOUR }]
    EXTENSION ORDER BY basetime_column [ASC | DESC],
                       data_column [ASC | DESC] [, ...]
    [WHERE predicate];
```

Specify ORDER BY after EXTENSION in an ON definition. EXTENSION without ORDER BY remains valid.
A FROM hierarchy inherits the source keys and directions when ORDER BY is omitted.
If explicitly specified, its keys and directions must match the source definition.
Custom INTO...AS uses composite FIRST/LAST inside SELECT, not this clause.

[Complete data and ordered ROLLUP example](/dbms/tables/rollup/extension-rollup/#composite-first-last).
