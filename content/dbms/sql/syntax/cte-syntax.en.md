---
type: dbms
title: WITH, common table expressions, and recursive queries
weight: 20
toc: true
description: Break a query into steps, traverse an equipment hierarchy, and join the result with TAG readings.
aliases:
  - /dbms/reference/sql/syntax/cte-syntax/
  - /dbms-9.0/reference/sql/syntax/cte-syntax/
---

{{< dbms_since "v8.7.0" >}}

A Common Table Expression (CTE) names a `SELECT` result within one SQL statement.
Use it to split complex inline views into stages or join aggregate results
to other tables.

Standard Edition supports ordinary CTEs from 8.7.0 and [recursive CTEs](#recursive-cte) from 9.0. A CTE name is valid only in its statement. To reuse the definition in other statements, save it as a [VIEW](/dbms/sql/syntax/view-syntax/).

| Goal | Steps |
|---|---|
| Find devices whose average over the past 30 minutes is at least 80 | [Select readings → average by device → filter the result](#chain-multiple-ctes) |
| Insert per-device totals into another table | `INSERT INTO` → `WITH` → final `SELECT` |
| Find readings from sensors in a building | [Traverse the TRANSACTION hierarchy → list tags → join TAG](#recursive-cte) |

## Support scope {#support-scope}

Except for the recursive CTE row, this table describes nonrecursive CTEs.


| Feature | Supported | Description |
|---|:---:|---|
| Single nonrecursive CTE | O | CTE body and main query are `SELECT` |
| Multiple CTEs | O | Separate them with commas. Later CTEs can reference earlier ones. |
| Explicit result column names | O | Column list follows the CTE name |
| Nested CTEs | O | Outer CTEs are visible to nested `SELECT` queries |
| `INSERT SELECT` | O | Uses `INSERT INTO ... WITH ... SELECT` |
| VIEW definitions | O | Uses `CREATE VIEW ... AS WITH ... SELECT` |
| prepared statement | O | `?` or `:name` in CTE bodies and the main `SELECT` |
| EXPLAIN | O | `EXPLAIN`, `EXPLAIN FULL`, `EXPLAIN TRACE` |
| `UNION ALL`, PIVOT | O | Existing `SELECT` scope and restrictions apply |
| Table types | O | Queries LOG, TAG, LOOKUP, VOLATILE, and TRANSACTION |
| Recursive CTEs | O | 9.0 Standard can traverse TRANSACTION hierarchies and join the result to TAG and other tables |
| Materialization control | X | No `MATERIALIZED` or `NOT MATERIALIZED` |
| Data-modifying CTEs | X | No DML or DDL in CTE bodies |

CTE bodies support JOIN, aggregates, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`,
`UNION ALL`, and PIVOT under existing `SELECT` rules. LOG `DURATION`, `SERIES BY`,
window functions, and TAG ROLLUP also retain their existing rules.

See [Named Bind Parameter Syntax](/dbms/sql/syntax/named-bind-parameter-syntax/) for parameter
name rules and SDK binding methods.

## Basic syntax {#basic-syntax}

{{< sql_syntax name="with" >}}

{{< sql_syntax name="cte" >}}

### SELECT {#select}

```text
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### INSERT SELECT {#insert-select}

```text
INSERT INTO target_table [(target_column [, ...])]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

For `INSERT SELECT`, place `WITH` after the target table and column list.
The leading `WITH ... INSERT INTO ...` form used by other DBMSs is unsupported.

### VIEW {#view}

```text
CREATE [OR REPLACE] VIEW view_name AS
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### EXPLAIN {#explain}

```text
EXPLAIN [FULL | TRACE]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

## Basic usage {#basic-usage}

Examples that query actual tables assume the current user owns these three tables. If a relative filter such as `NOW - 30m` returns no rows, check for readings within the time range and adjust it to the actual timestamps in your sample data.

| Table | Type | Columns used |
|---|---|---|
| `sensor_data` | LOG | `name`, `device_id`, `time`, `value` |
| `device_info` | TRANSACTION | `device_id`, `device_name` |
| `device_summary` | LOG | `device_id`, `sample_count`, `avg_value` |

### Name a query result {#name-a-query-result}

```sql
WITH recent_data AS (
    SELECT name, time, value
    FROM sensor_data
    WHERE time >= NOW - 10m
)
SELECT name, time, value
FROM recent_data
ORDER BY time DESC;
```

Specify `ORDER BY` in the main `SELECT` to guarantee final ordering. An
`ORDER BY` inside the CTE alone does not guarantee outer-result order.

### Join aggregate results {#join-aggregate-results}

```sql
WITH top_devices AS (
    SELECT device_id,
           AVG(value) AS avg_value
    FROM sensor_data
    WHERE time >= NOW - 1h
    GROUP BY device_id
    ORDER BY avg_value DESC
    LIMIT 10
)
SELECT d.device_id,
       d.device_name,
       t.avg_value
FROM device_info d
JOIN top_devices t
  ON d.device_id = t.device_id
ORDER BY t.avg_value DESC;
```

Use this to aggregate large time-series datasets and reduce result counts
before joining reference data.

### Chain multiple CTEs {#chain-multiple-ctes}

If a device reported 70 and 90 during the last 30 minutes, its average is 80. First limit the input by time, compute the average, then apply `avg_value >= 80` in the outer query. The device stays in the result. Applying `value >= 80` to the input would keep only 90 and change the average.

```sql
WITH recent_data AS (
    SELECT device_id, value
    FROM sensor_data
    WHERE time >= NOW - 30m
),
device_avg AS (
    SELECT device_id, AVG(value) AS avg_value
    FROM recent_data
    GROUP BY device_id
)
SELECT device_id, avg_value
FROM device_avg
WHERE avg_value >= 80;
```

`device_avg` can reference the earlier `recent_data`. An earlier CTE
cannot reference a later one. Forward references are unsupported.

### Specify result column names {#specify-result-column-names}

```sql
WITH device_stat (id, sample_count, average_value) AS (
    SELECT device_id, COUNT(*), AVG(value)
    FROM sensor_data
    GROUP BY device_id
)
SELECT id, sample_count, average_value
FROM device_stat;
```

The explicit column count must match the CTE result count, and names must
be unique. Without a list, `SELECT` aliases and inline-view column naming
rules apply.

## Supported SQL contexts {#supported-sql-contexts}

### Nested SELECT {#nested-select}

```sql
WITH active_devices AS (
    SELECT device_id
    FROM sensor_data
    WHERE time >= NOW - 1m
)
SELECT d.device_id, d.device_name
FROM device_info d
WHERE d.device_id IN (
    SELECT device_id
    FROM active_devices
);
```

A CTE declared in an outer `SELECT` is visible in scalar subqueries,
`IN (subquery)`, inline views, and other nested SELECTs. Existing restrictions
on scalar subqueries and `IN (subquery)` in JOIN `ON` conditions still apply.

### INSERT SELECT {#insert-select-1}

```sql
INSERT INTO device_summary
WITH hourly_summary AS (
    SELECT device_id,
           COUNT(*) AS sample_count,
           AVG(value) AS avg_value
    FROM sensor_data
    WHERE time >= NOW - 1h
    GROUP BY device_id
)
SELECT device_id, sample_count, avg_value
FROM hourly_summary;
```

A CTE produces result rows. Target-table `INSERT SELECT` rules determine
allowed input and duplicate-key handling. CTEs do not change target
constraints or atomicity scope.

### VIEW definitions {#view-definitions}

```sql
CREATE VIEW active_device_summary AS
WITH recent_data AS (
    SELECT device_id, value
    FROM sensor_data
    WHERE time >= NOW - 10m
)
SELECT device_id,
       COUNT(*) AS sample_count,
       AVG(value) AS avg_value
FROM recent_data
GROUP BY device_id;
```

A VIEW stores the `SELECT` definition, including the CTE, and interprets
it again when queried. The same syntax applies to `CREATE OR REPLACE VIEW`.

VIEW definitions cannot use bind parameters (`?`). Put conditions that
vary per execution in the `SELECT` querying the VIEW.

### EXPLAIN {#explain-1}

```sql
EXPLAIN FULL
WITH recent_data AS (
    SELECT name, time, value
    FROM sensor_data
    WHERE time >= NOW - 5m
)
SELECT *
FROM recent_data
WHERE name = 'sensor-01';
```

Use `EXPLAIN`, `EXPLAIN FULL`, or `EXPLAIN TRACE` to inspect scans, filters,
and joins on actual tables after CTE expansion.

### Prepared statement {#prepared-statement}

Bind parameters (`?`) are allowed in CTE bodies and the main `SELECT`.

```sql
WITH selected_data AS (
    SELECT device_id, time, value
    FROM sensor_data
    WHERE device_id = ?
)
SELECT device_id, time, value
FROM selected_data
WHERE value >= ?;
```

Parameters in unreferenced CTEs are still registered and require values.
Referencing a CTE multiple times does not multiply its original parameter count.

## Names and scope {#names-and-scope}

When a CTE is an input to a chain of inner joins, use its output columns in the join predicates.
Table aliases inside the CTE are local to its query.
[Reference earlier tables in a chain of inner joins](/dbms/sql/syntax/select-syntax/#multi-inner-join)

### Declaration order {#declaration-order}

Later CTEs can reference earlier CTEs. In nonrecursive CTEs, forward references,
self-references, and mutual references are unsupported.

### Names shared with real tables {#names-shared-with-real-tables}

When an unqualified name matches both a CTE and a real TABLE or VIEW,
the CTE in the current scope takes precedence.

```sql
WITH device_info AS (
    SELECT device_id
    FROM sensor_data
)
SELECT *
FROM device_info;
```

Qualify a real table with its owner, such as `user_name.device_info`.
Owner-qualified names resolve to actual TABLEs or VIEWs, not CTEs.

### Nested scope {#nested-scope}

An inner `SELECT` can refer to a CTE defined in an outer scope. A CTE declared in an inner `SELECT` is unavailable in the outer scope. If the names coincide, the inner CTE takes precedence.

<a id="execution-and-performance-of-nonrecursive-ctes-ref"></a>

## Execution and performance of nonrecursive CTEs {#execution-and-performance-of-nonrecursive-ctes}

Machbase plans nonrecursive CTE references by expanding them into existing inline-view
forms. It does not guarantee materialization into temporary tables or
single evaluation.

Multiple references to a nonrecursive CTE can be planned and executed separately. With a recursive CTE, each reference independently reads the same accumulated result.

```sql
WITH recent_data AS (
    SELECT device_id, time, value
    FROM sensor_data
    WHERE time >= NOW - 1d
)
SELECT a.device_id, a.value, b.value
FROM recent_data a
JOIN recent_data b
  ON a.device_id = b.device_id
 AND a.time = b.time;
```

Use the following guidelines when evaluating performance.

- Avoid repeated references to CTEs that read large tables.
- Apply selective time, tag-name, and key predicates as early as possible in CTE bodies.
- When estimating performance, avoid assuming filter pushdown or automatic reuse of CTE results.
- For repeated references, consider separate queries or persisted objects.
- Inspect the actual plan for each reference with `EXPLAIN`.

Because `MATERIALIZED` and `NOT MATERIALIZED` are unsupported, users cannot
force a CTE evaluation strategy.

### CTE expansion limit {#cte-expansion-limit}

CTE expansion can generate at most 1,024 `SELECT` units per SQL statement.
This is the total after expanding repeated and chained references, not
the number of declared CTE names.

Exceeding the limit raises the following error.

```text
CTE expansion limit exceeded
```

Reduce repeated-reference chains or separate intermediate results into
another table or VIEW.

<a id="restrictions-on-nonrecursive-ctes-ref"></a>

## Restrictions on nonrecursive CTEs {#restrictions-on-nonrecursive-ctes}

The following features are unsupported.

- Self-reference without `RECURSIVE`, or mutual recursion between CTEs
- Forward references
- `MATERIALIZED`, `NOT MATERIALIZED`
- Recursive syntax `SEARCH DEPTH FIRST`, `SEARCH BREADTH FIRST`, `CYCLE`
- Leading `WITH ... INSERT`, `WITH ... UPDATE`, `WITH ... DELETE`, `WITH ... MERGE`
- INSERT, UPDATE, DELETE, MERGE, or DDL inside a CTE
- `UNION`, `INTERSECT`, `EXCEPT`
- `FREQUENCY` inside a CTE
- CTEs in custom `CREATE ROLLUP ... AS (...)` queries

{{< dbms_version_status "changed" "v9.0.0" >}}

In 9.0, a CTE body can use `UNION ALL` to combine literal SELECT statements without `FROM`, which was restricted in the 8.7 series. The following example constructs two rows without a source table and returns their sum, 3.

```sql
WITH items AS (
    SELECT 1 AS n UNION ALL SELECT 2 AS n
)
SELECT SUM(n) AS total FROM items;
```

CTEs do not expand table-type DML support. Queries and inserts on LOG, TAG,
LOOKUP, VOLATILE, and TRANSACTION follow their existing rules.

## Diagnose errors {#diagnose-errors}

| Condition | Check |
|---|---|
| Duplicate CTE name | Declare each name only once within a `WITH` clause. |
| Column count mismatch | Match the number of declared CTE columns to the number of columns returned by `SELECT`. |
| Duplicate column name | Remove duplicate names from the explicit column list. |
| Forward reference | Declare the referenced CTE first. |
| Self-reference | Check `WITH RECURSIVE` and the conditions for recursive queries. |
| Table not found | Check whether a qualified name resolves to a real TABLE/VIEW instead of a CTE. |
| Expansion limit exceeded | Shorten repeated reference chains or store intermediate results in a separate object. |
| VIEW bind error | Remove `?` from VIEW/CTE definitions and apply predicates when querying. |
| Syntax error | Check for unsupported recursion, materialization, or a statement beginning with `WITH ... DML`. |

## Migrate from another DBMS {#migrate-from-another-dbms}

| Source feature | Machbase approach |
|---|---|
| `WITH RECURSIVE` in other database systems | Adapt the query to the recursive CTE scope below. |
| `MATERIALIZED` | Remove the keyword. The CTE can be evaluated more than once. |
| `NOT MATERIALIZED` | Remove the keyword and inspect `EXPLAIN`. |
| Oracle recursive subquery factoring | Rewrite with `WITH RECURSIVE`. Use an anchor and a recursive term with one direct self-reference. Replace `SEARCH` and `CYCLE` with depth and path conditions. |
| SQL Server `WITH ... UPDATE/DELETE/MERGE` | Separate the CTE and DML and follow the target table’s rules. |
| Recursive `SEARCH` or `CYCLE` | Handle paths and cycle detection in applications or stored columns. |

## Related documentation {#related-documentation}

- [SELECT syntax](/dbms/sql/syntax/select-syntax/)
- [DML syntax](/dbms/sql/syntax/dml-syntax/)
- [VIEW syntax](/dbms/sql/syntax/view-syntax/)
- [Set Operators](/dbms/sql/syntax/set-operator-syntax/)
- [PIVOT syntax](/dbms/sql/syntax/pivot-syntax/)
- [Window Functions and OVER](/dbms/sql/syntax/window-function-over-syntax/)
- [Query Analysis and EXPLAIN](/dbms/operations/tuning/performance-query-tuning/)

## Recursive CTE {#recursive-cte}

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables.
A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables.

- The **anchor** selects the starting rows. It can also select constants without a table.
- The **recursive term** references itself directly once in FROM. Limit depth or exclude visited nodes if cycles are possible.
- **Queries that read the result** follow ordinary SELECT rules. Subsequent CTEs and subqueries in the final SELECT
  can read TAG DATA and METADATA. The usual permissions and input rules apply to views, READ, system tables and time joins.

The input restriction also covers indirect references through ordinary CTEs, views and subqueries.
For [ERR-02392](/dbms/reference/error-codes/#recursive-input), find the keys first and join readings after traversal.

[Aggregate sensor readings by building](/dbms/tables/tag/patterns-scenarios/#building-sensors)

Even when you write `WITH RECURSIVE`, a definition without a self-reference is handled as an
ordinary non-recursive CTE.
In that case the keyword alone does not restrict the input table to TRANSACTION.
For example, `WITH RECURSIVE` can be used with a LOOKUP table definition that has no
self-reference.
When several definitions are declared together, the support conditions apply according to whether
each definition actually recurses.

```sql
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;
```

The anchor produces 1. The recursive term adds 1 only if the previous value is less than 5. The five result rows are `1, 2, 3, 4, 5`. Once the last row is 5, there is no further input and recursion stops.

`UNION` eliminates a row only if every column matches an accumulated row. A device reached again at a different depth may yield a new row if depth is one of the output columns. Use depth or path conditions when the hierarchy can contain cycles. `UNION ALL` keeps duplicates.


| Item | Current scope |
|---|---|
| Recursive structure | Join the anchor and a recursive term with one direct self-reference using UNION or UNION ALL |
| Mixed CTEs | Non-recursive and recursive CTEs can be defined together in the same WITH RECURSIVE |
| Multiple references | Each reference independently reads the accumulated result of the same recursive CTE |
| Integers | Promote to LONG or ULONG to avoid narrowing the range during iteration. Match the type of ID references too |
| DECIMAL | Preserve the anchor's precision and scale and CAST recursive values to the same type |
| String paths | Allow enough VARCHAR width in both terms. Check the cost and possible truncation for long paths. |
| Accumulated deduplication under recursive UNION | Integers, reals, DECIMAL, DATETIME, VARCHAR, BINARY, IP |
| Types excluded from recursive UNION | TEXT, CLOB, BLOB, JSON, ARRAY, and VECTOR raise an explicit error |
| UNION ALL result columns | Keeps duplicates. The original query's type restrictions apply. Check actual results for large values and NULLs. |

Mutual recursion and recursive definitions that reference outer rows are unsupported. The recursive term cannot contain aggregates, window functions, sorting, LIMIT, or subqueries. `SEARCH`, `CYCLE`, `MAXRECURSION`, and recursive execution on Cluster Edition are also unsupported. The final SELECT can use aggregation, sorting, and `NOT EXISTS` to choose a representative path.

The depth range of 0–4 in the tutorial tool applies to that example. SQL execution iterations and the [CTE expansion limit](#cte-expansion-limit) are separate.

[Recursive SQL exercises](/dbms/ai-search/recursive-sql/)

### Result reuse and read consistency {#result-reuse-and-read-consistency}

Each execution builds the recursive result on first use. References read it independently.
Re-executing a prepared statement builds a fresh result. Separate preparation queries, such as
dynamic PIVOT column discovery, do not share it.

In autocommit mode the first TRANSACTION scan sets the read point for the statement.
An explicit transaction retains its read point and sees its own changes. TAG follows its own
visibility rules. Repeating the query may show new readings with the same hierarchy.
A single statement does not guarantee an atomic snapshot across stores.

### Joining multiple tables {#joining-multiple-tables}

- For `ERR-02132`, check ON for a scalar subquery or `IN (SELECT ...)`. Move INNER JOIN filters to WHERE.
  For a LEFT JOIN, filter the right input in a nonrecursive CTE first.
- For `ERR-02101`, check whether TAG is the only link between two inputs. If all three keys identify
  the same sensor, join the hierarchy to the sensor list before adding TAG in an INNER JOIN.
- Use `UNION ALL` to combine final SELECT queries and apply `SELECT DISTINCT` to the combined result
  if needed. Recursive definitions also allow `UNION`.
