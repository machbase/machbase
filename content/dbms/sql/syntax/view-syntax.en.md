---
type: dbms
title: Save a query as a VIEW
weight: 140
toc: true
description: Reuse a SELECT across statements. Check the roles of the view owner and the connected user and how to handle changes to source columns.
aliases:
  - /dbms/reference/sql/syntax/view-syntax/
  - /dbms-9.0/reference/sql/syntax/view-syntax/
---

{{< dbms_since "v8.5.0" >}}

If several screens select the same columns or interpret binary sensor data in the same way, give the `SELECT` a name and save it as a view. A view stores the query definition. Each query applies that definition to the source, so changing source data can change the results.

| Requirement | Choice |
|---|---|
| Name an aggregate result within one statement | [WITH / CTE](/dbms/sql/syntax/cte-syntax/) |
| Share a query definition across queries and users | [CREATE VIEW](#create-view) |
| Precompute and store aggregates on a time-based TAG table | [ROLLUP](/dbms/sql/syntax/rollup-syntax/) |

## CREATE VIEW {#create-view}

{{< sql_syntax name="view" >}}

```text
CREATE VIEW view_name AS
SELECT ...
FROM ...;
```

```text
CREATE VIEW view_name (col1, col2, ...) AS
SELECT ...
FROM ...;
```

```text
CREATE OR REPLACE VIEW view_name AS
SELECT ...
FROM ...;
```

Standard Edition allows a nonrecursive CTE before the `SELECT` in a VIEW definition.

```text
CREATE VIEW view_name AS
WITH cte_name AS (
    SELECT ...
    FROM ...
)
SELECT ...
FROM cte_name;
```

- `CREATE OR REPLACE VIEW` replaces an existing VIEW definition. If the target
  is another object type, it raises an error.
- An explicit column list defines the official VIEW column names. Otherwise,
  aliases or source column names apply.
- `view_name` can be schema-qualified as `db.user.view_name`.

### Basic example {#basic-example}

Use a practice database where the object names are available. Immediately after creating `customer`, the table has no rows, so the last query returns zero rows. Once you add a customer with `id=100`, the same view returns the customer's name and city.

```sql
CREATE LOOKUP TABLE customer (
    id INTEGER PRIMARY KEY,
    name VARCHAR(20),
    city VARCHAR(20),
    amount INTEGER
);

CREATE VIEW v_customer AS
SELECT id, name, city, amount
FROM customer;

SELECT name, city
FROM v_customer
WHERE id = 100;
```

### Explicit column names {#explicit-column-names}

The source columns are `id` and `name`. Use `cust_id` and `cust_name` in queries against the view.

```sql
CREATE VIEW v_customer_short (cust_id, cust_name) AS
SELECT id, name
FROM customer;
```

### Replace a VIEW definition {#replace-a-view-definition}

Create `v_customer_amount` if absent, or replace its entire definition if it exists. Check the [saved definition](#inspect-metadata) and any queries using this view first. In this example, `amount` is ten times the original value. The amount in the source customer table stays unchanged.

```sql
CREATE OR REPLACE VIEW v_customer_amount AS
SELECT id, amount * 10 AS amount
FROM customer
WHERE id <= 10;
```

### A view containing a CTE {#a-view-containing-a-cte}

{{< dbms_since "v8.7.0" >}}

```sql
CREATE VIEW v_customer_city_summary AS
WITH city_summary AS (
    SELECT city, COUNT(*) AS customer_count, SUM(amount) AS total_amount
    FROM customer
    GROUP BY city
)
SELECT city, customer_count, total_amount
FROM city_summary;
```

VIEW definitions cannot contain bind parameters (`?`). Put conditions that
vary per execution in the `SELECT` querying the VIEW.

<a id="view-user-context"></a>

## VIEW user context {#view-user-context-2}

{{< dbms_since "v8.7.0" >}}

Starting with Machbase 8.7.0, `CURRENT_*` and `SESSION_*` functions inside a view distinguish the owner from the connected user. In this example, `VIEW_OWNER` creates the view and `VIEW_CALLER` queries it with granted privileges.

> This exercise creates users and switches connections. It is independent of the customer view example above.
> Keep sample passwords out of production. Check for name conflicts in a separate practice database.
> For each `CONNECT`, supply the corresponding test account credentials. If creating an account or switching connections fails,
> stop and check the current user and object owner.

```sql
CONNECT sys/manager;
CREATE USER view_owner IDENTIFIED BY 'VIEW_OWNER';
CREATE USER view_caller IDENTIFIED BY 'VIEW_CALLER';

CONNECT view_owner/VIEW_OWNER;
CREATE LOOKUP TABLE user_context_source (id INTEGER PRIMARY KEY);
INSERT INTO user_context_source VALUES (1);

CREATE VIEW v_user_context AS
SELECT CURRENT_USER() AS current_name,
       SESSION_USER() AS session_name,
       CURRENT_USER_ID() AS current_id,
       SESSION_USER_ID() AS session_id
  FROM user_context_source;

CONNECT sys/manager;
GRANT SELECT ON view_owner.v_user_context TO view_caller;

CONNECT view_caller/VIEW_CALLER;
SELECT current_name,
       session_name,
       CASE WHEN current_id <> session_id THEN 'DIFF' ELSE 'SAME' END AS id_context
  FROM view_owner.v_user_context;
```

```text
CURRENT_NAME  SESSION_NAME  ID_CONTEXT
VIEW_OWNER    VIEW_CALLER   DIFF
```

Inside a view, `CURRENT_*` returns the owner and `SESSION_*` returns the connected user. In ordinary SQL both families return the same user. See [User context functions](/dbms/sql/functions/functions-full/#current-session-user).

The cleanup below applies only to the two accounts and two objects you just created. Drop the view before dropping the source table. Stop if the target or owner differs.

```sql
CONNECT view_owner/VIEW_OWNER;
DROP VIEW v_user_context;
DROP TABLE user_context_source;

CONNECT sys/manager;
DROP USER view_caller;
DROP USER view_owner;
```

## DROP VIEW {#drop-view}

Run only one of the following statements. The source table remains intact.

```text
DROP VIEW view_name;
DROP VIEW IF EXISTS view_name;
```

- `DROP VIEW IF EXISTS` succeeds without error when the target does not exist.
- Deletion is blocked if another VIEW references the target.
- `DROP TABLE view_name` cannot delete a VIEW.

## Inspect metadata {#inspect-metadata}

In machsql, replace `view_name` with the actual view name. When querying `M$SYS_VIEWS`, check that `USER_NAME` and `DB_NAME` identify the expected owner and database even when the view name matches.

```sql
SHOW VIEWS;
DESC view_name;

SELECT USER_NAME, DB_NAME, VIEW_NAME, VIEW_SQL
FROM M$SYS_VIEWS
WHERE VIEW_NAME = 'V_CUSTOMER';
```

- VIEWs have `TYPE = 7` in `M$SYS_TABLES`.

## Supported VIEW forms {#supported-view-forms}

| Form | Supported |
|------|-----------|
| Source columns and predicates | O |
| Expressions, functions, constants, and CASE | O |
| JOIN | O |
| Includes a subquery | O |
| A view that references another view | O |
| GROUP BY, HAVING | O |
| DISTINCT | O |
| UNION ALL | O |

## TAG / BINARY column example {#tag-binary-column-example}

Expose bits, integers, and floating-point values from a single `BINARY` frame sent by field equipment as separate view columns. This example reads from the same starting position in several ways. Adapt the position, length, and scale to your equipment's frame specification. In a new table, the query returns results only if frames for `main` were recorded during the requested period.

```sql
CREATE TAG TABLE dam (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    frame BINARY(16)
);

CREATE VIEW damdata AS
SELECT name,
       time,
       extract_bit(frame, 0)                         AS bit0,
       extract_ulong(frame, 0, 16)                   AS u16,
       extract_float(frame, 0)                       AS f32,
       extract_scaled_double(frame, 0, 12, 0, 0.5, 0.5) AS sd12
FROM dam;

SELECT name, time, bit0, u16, f32, sd12
FROM damdata
WHERE name = 'main'
  AND time >= TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
  AND time <  TO_DATE('2024-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS')
ORDER BY time;
```

## Limitations {#limitations}

- VIEW definition SQL (the `SELECT` body) supports up to 256KB.
- A VIEW stores no separate copy of the data. Performance depends on the underlying query and the optimizer’s decisions.
- `DISTINCT` and predicates on computed columns may require full scans. Check `EXPLAIN`.
- Recursive VIEWs that reference themselves are unsupported.

## Related documentation {#related-documentation}

- [SELECT Syntax](/dbms/sql/syntax/select-syntax/) — Use VIEWs in FROM
- [WITH / CTE Syntax](/dbms/sql/syntax/cte-syntax/) — Define VIEWs containing CTEs

## Source column changes {#source-column-changes}

{{< dbms_since "v9.0.0" >}}

[ERR-02861](/dbms/reference/error-codes/) occurs when view columns no longer match their source columns.

1. Retrieve the affected query definition from `M$SYS_VIEWS.VIEW_SQL`.
2. Check the source column names, types, and order. Correct and test the view's `SELECT` by itself first.
3. If the query succeeds, replace the definition with `CREATE OR REPLACE VIEW`.
4. Query the view again from the original account. Confirm that the column names and types used by the application are still available.

## Check names before recreating nested views {#nested-names}

A simple column reference or `SELECT *` in a nested view inherits the names exposed by the immediately underlying view.

```sql
CREATE LOG TABLE CHANNEL_SRC (ID INTEGER, VAL DOUBLE);
CREATE VIEW V_PUBLIC (P, Q) AS SELECT ID, VAL FROM CHANNEL_SRC;
CREATE VIEW V_CHANNEL AS SELECT * FROM V_PUBLIC;
DESC V_CHANNEL;
```

`V_CHANNEL` exposes `P` and `Q`. An upgrade or backup restore retains names such as `ID` and `VAL` stored by older builds.
Run `DESC` before recreating views. Check dependencies from the base view upward. Explicit names map by position, so replacing a source column without changing the count can silently change the values.
