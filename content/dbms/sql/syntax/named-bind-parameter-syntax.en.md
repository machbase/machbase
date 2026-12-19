---
type: dbms
title: Bind values by name with :name
weight: 30
toc: true
description: Handle repeated parameter names in SDKs and machsql, including the rules for passing NULL.
aliases:
  - /dbms/reference/sql/syntax/named-bind-parameter-syntax/
  - /dbms-9.0/reference/sql/syntax/named-bind-parameter-syntax/
---

{{< dbms_since "v8.7.0" >}}

For a query where only the sensor ID changes, put `:id` in the value position and bind it at execution time. Binding supplies the actual values after the SQL is prepared. The following statement is for prepared execution. Copying it into a direct query without supplying `:id` leaves a required value missing.

```sql
SELECT ID, NAME
FROM SENSOR_DATA
WHERE ID = :id;
```

## Name syntax {#name-syntax}

Put the name immediately after the colon, without spaces or single quotes.

```text
:[A-Za-z_$][A-Za-z0-9_$]*
```

| Category | Example |
|---|---|
| Valid names | `:id`, `:sensor_id`, `:value2`, `:_from_time`, `:select` |
| Invalid names | `:1id`, `:`, `::id` |

For SQL shared across SDKs, prefer names matching `[A-Za-z][A-Za-z0-9_]*`.

Parameter names are case-sensitive, so `:VALUE`, `:value`, and `:VaLuE` are distinct. For compatibility with the existing .NET provider, `MachParameterCollection` looks up names without regard to case.

## Allowed positions {#allowed-positions}

Use named markers where a value or expression is allowed.

```sql
SELECT ID, NAME, VALUE
FROM SENSOR_DATA
WHERE CREATED_AT >= :from_time
  AND CREATED_AT < :to_time
  AND VALUE >= :minimum_value
ORDER BY CREATED_AT
LIMIT :row_count OFFSET :start_row;
```

Binding cannot replace table names, column names, or sort directions. For example, supplying `'VALUE'` to `:column_name` passes a string. To read the `VALUE` column from each row, include that column name in the SQL itself.

```sql
SELECT * FROM :table_name;               -- Unsupported
SELECT :column_name FROM SENSOR_DATA;     -- Does not replace a column identifier
SELECT * FROM SENSOR_DATA ORDER BY ID :direction; -- Unsupported
```

For dynamic identifiers, validate against an application allowlist before constructing SQL.

Colons inside strings and SQL comments are not recognized as parameters.

```sql
SELECT ':not_a_parameter'
FROM SENSOR_DATA
WHERE ID = :id /* :ignored */;
```

## Parameter occurrence order {#parameter-occurrence-order}

Parameters are counted by occurrences in SQL, not unique names. In the following SQL, `target` appears
twice, so there are two parameters.

```sql
SELECT ID, NAME
FROM SENSOR_DATA
WHERE ID = :target
   OR PARENT_ID = :target;
```

- `SQLNumParams()` returns `2`.
- A positional binding API requires a value for each of the first and second positions.
- Name-based APIs apply one `target` value to both matching positions.
- Parameter metadata contains a separate entry for each position.

For example, if the target is 900, pass one `target` value to a named API. With [machsql variables](/dbms/reference/command-line-tools/machsql/), set both `$1 := 900;` and `$2 := 900;`.

A statement supports at most 256 parameter occurrences.

## Relationship to positional markers {#relationship-to-positional-markers}

Low-level ordinal APIs can bind `?` and `:name` in order of appearance in SQL. APIs that take names, objects, or mappings reject statements that mix anonymous `?` and named markers. Use one marker style per SQL statement.

| Method | SQL marker | Binding |
|---|---|---|
| Bind by position | `?` | Start at 1 in order of appearance in the SQL |
| SQL with named parameters and a positional API | `:name` | Start at 1 in order of appearance in the SQL |
| Named binding API | `:name` | Parameter name |

## DML examples {#dml-examples}

Named Bind Parameters use the existing prepared-statement type rules.

```sql
INSERT INTO SENSOR_DATA
    (ID, PARENT_ID, NAME, VALUE, CREATED_AT)
VALUES
    (:id, :parent_id, :name, :value, :created_at);
```

Named Bind Parameters do not change table-specific DML policies or Edition restrictions. For
supported DML and predicates, see [DML Syntax](/dbms/sql/syntax/dml-syntax/) and
[Support Scope and Constraints](/dbms/reference/support-scope-constraints/).

