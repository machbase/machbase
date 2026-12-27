---
type: dbms
title: Combine SELECT clauses
weight: 10
toc: true
description: Combine sources, filters, time ranges, aggregates, sorting, and pagination. Check where window functions and subqueries fit.
aliases:
  - /dbms/reference/sql/syntax/select-syntax/
  - /dbms-9.0/reference/sql/syntax/select-syntax/
---

{{< dbms_since >}}

First decide which source and rows to read, then whether to display those rows or aggregate them. Even with the same readings, the position of a filter changes the average, the previous value, or the number of rows displayed.

| Result you need | Clause to start with | Next step |
|---|---|---|
| Readings in a specified range | [WHERE](#where-clause) | [DURATION](#duration) for LOG arrival time |
| Devices with an average above 50 | [GROUP BY and HAVING](#group-by--having) | Filter by average before sorting |
| Latest reading per sensor | [LATEST ON](/dbms/sql/syntax/latest-on-syntax/) | Resolve ties at the same timestamp |
| Change from the previous value | [LAG and OVER](/dbms/sql/syntax/window-function-over-syntax/) | Use an outer SELECT to filter on the calculated value |
| Device name and reading in the same row | [JOIN](#join) | Decide whether to keep devices without readings |
| Next page in the same order | [ORDER BY](#order-by) | [OFFSET and FETCH](#page90) |

Start with a [constant SELECT](#select-without-from), which needs no sample data, or [sort five sample rows](#order90).

## Complete SELECT syntax {#complete-select-syntax}

{{< sql_syntax name="select" >}}

```text
query_stmt ::=
    [ with_clause ]
    select_stmt

select_stmt ::=
    'SELECT' [ hint_clause ] [ 'DISTINCT' | 'ALL' ] target_list
    [ 'FROM' table_reference_list ]
    [ 'WHERE' condition_expr ]
    [ 'DURATION' duration_expr ]
    [ 'LATEST ON' timestamp_column 'PARTITION BY' key_list [ tie_clause ] ]
    [ sample_clause ]
    [ 'GROUP BY' expr_list ]
    [ 'HAVING' condition_expr ]
    [ subsample_clause ]
    [ 'WITH PROVENANCE' [ 'AS' alias ] ]
    [ 'ORDER BY' sort_key [ ',' sort_key ]* ]
    [ 'SERIES BY' condition_expr ]
    [ page_clause ]

sort_key ::= expr [ 'ASC' | 'DESC' ] [ 'NULLS FIRST' | 'NULLS LAST' ]
page_clause ::= 'LIMIT' [ offset ',' ] row_count
              | 'LIMIT' ( row_count | 'ALL' ) [ 'OFFSET' offset ]
              | 'OFFSET' offset [ 'ROW' | 'ROWS' ] [ fetch_clause ]
              | fetch_clause [ 'OFFSET' offset [ 'ROW' | 'ROWS' ] ]
fetch_clause ::= 'FETCH' ( 'FIRST' | 'NEXT' ) [ row_count ] ( 'ROW' | 'ROWS' ) 'ONLY'

-- Set operator
select_stmt 'UNION ALL' select_stmt
```

The order above is the order in which you write the SQL. Valid clause combinations depend on the table and aggregate types. In the default configuration, write `DURATION` after `WHERE` and before grouping or sorting. For existing scripts that use compatibility mode, check the [position of DURATION](#duration).

`with_clause` declares nonrecursive and recursive CTEs in Standard Edition. See
[WITH / CTE Syntax](/dbms/sql/syntax/cte-syntax/) for complete syntax and restrictions.

In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables.
A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables.

### Time-Series query clauses {#time-series-query-clauses}

In Standard Edition, write SAMPLE BY after LATEST and before GROUP BY.
Write SUBSAMPLE after HAVING, and WITH PROVENANCE before the final ORDER BY.
Declare the time-series JOIN and the input's TIMESTAMP and WITH SOURCE inside FROM.
Check each clause's full BNF and argument constraints in the references below.

| Syntax | Syntax reference |
|---|---|
| The time axis, time-series JOIN, and TIE | [TIMESTAMP and time-series JOIN](/dbms/sql/syntax/time-series-join-syntax/) |
| The latest row per group | [LATEST ON](/dbms/sql/syntax/latest-on-syntax/) |
| Buckets, filling, time zones, and expected keys | [SAMPLE BY / FILL](/dbms/sql/syntax/sample-fill-syntax/) |
| Selecting source rows | [SUBSAMPLE](/dbms/sql/syntax/subsample-syntax/) |
| The aggregate window frame | [OVER / ROWS](/dbms/sql/syntax/window-function-over-syntax/#rows-bnf) |
| Source declaration and the evidence JSON | [WITH SOURCE / WITH PROVENANCE](/dbms/sql/syntax/source-provenance-syntax/) |

### Target list (target_list) {#target-list-target-list}

`SELECT *` retrieves every column. `SELECT name, value` retrieves the named columns in that order. For all columns from just one table in a join, append `.*` to its alias. With `SELECT DISTINCT name, value`, two rows with the same name and different values remain distinct.

In Machbase 9.0 Standard Edition, a regular SELECT list can use window results directly in
expressions such as `value - LAG(value, 1) OVER (ORDER BY time)`. WHERE in that query filters the
input first. To filter or aggregate the computed result, assign an alias and reference it in an
outer SELECT.

[Use window functions in SELECT expressions](/dbms/sql/syntax/window-function-over-syntax/#window-expressions) ·
[Where window functions can appear](/dbms/sql/syntax/window-function-over-syntax/#window-expression-scope)

```text
target_list ::=
    '*'
  | target_expr ( ',' target_expr )*

target_expr ::=
    table_alias '.' '*'
  | column_name [ [ 'AS' ] alias ]
  | expr [ [ 'AS' ] alias ]
  | '(' subquery ')' [ [ 'AS' ] alias ]
```

### FROM clause {#from-clause}

```text
table_reference_list ::=
    table_reference ( ',' table_reference )*

table_reference ::=
    table_name [ alias ]
  | '(' subquery ')' [ alias ]
  | table_name [ alias ] join_clause
  | view_name [ alias ]

join_clause ::=
    [ 'INNER' | 'LEFT' [ 'OUTER' ] | 'RIGHT' [ 'OUTER' ] ] 'JOIN' table_reference 'ON' condition_expr
  | 'CROSS JOIN' table_reference
  | time_series_join_clause
```

Along with ordinary tables and views, `FROM` accepts [READ for files](/dbms/sql/syntax/read-syntax/) and [search functions](/dbms/sql/syntax/search-syntax/). For time-based operations, you can declare `TIMESTAMP` and `WITH SOURCE` after the alias. For the full time_series_join_clause grammar, see [Time-series joins](/dbms/sql/syntax/time-series-join-syntax/).

---

## SELECT without FROM {#select-without-from}

Return constants, arithmetic expressions, and simple function results as one row without querying a table.

```sql
SELECT 1;
SELECT 'alive';
SELECT 1 + 2;
SELECT ABS(-7);
SELECT SYSDATE;
```

---

### Check row counts with predicates {#check-row-counts-with-predicates}

Predicates, date arithmetic, sorting and paging work on Standard and Cluster. The EXISTS example below targets Standard.

{{< dbms_since "v9.0.0" >}}

Without FROM, start with one row. FALSE and NULL discard it. LIMIT 0 and OFFSET 1 also return no
rows.

```sql
SELECT 1 AS n;
SELECT 1 AS n WHERE TRUE;
SELECT 1 AS n WHERE FALSE;
SELECT 1 AS n WHERE NULL;
SELECT 1 AS n LIMIT 0;
SELECT 1 AS n OFFSET 1;
SELECT 1 AS n WHERE TRUE OFFSET 0 ROWS FETCH NEXT ROW ONLY;
```

Even with empty input, an aggregate without grouping produces one row. In the first query, COUNT is 0 and SUM is NULL. To exclude that result row, use HAVING or LIMIT.

```sql
SELECT COUNT(*) AS n, SUM(1) AS s WHERE FALSE;
SELECT COUNT(*) AS n WHERE FALSE LIMIT 0;
SELECT COUNT(*) AS n HAVING COUNT(*) = 1;
SELECT 1 AS n HAVING FALSE;
```

A scalar subquery returning no rows has the value NULL. The second query returns false and true, and the last two queries each return 2.

```sql
SELECT (SELECT 2 WHERE TRUE) AS v,
       (SELECT 3 WHERE FALSE) AS n;
SELECT EXISTS(SELECT 1 WHERE FALSE) AS a,
       NOT EXISTS(SELECT 1 OFFSET 1) AS b;
SELECT 1 AS i WHERE FALSE UNION ALL SELECT 2 AS i;
SELECT 1 AS i UNION ALL SELECT 2 AS i OFFSET 1 ROWS;
```

## WHERE clause {#where-clause}

Window functions operate on rows that pass `WHERE` in the same SELECT. To retain earlier readings in
a running sum or total count, calculate in an inline view and filter the output in the outer SELECT.
[Which rows to aggregate and which to display](/dbms/query/rows/#filter-scope)

```text
condition_expr ::=
    expr comparison_op expr
  | expr [ 'NOT' ] 'BETWEEN' expr 'AND' expr
  | column_name [ 'NOT' ] 'IN' '(' ( value_list | subquery ) ')'
  | [ 'NOT' ] 'EXISTS' '(' subquery ')'
  | expr [ 'NOT' ] 'LIKE' pattern_literal
  | column_name 'RANGE' duration_spec
  | column_name [ 'NOT' ] 'SEARCH' string_literal
  | column_name 'ESEARCH' pattern_literal
  | column_name [ 'NOT' ] 'REGEXP' pattern_literal
  | expr 'IS' [ 'NOT' ] 'NULL'
  | condition_expr ( 'AND' | 'OR' ) condition_expr
  | 'NOT' condition_expr
  | '(' condition_expr ')'
  | '(' subquery ')'
```

### Main WHERE operators {#main-where-operators}

| Operator | Description |
|--------|------|
| `=`, `<>`, `<`, `<=`, `>`, `>=` | Comparison |
| `BETWEEN value1 AND value2` | Range including both endpoints |
| `EXISTS (subquery)` | True when the subquery returns at least one row |
| `LIKE '%part%'` | Check for a substring in the original text |
| `IN (value_list)` | Value-list condition |
| `IN (subquery)` | Subquery IN |
| `RANGE n unit` | Time range relative to now |
| `SEARCH 'keyword'` | Keyword-index text search |
| `ESEARCH 'pattern%'` | Extended text search (% wildcard) |
| `REGEXP 'pattern'` | Regular expression search (no index) |
| `IS NULL` / `IS NOT NULL` | NULL condition |

In `sensor_log`, `value` is numeric and `status` is a string. The following `SEARCH` and `ESEARCH` queries on `log_table.message` require a [KEYWORD index](/dbms/sql/syntax/search-esearch-regexp-syntax/).

```sql
-- BETWEEN
SELECT * FROM sensor_log WHERE value BETWEEN 10.0 AND 20.0;

-- IN
SELECT * FROM sensor_log WHERE status IN ('OK', 'WARN');

-- RANGE over the last hour relative to the current time
SELECT * FROM sensor_log WHERE _arrival_time RANGE 1 HOUR;

-- SEARCH (Uses the keyword index)
SELECT * FROM log_table WHERE message SEARCH 'error';

-- ESEARCH (Wildcard pattern)
SELECT * FROM log_table WHERE message ESEARCH 'timeout%';

-- REGEXP (Regular expression)
SELECT * FROM log_table WHERE message REGEXP 'error[0-9]+';
```

### NULL and empty sets in IN and NOT IN {#in-null}

`WHERE` keeps only TRUE rows. If no value matches and the list contains NULL, the result is unknown.

| Left value | Right input | IN | NOT IN |
|---|---|---|---|
| 1 | (1, NULL) | TRUE | FALSE |
| 2 | (1, NULL) | UNKNOWN | UNKNOWN |
| NULL | Empty subquery | FALSE | TRUE |

To ignore missing exclusions, use `ID NOT IN (SELECT ID FROM EXCLUDED WHERE ID IS NOT NULL)`. Decide separately whether to keep NULL IDs on the left with `IS NULL`. See [distributed subquery limits](/dbms/sql/types/boolean/) for Cluster.

---

## GROUP BY / HAVING {#group-by--having}

`WHERE` filters source rows before aggregation. `HAVING` filters groups after aggregation. A sensor that reported 40 and 80 has an average of 60. Both readings enter the following aggregation. Changing the condition to `WHERE value > 50` would leave only 80.

```text
'GROUP BY' expr_list [ 'HAVING' condition_expr ]
```

```sql
SELECT name, AVG(value), MAX(value), COUNT(*)
  FROM sensor_log
 GROUP BY name
HAVING AVG(value) > 50.0;
```

---

## ORDER BY {#order-by}

```text
'ORDER BY' sort_key [ ',' sort_key ]*
```

```sql
SELECT name, value FROM sensor_log ORDER BY value DESC;
SELECT name, value FROM sensor_log ORDER BY name ASC, value DESC;
```

In Machbase 9.0 Standard Edition, `LAG(id, 1) OVER (PARTITION BY topic ORDER BY id)` finds the
preceding ID per TEXT topic. A final `ORDER BY topic, id` sorts the results. Sorting by TEXT inside
the window with `ORDER BY topic` raises `ERR-02353`.
[Partition by a TEXT value](/dbms/sql/syntax/window-function-over-syntax/#text-partition)

---

### NULL placement and multiple keys {#order90}

{{< dbms_since "v9.0.0" >}}

Create this LOOKUP table once for ordering, paging and window examples. Choose an unused name and
run each statement separately.

```sql
CREATE LOOKUP TABLE MB90_Q45S (
    id INTEGER PRIMARY KEY, v INTEGER, s VARCHAR(24)
);
INSERT INTO MB90_Q45S VALUES (1, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (2, 30, 'c');
INSERT INTO MB90_Q45S VALUES (3, 10, 'a');
INSERT INTO MB90_Q45S VALUES (4, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (5, 20, 'b');
```

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS LAST, id;
```

| ORDER BY v | id |
|---|---|
| ASC NULLS FIRST | 1, 4, 3, 5, 2 |
| ASC NULLS LAST | 3, 5, 2, 1, 4 |
| DESC NULLS FIRST | 1, 4, 2, 5, 3 |
| DESC NULLS LAST | 2, 5, 3, 1, 4 |

NULL sorts first by default for ascending order and last for descending order. Specify placement per
key. End with a unique id to break ties consistently.

```sql
SELECT id, v, s FROM MB90_Q45S
ORDER BY v DESC NULLS LAST, s ASC NULLS FIRST, id;
SELECT id FROM MB90_Q45S ORDER BY v, id;
SELECT id FROM MB90_Q45S ORDER BY v DESC, id;
```

## LIMIT {#limit}

{{< sql_syntax name="limit" >}}

{{< sql_syntax name="offset" >}}

```text
'LIMIT' [ offset ',' ] row_count
'LIMIT' row_count [ 'OFFSET' offset ]
```

`LIMIT 20, 10` skips 20 rows and reads up to 10. It is equivalent to `LIMIT 10 OFFSET 20`. Neither of the following examples specifies a sort order. To get the same rows on repeated runs, include a key in `ORDER BY` to break ties.

```sql
-- Retrieve only the first 10 rows
SELECT * FROM sensor_log LIMIT 10;

-- Retrieve 10 rows starting with the 11th
SELECT * FROM sensor_log LIMIT 10, 10;
```

---

### OFFSET, FETCH {#page90}

{{< dbms_since "v9.0.0" >}}

Using the five [sample rows](#order90), skip the first row and take two. The first two queries yield 2 and 3. The parenthesized counts yield 3 and 4.

```sql
SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id FROM MB90_Q45S ORDER BY id FETCH FIRST 2 ROWS ONLY OFFSET 1;
SELECT id FROM MB90_Q45S ORDER BY id OFFSET (2) ROWS FETCH NEXT (2) ROWS ONLY;
```

| OFFSET / FETCH | LIMIT | id |
|---|---|---|
| `FETCH FIRST ROW ONLY` | `LIMIT 1` | 1 |
| `OFFSET 1 ROW FETCH NEXT 2 ROWS ONLY` | `LIMIT 2 OFFSET 1`, `LIMIT 1,2` | 2, 3 |
| `OFFSET 3` | `LIMIT ALL OFFSET 3` | 4, 5 |
| `FETCH FIRST 0 ROWS ONLY` | `LIMIT 0` | ∅ |

Specify a count with an integer from 0 through 9223372036854775807, NULL, or a positional or named bind parameter. One pair of parentheses is allowed. SQL text cannot use negative numbers, fractions, columns or expressions here. OFFSET NULL means 0 and FETCH NULL means no limit. LIMIT bindings follow the existing rules. Use LIMIT ALL for unrestricted results.

```sql
SELECT 1 OFFSET NULL FETCH NEXT NULL ROWS ONLY;
SELECT 1 FETCH FIRST 0 ROWS ONLY;
```

The queries above return one row and zero rows. The syntax excludes combining LIMIT with FETCH, duplicate OFFSET clauses, WITH TIES, and PERCENT. The following pages return IDs (3, 5), (2, 1), and (4).

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 0 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 4 ROWS FETCH NEXT 2 ROWS ONLY;
```

The CTE retains 2, 3 and 4. The outer SELECT reverses that order and skips one row to return 3.

```sql
WITH c AS (
    SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH FIRST 3 ROWS ONLY
)
SELECT id FROM c ORDER BY id DESC OFFSET 1 FETCH NEXT ROW ONLY;
```

Drop the table after the [window](/dbms/sql/syntax/window-function-over-syntax/#peers90) and [SDK](/dbms/connect/concepts-common/#paging90) examples.

```sql
DROP TABLE MB90_Q45S;
```

### Floating-point row counts {#page-binds}

{{< dbms_since "v9.0.0" >}}

Write integer counts in SQL. For FLOAT or DOUBLE **binds** in `LIMIT`, `OFFSET` or `FETCH`, the server rounds to the nearest integer before checking the range. Exact ties round to even.

| Bound value | Effective count |
|---|---|
| −0.5, −0.1, 0.5 | 0 |
| 1.5, 2.5 | 2 |
| 3.5 | 4 |

```sql
SELECT ID FROM MB90_Q45S ORDER BY ID LIMIT ? OFFSET ?;
```

Bind `2.5` and `1.5` in order against the sample above. The query skips two rows and returns IDs 3 and 4.
Negative rounded counts (such as `-0.6` rounded to −1), counts of 2⁶³ or more, NaN and infinity raise `ERR-02852` for LIMIT or FETCH and `ERR-02853` for OFFSET.

## DURATION {#duration}

Specify a query range based on the LOG table's `_arrival_time`. If the measurement timestamp from a device differs from the server arrival time, choose the time relevant to your task. Use `WHERE` to filter a TAG time axis or a user-defined timestamp column.

| Server setting | Position within the statement |
|---|---|
| `PARSER_COMPATIBILITY=0` (default) | After `WHERE` and before `GROUP BY` and `ORDER BY` |
| Legacy compatibility setting (nonzero) | At the end of SELECT, after clauses such as `ORDER BY` and `LIMIT` |

If an older script uses a different position, check the server setting and use the appropriate position for that connection only once.

```text
duration_expr ::=
    'ALL'
  | number time_unit
  | number time_unit 'BEFORE' ( number time_unit | datetime_expr )
  | number time_unit 'AFTER' datetime_expr
  | 'FROM' datetime_expr 'TO' datetime_expr

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

```sql
-- Data from the past hour
SELECT * FROM sensor_log DURATION 1 HOUR;

-- One-hour window ending one day ago
SELECT * FROM sensor_log DURATION 1 HOUR BEFORE 1 DAY;

-- Explicit range
SELECT * FROM sensor_log
DURATION FROM TO_DATE('2024-01-01','YYYY-MM-DD')
         TO TO_DATE('2024-01-31','YYYY-MM-DD');
```

`FROM ... TO ...` includes both endpoints. The last query ends at **midnight at the start of January 31**, so it excludes daytime readings on that date. To reproduce a fixed interval, check the [start time, end time, and direction](/dbms/sql/relative-time/).

---

## JOIN {#join}

These joins assume that `sensor_log` contains `id`, `name`, and `value`. The `devices` table has `device_id` and `name` of matching types and a `location` column. To create example tables, start with the [three-table join](#multi-inner-join).

### INNER JOIN (comma syntax) {#inner-join-comma-syntax}

```sql
SELECT t1.id, t2.name
  FROM sensor_log t1, devices t2
 WHERE t1.id = t2.device_id AND t1.value > 50;
```

### ANSI JOIN {#ansi-join}

```sql
-- INNER JOIN
SELECT t1.id, t2.name
  FROM sensor_log t1
  INNER JOIN devices t2 ON (t1.id = t2.device_id)
 WHERE t1.value > 50;

-- LEFT OUTER JOIN
SELECT t1.id, t2.location
  FROM sensor_log t1
  LEFT OUTER JOIN devices t2 ON (t1.name = t2.name);

-- RIGHT OUTER JOIN
SELECT t1.value, t2.name
  FROM sensor_log t1
  RIGHT OUTER JOIN devices t2 ON (t1.name = t2.name);
```

`INNER JOIN` keeps only matched rows. `LEFT OUTER JOIN` also keeps logs without a registered device, and `RIGHT OUTER JOIN` also keeps devices without logs. Columns from the unmatched side contain NULL. `FULL OUTER JOIN` is unsupported.

### Reference earlier tables in multiple INNER JOINs {#multi-inner-join}

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, the `ON` clause of an ordinary `INNER JOIN` can reference **one or
more earlier tables and the new right-hand table** together. `JOIN` and `INNER JOIN` are equivalent.

For example, join S to the measurement table H by ID, then join the device table A directly to H by
device key K.

```text
S ─── H.ID = S.ID ─── H ─── H.K = A.K ─── A
```

[Download the lab](/assets/dbms/en/9.0/sql/inner-join/samples.zip) ·
[Expected results](/assets/dbms-9.0/sql/inner-join/expected.json)

#### Prepare the sample data {#prepare-the-sample-data}

Use a lab database where all three table names are unused. Run the statements once in order.
Complete 02–04 before 05 adds two rows to H.

[01-setup.sql](/assets/dbms-9.0/sql/inner-join/01-setup.sql)

```sql
CREATE LOG TABLE P169U_H (ID INTEGER, K INTEGER);
CREATE LOG TABLE P169U_S (ID INTEGER, K INTEGER);
CREATE LOG TABLE P169U_A (ID INTEGER, K INTEGER);
INSERT INTO P169U_H VALUES (1, 9);
INSERT INTO P169U_S VALUES (1, 10);
INSERT INTO P169U_A VALUES (1, 9);
```

| Table | Alias | ID | K |
|---|---|---:|---:|
| P169U_H | H | 1 | 9 |
| P169U_S | S | 1 | 10 |
| P169U_A | A | 1 | 9 |

#### Join two tables to the same table {#join-two-tables-to-the-same-table}

[02-multiple-join.sql](/assets/dbms-9.0/sql/inner-join/02-multiple-join.sql)

```sql
SELECT H.ID
  FROM P169U_H H
  JOIN P169U_S S ON H.ID = S.ID
  JOIN P169U_A A ON H.K = A.K;
```

| ID |
| ---: |
| 1 |

The first `ON` joins the rows in H and S whose IDs are both 1. The next `ON` yields one row because K is 9 in both H and A. Changing the final condition to `S.K = A.K` compares 10 with 9 and returns no rows.

#### Use columns from two earlier tables together {#use-columns-from-two-earlier-tables-together}

Use `AND` to require A’s device key to match H and its measurement ID to match S.

[03-composite.sql](/assets/dbms-9.0/sql/inner-join/03-composite.sql)

```sql
SELECT H.ID, S.K AS S_KEY, A.K AS A_KEY
  FROM P169U_H H
  JOIN P169U_S S ON H.ID = S.ID
  JOIN P169U_A A ON H.K = A.K AND S.ID = A.ID;
```

| ID | S_KEY | A_KEY |
| ---: | ---: | ---: |
| 1 | 10 | 9 |

If several rows match, the result includes every matching combination. Two NULLs do not match with
`=`.

#### Get the same result on earlier versions and Cluster {#inner-join-compat}

On earlier Standard versions and on Cluster, each ordinary INNER JOIN requires its `ON` to reference
the immediately preceding table and the new table. To preserve the predicates in 02, list the tables
with commas and put both predicates in `WHERE`.

[04-compatibility.sql](/assets/dbms-9.0/sql/inner-join/04-compatibility.sql)

```sql
SELECT H.ID
  FROM P169U_H H, P169U_S S, P169U_A A
 WHERE H.ID = S.ID AND H.K = A.K;
```

| ID |
| ---: |
| 1 |

Use this rewrite for ordinary inner joins. Switching to `LEFT JOIN` preserves left rows even when no
right row matches.
[Compare ordinary and time-series joins](/dbms/query/joins/ordinary/)

#### Find values in a range with a self join {#inner-self-range}

In Standard, add two rows to H and reference the same table three times. Within this query, A and B
supply the lower and upper bounds. C supplies the values to test.

[05-self-join.sql](/assets/dbms-9.0/sql/inner-join/05-self-join.sql)

```sql
INSERT INTO P169U_H VALUES (2, 9);
INSERT INTO P169U_H VALUES (3, 4);

SELECT A.ID AS LO_ID, B.ID AS HI_ID, C.ID AS MATCH_ID
  FROM P169U_H A
  JOIN P169U_H B ON A.ID < B.ID
  JOIN P169U_H C ON C.ID BETWEEN A.ID AND B.ID
 ORDER BY A.ID, B.ID, C.ID;
```

| LO_ID | HI_ID | MATCH_ID |
| ---: | ---: | ---: |
| 1 | 2 | 1 |
| 1 | 2 | 2 |
| 1 | 3 | 1 |
| 1 | 3 | 2 |
| 1 | 3 | 3 |
| 2 | 3 | 2 |
| 2 | 3 | 3 |

`BETWEEN` includes both endpoints. The three intervals (1, 2), (1, 3) and (2, 3) contribute 2, 3 and
2 rows respectively, for a total of 7.

#### Clean up the lab tables {#clean-up-the-lab-tables}

Drop the three tables created for this exercise and their data.

[06-cleanup.sql](/assets/dbms-9.0/sql/inner-join/06-cleanup.sql)

```sql
DROP TABLE P169U_A;
DROP TABLE P169U_S;
DROP TABLE P169U_H;
```

### Inputs visible to ON {#inner-join-scope}

In Machbase 9.0 Standard Edition, start with `FROM H` and add S, A and B in that order using INNER
JOIN. At each step, `ON` must reference the new input and at least one earlier input. Scope follows
the order in the SQL text.

| Step | Earlier inputs | New input | Example |
|---|---|---|---|
| 1 | H | S | `H.ID = S.ID` |
| 2 | H, S | A | `H.K = A.K AND S.ID = A.ID` |
| 3 | H, S, A | B | `H.ID = B.ID` |

**Scope is checked across the entire ON clause.** An individual `AND` term may filter just one input. The conditions in `ON` and `WHERE` together must connect all inputs.

For example, `ON H.ID > 0 AND A.K > 0` filters each table separately. In an existing query,
`WHERE H.ID = A.ID` can provide the missing connection. Writing the relationship in `ON` makes it
easier to check.

When mixing outer or time-series joins, follow the input order and matching rules of each join.
Table-type restrictions still apply.

### Troubleshoot JOIN errors {#inner-join-errors}

Check the following when adding A to H and S. Referencing B before it joins and omitting the condition needed to connect the current inputs produce different error numbers.

| Error | Example | What to check |
|---|---|---|
| [`ERR-02393`](/dbms/reference/error-codes/#join-future) | `A.ID = B.ID` | B has not appeared yet. Reference it when joining B. |
| `ERR-02101` | `H.K = S.K` | The new input A is missing. |
| `ERR-02101` | `A.ID > 0`, `1 = 1` | Reference both an earlier input and the new input. |
| `ERR-02101` | `H.ID > 0 AND A.K > 0` | No condition connects A, even after considering `WHERE`. |
| `ERR-02014` | `ID = A.ID` | Qualify the intended column as `H.ID` or `S.ID`. |
| `ERR-02236` | 33 FROM inputs | Each SELECT accepts up to 32. Count each self-join alias separately. |

---

## SERIES BY {#series-by}

Find runs of consecutive rows satisfying a condition in a sorted result. Filtering out intervening rows with `WHERE` first can merge separate runs. Use the [sample data](/dbms/sql/syntax/series-syntax/) to prepare `t1` for the example below.

```text
'ORDER BY' expr 'SERIES BY' condition_expr
```

```sql
-- Retrieve consecutive record groups satisfying C2 > 1
SELECT c1, c2, SERIESNUM() AS grp
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

---

## SUBQUERY {#subquery}

When joining inline views, stored views or CTEs, use the columns and aliases exposed by each input’s
SELECT list in the outer `ON`. Restrictions on scalar subqueries and `IN (subquery)` in ON still
apply. [ON scope](#inner-join-scope)

```sql
-- FROM subquery (inline view)
SELECT a.name, a.avg_val
  FROM (SELECT name, AVG(value) AS avg_val FROM sensor_log GROUP BY name) a
 WHERE a.avg_val > 50;

-- WHERE subquery
SELECT * FROM sensor_log
 WHERE value > (SELECT AVG(value) FROM sensor_log);

-- IN subquery
SELECT * FROM sensor_log
 WHERE name IN (SELECT name FROM devices WHERE status = 'ACTIVE');
```

### Test for a match based on the outer row {#test-for-a-match-based-on-the-outer-row}

{{< dbms_since "v9.0.0" >}}

Standard Edition allows references to outer columns in `WHERE EXISTS`. In a separate practice database, create the LOOKUP table `Q45COR` and test the condition for each outer row.

```sql
CREATE LOOKUP TABLE Q45COR(id INTEGER PRIMARY KEY);
INSERT INTO Q45COR VALUES (1);
INSERT INTO Q45COR VALUES (2);
SELECT id FROM Q45COR o
WHERE EXISTS (SELECT 1 WHERE o.id = 2)
ORDER BY id;
```

The inner query returns no rows for ID 1 and one row for ID 2, so only ID 2 remains. Scalar subqueries in `JOIN ... ON` and `IN (SELECT ...)` have separate restrictions. See [Restrictions on combining sources](/dbms/sql/syntax/cte-syntax/#joining-multiple-tables). When finished, use `DROP TABLE Q45COR;` only if you created `Q45COR` for the exercise.

---

## CASE expressions {#case-expressions}

{{< sql_syntax name="case" >}}

`CASE` uses the result of the first matching condition. If none match and there is no `ELSE`, the result is NULL. This example checks for values of 80 or higher first. A NULL value passes neither test and therefore returns `LOW`. To identify missing readings separately, add `WHEN value IS NULL THEN 'UNKNOWN'` first.

```text
-- simple CASE
CASE expr
    WHEN value1 THEN result1
    [ WHEN value2 THEN result2 ... ]
    [ ELSE default_result ]
END

-- searched CASE
CASE
    WHEN condition1 THEN result1
    [ WHEN condition2 THEN result2 ... ]
    [ ELSE default_result ]
END
```

```sql
SELECT name,
       value,
       CASE
           WHEN value >= 80 THEN 'HIGH'
           WHEN value >= 40 THEN 'MID'
           ELSE 'LOW'
       END AS level
  FROM sensor_log;
```

### Numeric CASE results {#case-number}

{{< dbms_since "v9.0.0" >}}

When the branches contain only integers and floating-point values, mixing LONG or ULONG with FLOAT or DOUBLE returns `DECIMAL(65,30)` regardless of branch order.

```sql
SELECT CASE WHEN 1 = 1 THEN CAST(9007199254740993 AS LONG)
            ELSE CAST(-2.5 AS DOUBLE) END AS V;
```

The result preserves the final digit of `9007199254740993`. A selected float that cannot fit in 35 integer and 30 fractional digits without loss raises a conversion error. For example, `1e-31` cannot silently become zero.
If a SELECT branch is already DECIMAL and another is FLOAT or DOUBLE, the common type is DOUBLE and a large integer may round. Check existing VIEW metadata against the query result and the application's type mapping.

---

## PIVOT {#pivot}

Turn aggregate rows from an inline view into columns. The following basic form uses a single aggregate. For multiple aggregates or dynamic columns, see the [full PIVOT syntax](/dbms/sql/syntax/pivot-syntax/#pivot-bnf).

```text
'PIVOT' '(' aggregate_func '(' column ')' 'FOR' pivot_column 'IN' '(' value_list ')' ')'
```

```sql
SELECT *
  FROM (SELECT regtime, tagid, dvalue FROM result_d)
 PIVOT (SUM(dvalue) FOR tagid IN ('AXIS_X', 'AXIS_Y', 'AXIS_Z'));
```

---

## UNION ALL {#union-all}

```text
select_stmt 'UNION ALL' select_stmt
```

[Combine two SELECT results by column position](/dbms/sql/syntax/set-operator-syntax/). The column counts must match and the types at each position must be compatible. Ordinary set operations support only `UNION ALL`. A recursive CTE can also use `UNION` to connect its anchor and recursive terms.

```sql
SELECT id, name FROM table_a
UNION ALL
SELECT id, name FROM table_b;
```

---

## SAVE DATA INTO {#save-data-into}

[Save SELECT results as CSV on the server](/dbms/sql/syntax/save-data-into-syntax/). Choose a new path if a file with that name exists.

```text
'SAVE DATA INTO' 'file_path'
    [ 'HEADER' ( 'ON' | 'OFF' ) ]
    [ ( 'FIELDS' | 'COLUMNS' )
        [ 'TERMINATED BY' char ]
        [ 'ENCLOSED BY' char ] ]
    [ 'ENCODED BY' encoding ]
    'AS' select_stmt
```

```sql
SAVE DATA INTO '/tmp/sensor_data.csv' HEADER ON AS SELECT * FROM sensor_log;
```

---

## Related documentation {#related-documentation}

- [WITH / CTE](/dbms/sql/syntax/cte-syntax/) — Nonrecursive and recursive CTEs
- [Aggregate sensor readings by building](/dbms/tables/tag/patterns-scenarios/#building-sensors)
- [Hint Reference](/dbms/sql/syntax/select-hint-syntax/) – SELECT optimization hints
- [SERIES BY](/dbms/sql/syntax/series-syntax/) – Consecutive-condition grouping
- [PIVOT](/dbms/sql/syntax/pivot-syntax/) – Row-to-column examples
- [SEARCH/ESEARCH/REGEXP](/dbms/sql/syntax/search-esearch-regexp-syntax/) – Text search
- [DURATION Relative Time Expressions](/dbms/sql/relative-time/) – Complete time-range expressions

## Quoted file paths and DFQ {#quoted-file-paths-and-dfq}

{{< dbms_since "v9.0.0" >}}

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
SELECT * FROM "/srv/dfq/sensor.csv" LIMIT 3;
SELECT id,v FROM READ('/srv/dfq/sensor.csv','type.v=LONG') WHERE v>=30;
```

A quoted name resolves to an existing table or view first and attempts a file query only when there
is exactly none. A SELECT privilege error on a relation is not substituted with a file query. A
qualified relation name and an unquoted name follow the existing SQL relation rules. When you need
options, use an explicit [READ](/dbms/sql/syntax/read-syntax/).
