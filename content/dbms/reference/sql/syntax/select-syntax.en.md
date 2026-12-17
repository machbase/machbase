---
type: docs
title: 'SELECT'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/select-syntax/
---

{{< dbms_since >}}

`SELECT` retrieves, filters, and aggregates data from Machbase table types.

## Complete SELECT Syntax

```sql
query_stmt ::=
    [ with_clause ]
    select_stmt

select_stmt ::=
    'SELECT' [ hint_clause ] target_list
    [ 'FROM' table_reference_list ]
    [ 'WHERE' condition_expr ]
    [ 'LATEST ON' timestamp_column 'PARTITION BY' key_list [ tie_clause ] ]
    [ sample_clause ]
    [ 'GROUP BY' expr_list ]
    [ 'HAVING' condition_expr ]
    [ subsample_clause ]
    [ 'WITH PROVENANCE' [ 'AS' alias ] ]
    [ 'ORDER BY' sort_key [ ',' sort_key ]* ]
    [ 'SERIES BY' condition_expr ]
    [ page_clause ]
    [ 'DURATION' duration_expr ]

sort_key ::= expr [ 'ASC' | 'DESC' ] [ 'NULLS FIRST' | 'NULLS LAST' ]
page_clause ::= 'LIMIT' [ offset ',' ] row_count
              | 'LIMIT' ( row_count | 'ALL' ) [ 'OFFSET' offset ]
              | 'OFFSET' offset [ 'ROW' | 'ROWS' ] [ fetch_clause ]
              | fetch_clause [ 'OFFSET' offset [ 'ROW' | 'ROWS' ] ]
fetch_clause ::= 'FETCH' ( 'FIRST' | 'NEXT' ) [ row_count ] ( 'ROW' | 'ROWS' ) 'ONLY'

-- Set operator
select_stmt 'UNION ALL' select_stmt
```

Write `DURATION` last in this whole syntax.
The order listed above is the order in which the SQL clauses are written and does not mean the
internal execution order.

`with_clause` declares nonrecursive and recursive CTEs in Standard Edition. See
[WITH / CTE Syntax](../cte-syntax/) for complete syntax and restrictions.

In Machbase 9.0 Standard Edition, the anchor and recursive term can read only TRANSACTION tables.
A subsequent nonrecursive CTE or the final SELECT can join the result to TAG, LOG, LOOKUP and VOLATILE tables.

### Time-Series Query Clauses

In Standard Edition, write SAMPLE BY after LATEST and before GROUP BY.
Write SUBSAMPLE after HAVING, and WITH PROVENANCE before the final ORDER BY.
Declare the time-series JOIN and the input's TIMESTAMP and WITH SOURCE inside FROM.
Check each clause's full BNF and argument constraints in the references below.

