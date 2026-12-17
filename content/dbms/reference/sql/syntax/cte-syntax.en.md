---
type: docs
title: 'WITH / CTE'
weight: 20
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/cte-syntax/
---

{{< dbms_since "v8.7.0" >}}

A Common Table Expression (CTE) names a `SELECT` result within one SQL statement.
Use it to split complex inline views into stages or join aggregate results
to other tables.

Machbase 8.7.0 Standard Edition supports nonrecursive SELECT CTEs. A CTE exists
only within its SQL statement and is not stored as a database object.

## Support Scope

Except for the recursive CTE row, this table describes nonrecursive CTEs.

| Feature | Supported | Description |
|---|:---:|---|
| Single nonrecursive CTE | O | CTE body and main query are `SELECT` |
| Multiple CTEs | O | Comma-separated; later CTEs can reference earlier ones |
| Explicit result column names | O | Column list follows the CTE name |
| Nested CTEs | O | Outer CTEs are visible to nested `SELECT` queries |
| `INSERT SELECT` | O | Uses `INSERT INTO ... WITH ... SELECT` |
| VIEW definitions | O | Uses `CREATE VIEW ... AS WITH ... SELECT` |
| Prepared statements | O | `?` or `:name` in CTE bodies and the main `SELECT` |
| EXPLAIN | O | `EXPLAIN`, `EXPLAIN FULL`, `EXPLAIN TRACE` |
| `UNION ALL`, PIVOT | O | Existing `SELECT` scope and restrictions apply |
| Table types | O | Queries LOG, TAG, LOOKUP, VOLATILE, and TRANSACTION |
| Recursive CTEs | O | 9.0 Standard can traverse TRANSACTION hierarchies and join the result to TAG and other tables |
| Materialization control | X | No `MATERIALIZED` or `NOT MATERIALIZED` |
| Data-modifying CTEs | X | No DML or DDL in CTE bodies |

CTE bodies support JOIN, aggregates, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`,
`UNION ALL`, and PIVOT under existing SELECT rules. LOG `DURATION`, `SERIES BY`,
window functions, and TAG ROLLUP also retain their existing rules.

See [Named Bind Parameter Syntax](../named-bind-parameter-syntax/) for parameter
name rules and SDK binding methods.

## Basic Syntax

### SELECT

```sql
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### INSERT SELECT

```sql
INSERT INTO target_table [(target_column [, ...])]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

For `INSERT SELECT`, place `WITH` after the target table and column list.
The leading `WITH ... INSERT INTO ...` form used by other DBMSs is unsupported.

### VIEW

```sql
CREATE [OR REPLACE] VIEW view_name AS
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### EXPLAIN

