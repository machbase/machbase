---
type: dbms
title: SELECT hints
weight: 40
toc: true
description: Place a hint after SELECT to control index selection, parallel execution, sampling, or the scope of file schema inference.
aliases:
  - /dbms/reference/sql/syntax/select-hint-syntax/
  - /dbms/reference/sql/hint-dictionary-select/
  - /dbms-9.0/reference/sql/syntax/select-hint-syntax/
  - /dbms-9.0/reference/sql/hint-dictionary-select/
---

{{< dbms_since >}}

A **SELECT hint** adds instructions about how to execute a query. For a narrow range query, for
example, you can request a particular index and compare the rows read and elapsed time with the
server’s default plan.

First record the SQL and results without hints. Identify why you need a specific access path, then compare plans with and without the hint under the same conditions. Even if the query succeeds, check the [execution plan](/dbms/operations/tuning/performance-query-tuning/#use-explain) for the intended index.

## Hint syntax {#hint-syntax}

{{< sql_syntax name="hint-index" >}}

{{< sql_syntax name="hint-sampling" >}}

```text
SELECT /*+ hint_clause */ ...
SELECT /*+ hint1 hint2 */ ...
```

Place hints in a `/*+ ... */` block immediately after `SELECT`.

## Main hints {#main-hints}

### Execution plan hints {#execution-plan-hints}

| Hint | Syntax | Description |
|------|------|------|
| `PARALLEL` | `/*+ PARALLEL(table, n) */` | Set parallelism factor |
| `NOPARALLEL` | `/*+ NOPARALLEL(table) */` | Disable parallel processing |
| `FULL` | `/*+ FULL(table) */` | Force a full scan instead of an index scan |
| `INDEX` | `/*+ INDEX(table, index) */` | Request an access path using the specified table and index |
| `NO_INDEX` | `/*+ NO_INDEX(table, index) */` | Disable a specific index |
| `ROLLUP_TABLE` | `/*+ ROLLUP_TABLE(rollup_table) */` | Force a specific ROLLUP table |
| `RID_RANGE` | `/*+ RID_RANGE(table, start, end) */` | Specify an RID range |
| `SCAN_FORWARD` | `/*+ SCAN_FORWARD(table) */` | Scan oldest records first (LOG tables) |
| `SCAN_BACKWARD` | `/*+ SCAN_BACKWARD(table) */` | Scan newest records first (LOG tables) |

Composite FIRST/LAST requires a ROLLUP with matching keys and directions, not merely any
EXTENSION. An existing but incompatible ROLLUP_TABLE target returns `ERR-02813`
(`Token = ROLLUP ordering mismatch, Unit = 0`). A nonexistent target returns `ERR-02025`.
Other ROLLUP validation errors may occur first.

### Data processing hints {#data-processing-hints}

| Hint | Syntax | Description |
|------|------|------|
| `SAMPLING` | `/*+ SAMPLING(0.01) */` | Sample matching input rows at the specified rate |

{{< dbms_since "v9.0.0" >}}

On Standard Edition, when a SELECT column supplies [input to READ](/dbms/sql/syntax/read-syntax/#sql-result-input-and-read-infer), specify the outer READ alias and inference scope using `/*+ READ_INFER(src, FULL) */` or `/*+ READ_INFER(src, SAMPLE, 32, 20480) */`. SAMPLING controls the actual number of data rows read from a file and is a separate operation.

`INDEX` and `NO_INDEX` on an inline view alias are ignored. Apply the hint inside the SELECT that reads the base table. LOG and KV use a full scan when no condition can use the index. Check with `EXPLAIN`.

## Examples {#examples}

Each example requires a different input.

| Hint | What to prepare |
|---|---|
| `PARALLEL`, `NO_INDEX` | `sensor_log` with columns `sensor` for the name, `ts` for time, and `value` for the reading, plus the `idx_ts` index |
| `ROLLUP_TABLE` | A minute rollup over `tag.value`. Check the actual name in `V$ROLLUP`. |
| `SAMPLING` | A TAG table with `name` as the tag name column. If the column is `t_name`, change both the SELECT list and WHERE. |

Adapt the parallelism, time filter, and rollup name to your environment. If you have only the source data, start with [Create and select a rollup](/dbms/tables/rollup/query-syntax-rollup/).

```sql
-- Parallel processing with 8 threads
SELECT /*+ PARALLEL(sensor_log, 8) */ sensor, AVG(value)
  FROM sensor_log
 WHERE ts BETWEEN TO_DATE('2024-01-01', 'YYYY-MM-DD')
               AND TO_DATE('2024-01-31', 'YYYY-MM-DD')
 GROUP BY sensor;

-- Disable a specific index
SELECT /*+ NO_INDEX(sensor_log, idx_ts) */ *
  FROM sensor_log
 WHERE ts > TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- Force a specific rollup table. Substitute the registered rollup name.
SELECT /*+ ROLLUP_TABLE(_rollup_tag_value_min) */
       name, rollup('min', 5, time) AS t, AVG(value)
  FROM tag
 WHERE name = 'TEMP-01'
 GROUP BY name, t;

-- Sample 1% from a range capped at 100,000 matching rows
SELECT /*+ SAMPLING(0.01) */ name, time, value
  FROM tag
 WHERE name = 'TAG_99'
 LIMIT 100000;
```

## Subsections {#subsections}

- [SAMPLING Hint](/dbms/sql/syntax/select-hint-syntax/sampling-hint/) — Rate-based sampling details

## Related documentation {#related-documentation}

- [Query Performance Tuning](/dbms/operations/tuning/performance-query-tuning/) — Execution plans and hint selection