Standard and Cluster Editions use the same `:name` syntax and ordinal rules. Executable SQL and table
types remain subject to each Edition's existing support scope.

<a id="named-bind-tag-data-update"></a>

### TAG data UPDATE {#tag-data-update}

Since Machbase 8.7.0, Standard Edition TAG data UPDATE supports named markers for NAME and BASETIME
predicate values in `WHERE`.

```sql
UPDATE sensor_tag
   SET value = :value,
       status = :status,
       note = :note
 WHERE name = :name
   AND time = :time;
```

Reexecuting the same prepared statement can bind new SET, NAME, and TIME values. No matching row
succeeds with `0` affected rows. Tag selection and BASETIME predicates remain required regardless of
binding, and SET column restrictions still apply.

For supported conditions, names, and type information, see [TAG data UPDATE](/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind).

## Use in CTEs {#use-in-ctes}

Standard Edition permits named parameters in CTE bodies and the main `SELECT`.

```sql
WITH FILTERED AS (
    SELECT ID, NAME, VALUE
    FROM SENSOR_DATA
    WHERE ID > :minimum_id
      AND NAME = :label
)
SELECT ID, NAME, VALUE
FROM FILTERED
WHERE ID = :target_id
ORDER BY ID;
```

When binding the SQL above by position, pass `minimum_id` at position 1, `label` at 2, and `target_id` at 3. For CTE support and Standard Edition constraints, see [WITH / CTE syntax](/dbms/sql/syntax/cte-syntax/).

## NULL and data types {#null-and-data-types}

Pass NULL using the SDK's standard NULL value or indicator.

| SDK | NULL value |
|---|---|
| Machbase SQLCLI | `SQL_NULL_DATA` indicator |
| ODBC | `SQL_NULL_DATA` indicator |
| JDBC | `null` |
| Node.js/TypeScript | `null` |
| Python | `None` |
| .NET | `DBNull.Value` |

Binding NULL to `column = :value` does not make it equivalent to `column IS NULL`. Use `IS NULL` according
to SQL NULL comparison rules.

Existing prepared-statement types such as `INTEGER`, `VARCHAR`, `DOUBLE`, `DECIMAL`, `NUMERIC`, and `DATETIME`
are supported. Use an SDK decimal type or string representation to preserve DECIMAL/NUMERIC
precision.

## Binding by SDK {#binding-by-sdk}

| SDK or tool | Name-based usage |
|---|---|
| Machbase SQLCLI | `SQLBindParameterByName()`, `SQLBindParameterByNameW()` |
| ODBC | Bind `:name` SQL by ordinal with `SQLBindParameter()` |
| JDBC | `MachPreparedStatement.setObject(String name, Object value)` |
| Node.js/TypeScript | Pass an array for positional parameters or an object for named parameters. |
| Python DB-API | Pass a mapping. The 2.4 prepared cursor reuses `:name` and `%(name)s` across calls. |
| .NET | `MachCommand.Parameters.AddWithValue(":name", value)` |
| Go native | `api.Named("name", value)` |
| Go `database/sql` | `sql.Named("name", value)` |
| machsql | Use `:name` in SQL and specify values in order as `$1`, `$2`, and so on. |

For API details and error handling, see
[Development Integration](/dbms/connect/) and
[machsql Commands and Options](/dbms/reference/command-line-tools/machsql/).

## Compatibility and errors {#compatibility-and-errors}

The name-based SDK APIs introduced in Machbase 8.7.0 require support on both the client and server. Use `?` with ordinal APIs for compatibility with earlier versions.

| Situation | Typical error |
|---|---|
| Required name missing | missing parameter |
| Name absent from SQL supplied | unknown or extra parameter |
| Named and positional styles mixed | sequence or mixed error |
| Value type incompatible with SQL type | type or conversion error |
| Name-based API used against an older server | unsupported |

In production, prioritize SQLSTATE, error codes, and exception types over message text. For version
combinations and SDK error codes, see
[Client/Server Protocol Compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/).

## Resolve ambiguous inputs {#resolve-ambiguous-inputs}

{{< dbms_since "v9.0.0" >}}

An ambiguous input is reported as UNKNOWN at prepare time. If it remains ambiguous at execution,
error 2851 can occur. Bind a typed NULL or specify the target with CAST.

[Type inference](/dbms/connect/concepts-common/#bind90)