```sql
EXPLAIN [FULL | TRACE]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

## Basic Usage

The examples assume the current user owns these tables:

| Table | Type | Columns used |
|---|---|---|
| `sensor_data` | LOG | `name`, `device_id`, `time`, `value` |
| `device_info` | TRANSACTION | `device_id`, `device_name` |
| `device_summary` | LOG | `device_id`, `sample_count`, `avg_value` |

### Name a Query Result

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

Specify `ORDER BY` in the main SELECT to guarantee final ordering. An
`ORDER BY` inside the CTE alone does not guarantee outer-result order.

### Join Aggregate Results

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

### Chain Multiple CTEs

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
cannot reference a later one; forward references are unsupported.

### Specify Result Column Names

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
be unique. Without a list, SELECT aliases and inline-view column naming
rules apply.

## Supported SQL Contexts

### Nested SELECT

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

A CTE declared in an outer SELECT is visible in scalar subqueries,
`IN (subquery)`, inline views, and other nested SELECTs. Existing restrictions
on scalar subqueries and `IN (subquery)` in JOIN ON conditions still apply.

### INSERT SELECT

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

A CTE produces result rows; target-table `INSERT SELECT` rules determine
allowed input and duplicate-key handling. CTEs do not change target
constraints or atomicity scope.

### VIEW Definitions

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

A VIEW stores the SELECT definition, including the CTE, and interprets
it again when queried. The same syntax applies to `CREATE OR REPLACE VIEW`.

VIEW definitions cannot use bind parameters (`?`). Put conditions that
vary per execution in the SELECT querying the VIEW.

### EXPLAIN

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

### Prepared statement

Bind parameters (`?`) are allowed in CTE bodies and the main SELECT.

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

## Names and Scope

When a CTE is an input to a chain of inner joins, use its output columns in the join predicates.
Table aliases inside the CTE are local to its query.
[Reference earlier tables in a chain of inner joins](../select-syntax/#multi-inner-join)

### Declaration Order

Later CTEs can reference earlier CTEs. In nonrecursive CTEs, forward references,
self-references, and mutual references are unsupported.

### Names Shared with Real Tables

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

### Nested Scope

Inner SELECTs can reference outer CTEs. An inner CTE is not visible
outside its SELECT. If its name matches an outer CTE, the inner one takes precedence.

## Execution and Performance

Machbase plans nonrecursive CTE references by expanding them into existing inline-view
forms. It does not guarantee materialization into temporary tables or
single evaluation.

Multiple references to one nonrecursive CTE may be planned and executed independently.
Recursive CTEs share the accumulated result of the same producer; each consumer reads it independently.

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

Use these performance guidelines:

- Avoid repeated references to CTEs that read large tables.
- Apply selective time, tag-name, and key predicates as early as possible in CTE bodies.
- Do not predict performance assuming filter pushdown or automatic result reuse.
- For repeated references, consider separate queries or persisted objects.
- Inspect the actual plan for each reference with `EXPLAIN`.

Because `MATERIALIZED` and `NOT MATERIALIZED` are unsupported, users cannot
force a CTE evaluation strategy.

### CTE Expansion Limit

CTE expansion can generate at most 1,024 SELECT units per SQL statement.
This is the total after expanding repeated and chained references, not
the number of declared CTE names.

Exceeding the limit raises this error:

```text
CTE expansion limit exceeded
```

Reduce repeated-reference chains or separate intermediate results into
another table or VIEW.

## Limitations

The following limitations describe nonrecursive CTEs:
- Self-reference without RECURSIVE, or mutual recursion between CTEs
- Forward references
- `MATERIALIZED`, `NOT MATERIALIZED`
- Recursive syntax `SEARCH DEPTH FIRST`, `SEARCH BREADTH FIRST`, `CYCLE`
- Leading `WITH ... INSERT`, `WITH ... UPDATE`, `WITH ... DELETE`, `WITH ... MERGE`
- INSERT, UPDATE, DELETE, MERGE, or DDL inside a CTE
- `UNION`, `INTERSECT`, `EXCEPT`
- `UNION ALL` between literal SELECTs without FROM
- `FREQUENCY` inside a CTE
- CTEs in custom `CREATE ROLLUP ... AS (...)` queries

CTEs do not expand table-type DML support. Queries and inserts on LOG, TAG,
LOOKUP, VOLATILE, and TRANSACTION follow their existing rules.

## Diagnose Errors

| Condition | Check |
|---|---|
| Duplicate CTE name | Declare each name once per WITH clause. |
| Column-count mismatch | Match explicit columns to SELECT result columns. |
| Duplicate column name | Remove duplicates from the explicit list. |
| Forward reference | Declare the referenced CTE first. |
| Self-reference | Check WITH RECURSIVE and the supported recursive structure. |
| Table not found | Check whether a qualified name resolves to a real TABLE/VIEW instead of a CTE. |
| Expansion limit exceeded | Reduce reference chains or separate intermediate objects. |
| VIEW bind error | Remove `?` from VIEW/CTE definitions and apply predicates when querying. |
| Syntax error | Check the recursive support scope, materialization, and leading WITH/DML forms. |

## Migrate from Other DBMSs

| Source feature | Machbase approach |
|---|---|
| PostgreSQL/MySQL WITH RECURSIVE | Adapt the query to the recursive CTE scope below. |
| PostgreSQL/SQLite `MATERIALIZED` | Remove the keyword; do not assume single evaluation. |
| PostgreSQL/SQLite `NOT MATERIALIZED` | Remove the keyword and inspect EXPLAIN. |
| Oracle recursive subquery factoring | Use WITH RECURSIVE with an anchor and one direct self-reference in the recursive term. Replace SEARCH/CYCLE with depth and path conditions. |
| SQL Server `WITH ... UPDATE/DELETE/MERGE` | Separate CTE and DML; follow table-specific rules. |
| Recursive `SEARCH` or `CYCLE` | Handle paths and cycle detection in applications or stored columns. |

## Related Documentation

- [SELECT Syntax](../select-syntax/)
- [DML Syntax](../dml-syntax/)
- [VIEW Syntax](../view-syntax/)
- [Set Operators](../set-operator-syntax/)
- [PIVOT Syntax](../pivot-syntax/)
- [Window Functions and OVER](../window-function-over-syntax/)
- [Query Analysis and EXPLAIN](/dbms/performance-tuning/performance-query-tuning/)

<a id="recursive-cte"></a>

## Recursive CTE

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables.
A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables.

- The **anchor** selects the starting rows. It can also select constants without a table.
- The **recursive term** references itself directly once in FROM. Limit depth or exclude visited nodes if cycles are possible.
- **Queries that read the result** follow ordinary SELECT rules. Subsequent CTEs and subqueries in the final SELECT
  can read TAG DATA and METADATA. The usual permissions and input rules apply to views, READ, system tables and time joins.

The input restriction also covers indirect references through ordinary CTEs, views and subqueries.
For [ERR-02392](../../../error-codes/#recursive-input), find the keys first and join readings after traversal.

[Building sensor tutorial](../../../../tag-table-usage/patterns-scenarios/#building-sensors)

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

`UNION` removes duplicates based on the whole tuple of the accumulated result. `UNION ALL` keeps
duplicates, so give it a termination condition.

| Item | Current scope |
|---|---|
| Recursive structure | An anchor plus a recursive term with one direct self-reference, UNION or UNION ALL |
| Mixed CTEs | Non-recursive and recursive CTEs can be defined together in the same WITH RECURSIVE |
| Several consumers | Each reads the accumulated result of the same recursive producer independently |
| Integers | Promote to LONG or ULONG to avoid narrowing the range during iteration. Match the type of ID references too |
| DECIMAL | Keep the anchor's precision and scale and CAST recursive values into the same domain |
| String paths | Declare a sufficient VARCHAR width in the anchor and recursive term. For long paths, check the cost and whether truncation occurs |
| Accumulated deduplication under recursive UNION | Integers, reals, DECIMAL, DATETIME, VARCHAR, BINARY, IP |
| Types excluded from recursive UNION | TEXT, CLOB, BLOB, JSON, ARRAY, and VECTOR raise an explicit error |
| UNION ALL payload | No accumulated deduplication. The type range is what ordinary row transport supports; verify large values, NULLs, and types with a real query |

**Not supported:** mutual recursion, an outer correlated reference from the producer, and
aggregates, windows, sorting, LIMIT, subqueries, SEARCH/CYCLE, or Cluster propagation inside the
recursive term. That does not mean the same features are forbidden in the final consumer or in a
non-recursive CTE. For example, GROUP BY and ORDER BY in the final consumer, and NOT EXISTS for
picking a representative path, can be used as in the exercises above.

Do not read this as supporting every recursive extension of PostgreSQL or SQL Server's
MAXRECURSION option. The depth 0 to 4 limit in the demo CLI is an application policy and does not
mean the SQL engine's global maximum iteration count is 4. The parser's CTE expansion limit and
the recursive iterations and depth at run time are different concepts as well.

[Recursive SQL exercises](/dbms/ai-search-graphrag/recursive-sql/)

### Result reuse and read consistency

Each execution builds the recursive result on first use. References read it independently.
Re-executing a prepared statement builds a fresh result. Separate preparation queries, such as
dynamic PIVOT column discovery, do not share it.

In autocommit mode the first TRANSACTION scan sets the read point for the statement.
An explicit transaction retains its read point and sees its own changes. TAG follows its own
visibility rules. Repeating the query may show new readings with the same hierarchy.
A single statement does not guarantee an atomic snapshot across stores.

### Joining multiple tables

- For `ERR-02132`, check ON for a scalar subquery or `IN (SELECT ...)`. Move INNER JOIN filters to WHERE.
  For a LEFT JOIN, filter the right input in a nonrecursive CTE first.
- For `ERR-02101`, check whether TAG is the only link between two inputs. If all three keys identify
  the same sensor, join the hierarchy to the sensor list before adding TAG in an INNER JOIN.
- Use `UNION ALL` to combine final SELECT queries and apply `SELECT DISTINCT` to the combined result
  if needed. Recursive definitions also allow `UNION`.