| Syntax | Syntax reference |
|---|---|
| The time axis, time-series JOIN, and TIE | [TIMESTAMP and time-series JOIN](../time-series-join-syntax/) |
| The latest row per group | [LATEST ON](../latest-on-syntax/) |
| Buckets, filling, time zones, and expected keys | [SAMPLE BY / FILL](../sample-fill-syntax/) |
| Selecting source rows | [SUBSAMPLE](../subsample-syntax/) |
| The aggregate window frame | [OVER / ROWS](../window-function-over-syntax/#rows-bnf) |
| Source declaration and the evidence JSON | [WITH SOURCE / WITH PROVENANCE](../source-provenance-syntax/) |

### Target List (target_list)

In Machbase 9.0 Standard Edition, a regular SELECT list can use window results directly in
expressions such as `value - LAG(value, 1) OVER (ORDER BY time)`. WHERE in that query filters the
input first. To filter or aggregate the computed result, assign an alias and reference it in an
outer SELECT.

[Use window functions in SELECT expressions](../window-function-over-syntax/#window-expressions) ·
[Where window functions can appear](../window-function-over-syntax/#window-expression-scope)

```sql
target_list ::=
    '*'
  | target_expr ( ',' target_expr )*

target_expr ::=
    column_name [ 'AS' alias ]
  | expr [ 'AS' alias ]
  | '(' subquery ')' [ 'AS' alias ]
```

### FROM Clause

```sql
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

---

## SELECT Without FROM

Returns constants, arithmetic expressions, or simple function results as one
row without querying a table.

```sql
SELECT 1;
SELECT 'alive';
SELECT 1 + 2;
SELECT ABS(-7);
SELECT SYSDATE;
```

---

### Check row counts with predicates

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

An ungrouped aggregate still produces one row on empty input. The first query returns 0 and NULL.
HAVING or LIMIT can remove that result.

```sql
SELECT COUNT(*) AS n, SUM(1) AS s WHERE FALSE;
SELECT COUNT(*) AS n WHERE FALSE LIMIT 0;
SELECT COUNT(*) AS n HAVING COUNT(*) = 1;
SELECT 1 AS n HAVING FALSE;
```

An empty scalar subquery yields NULL. The second query returns false and true. Both final queries
return 2.

```sql
SELECT (SELECT 2 WHERE TRUE) AS v,
       (SELECT 3 WHERE FALSE) AS n;
SELECT EXISTS(SELECT 1 WHERE FALSE) AS a,
       NOT EXISTS(SELECT 1 OFFSET 1) AS b;
SELECT 1 AS i WHERE FALSE UNION ALL SELECT 2 AS i;
SELECT 1 AS i UNION ALL SELECT 2 AS i OFFSET 1 ROWS;
```

## WHERE Clause

Window functions operate on rows that pass `WHERE` in the same SELECT. To retain earlier readings in
a running sum or total count, calculate in an inline view and filter the output in the outer SELECT.
[Which rows to aggregate and which to display](../../../../time-series-sql/rows/#filter-scope)

```sql
condition_expr ::=
    expr comparison_op expr
  | expr [ 'NOT' ] 'BETWEEN' expr 'AND' expr
  | column_name [ 'NOT' ] 'IN' '(' value_list | subquery ')'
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

### Main WHERE Operators

| Operator | Description |
|--------|------|
| `=`, `<>`, `<`, `<=`, `>`, `>=` | Comparison |
| `BETWEEN value1 AND value2` | Range condition |
| `IN (value_list)` | Value-list condition |
| `IN (subquery)` | Subquery IN |
| `RANGE n unit` | Time range relative to now |
| `SEARCH 'keyword'` | Keyword-index text search |
| `ESEARCH 'pattern%'` | Extended text search (% wildcard) |
| `REGEXP 'pattern'` | Regular expression search (no index) |
| `IS NULL` / `IS NOT NULL` | NULL condition |

```sql
-- BETWEEN
SELECT * FROM sensor_log WHERE value BETWEEN 10.0 AND 20.0;

-- IN
SELECT * FROM sensor_log WHERE status IN ('OK', 'WARN');

-- RANGE (Last hour relative to now)
SELECT * FROM sensor_log WHERE _arrival_time RANGE 1 HOUR;

-- SEARCH (Uses the keyword index)
SELECT * FROM log_table WHERE message SEARCH 'error';

-- ESEARCH (Wildcard pattern)
SELECT * FROM log_table WHERE message ESEARCH 'timeout%';

-- REGEXP (Regular expression)
SELECT * FROM log_table WHERE message REGEXP 'error[0-9]+';
```

---

## GROUP BY / HAVING

```sql
'GROUP BY' expr_list [ 'HAVING' condition_expr ]
```

```sql
SELECT name, AVG(value), MAX(value), COUNT(*)
  FROM sensor_log
 GROUP BY name
HAVING AVG(value) > 50.0;
```

---

## ORDER BY

```sql
'ORDER BY' sort_key [ ',' sort_key ]*
```

```sql
SELECT name, value FROM sensor_log ORDER BY value DESC;
SELECT name, value FROM sensor_log ORDER BY name ASC, value DESC;
```

In Machbase 9.0 Standard Edition, `LAG(id, 1) OVER (PARTITION BY topic ORDER BY id)` finds the
preceding ID per TEXT topic. A final `ORDER BY topic, id` sorts the results. Sorting by TEXT inside
the window with `ORDER BY topic` raises `ERR-02353`.
[Partition by a TEXT value](../window-function-over-syntax/#text-partition)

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

## LIMIT

```sql
'LIMIT' [ offset ',' ] row_count
```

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

Use integer counts from 0 to 9223372036854775807, NULL or positional or named binds, optionally in
one pair of parentheses. Avoid negatives, fractions, columns and arithmetic. NULL means zero for
OFFSET and no bound for FETCH. LIMIT binds retain their own rules. Use LIMIT ALL for no bound.

```sql
SELECT 1 OFFSET NULL FETCH NEXT NULL ROWS ONLY;
SELECT 1 FETCH FIRST 0 ROWS ONLY;
```

The results contain one and zero rows. Combining LIMIT with FETCH, repeating OFFSET, WITH TIES and
PERCENT are unsupported. The pages below contain ids (3, 5), (2, 1) and (4).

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

Drop the table after the [window](../window-function-over-syntax/#peers90) and [SDK](../../../../development-tools-integration/concepts-common/#paging90) examples.

```sql
DROP TABLE MB90_Q45S;
```

## DURATION

Specifies a query time range based on `_arrival_time`.

```sql
duration_expr ::=
    number time_unit [ ( 'BEFORE' | 'AFTER' ) number time_unit ]
  | 'FROM' datetime_expr 'TO' datetime_expr

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

```sql
-- Data from the last hour
SELECT * FROM sensor_log DURATION 1 HOUR;

-- One-hour range starting one day ago
SELECT * FROM sensor_log DURATION 1 HOUR BEFORE 1 DAY;

-- Explicit range
SELECT * FROM sensor_log
DURATION FROM TO_DATE('2024-01-01','YYYY-MM-DD')
         TO TO_DATE('2024-01-31','YYYY-MM-DD');
```

---

## JOIN

### INNER JOIN (Comma Syntax)

```sql
SELECT t1.id, t2.name
  FROM sensor_log t1, devices t2
 WHERE t1.id = t2.device_id AND t1.value > 50;
```

### ANSI JOIN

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

> FULL OUTER JOIN is not supported.

### Reference earlier tables in a chain of inner joins {#multi-inner-join}

{{< dbms_since "v9.0.0" >}}

In Machbase 9.0 Standard Edition, the `ON` clause of an ordinary `INNER JOIN` can reference **one or
more earlier tables and the new right-hand table** together. `JOIN` and `INNER JOIN` are equivalent.

For example, join S to the measurement table H by ID, then join the device table A directly to H by
device key K.

```text
S ─── H.ID = S.ID ─── H ─── H.K = A.K ─── A
```

[Download the lab](/assets/dbms-9.0/sql/inner-join/samples.zip) ·
[Expected results](/assets/dbms-9.0/sql/inner-join/expected.json)

#### Prepare the sample data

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

#### Join two tables to the same table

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

The first `ON` matches ID 1 in H and S. The second matches K = 9 in H and A, returning one row.
Replacing the last condition with `S.K = A.K` compares 10 with 9 and returns no rows.

#### Reference two earlier tables together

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
[Compare ordinary and time-series joins](../../../../time-series-sql/joins/ordinary/)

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

#### Clean up the lab tables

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

When adding A to H and S, check the following conditions.

| Error | Example | What to check |
|---|---|---|
| `ERR-02101` | `A.ID = B.ID` | B has not appeared yet. Reference it when joining B. |
| `ERR-02101` | `H.K = S.K` | The new input A is missing. |
| `ERR-02101` | `A.ID > 0`, `1 = 1` | Reference both an earlier input and the new input. |
| `ERR-02101` | `H.ID > 0 AND A.K > 0` | No condition connects A, even after considering `WHERE`. |
| `ERR-02014` | `ID = A.ID` | Qualify the intended column as `H.ID` or `S.ID`. |
| `ERR-02236` | 33 FROM inputs | Each SELECT accepts up to 32. Count each self-join alias separately. |

---

## SERIES BY

Extracts groups of consecutive records that satisfy a condition in sorted results.

```sql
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

## SUBQUERY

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

> Correlated subqueries (subqueries referencing outer-query columns) are not supported.

---

## CASE Expressions

```sql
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

---

## PIVOT

Transforms aggregate results from an inline view from rows into columns.

```sql
'PIVOT' '(' aggregate_func '(' column ')' 'FOR' pivot_column 'IN' '(' value_list ')' ')'
```

```sql
SELECT *
  FROM (SELECT regtime, tagid, dvalue FROM result_d)
 PIVOT (SUM(dvalue) FOR tagid IN ('AXIS_X', 'AXIS_Y', 'AXIS_Z'));
```

---

## UNION ALL

```sql
select_stmt 'UNION ALL' select_stmt
```

Combines two SELECT results. Column counts and types must be compatible.
`UNION` (deduplication), `INTERSECT`, and `EXCEPT` are unsupported.

```sql
SELECT id, name FROM table_a
UNION ALL
SELECT id, name FROM table_b;
```

---

## SAVE DATA INTO

Saves SELECT results to a CSV file.

```sql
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

## Related Documentation

- [WITH / CTE](../cte-syntax/) — Nonrecursive and recursive CTEs
- [Building sensor tutorial](../../../../tag-table-usage/patterns-scenarios/#building-sensors)
- [Hint Reference](../select-hint-syntax/) – SELECT optimization hints
- [SERIES BY](../series-syntax/) – Consecutive-condition grouping
- [PIVOT](../pivot-syntax/) – Row-to-column examples
- [SEARCH/ESEARCH/REGEXP](../search-esearch-regexp-syntax/) – Text search
- [DURATION Relative Time Expressions](../../relative-time/) – Complete time-range expressions

## Quoted File Paths and DFQ

{{< dbms_since "v9.0.0" >}}

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
SELECT * FROM "/srv/dfq/sensor.csv" LIMIT 3;
SELECT id,v FROM READ('/srv/dfq/sensor.csv','type.v=LONG') WHERE v>=30;
```

A quoted name resolves to an existing table or view first and attempts a file query only when there
is exactly none. A SELECT privilege error on a relation is not substituted with a file query. A
qualified relation name and an unquoted name follow the existing SQL relation rules. When you need
options, use an explicit [READ](../read-syntax/).
