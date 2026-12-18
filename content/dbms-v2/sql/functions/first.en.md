---
type: dbms-v2
title: FIRST
weight: 240
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Select a value from another column of the first row in sort order.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

[Set up five readings once](/assets/dbms-v2/functions/setup.sql) · [Check inputs and expected results](/dbms-v2/sql/functions/sample-data/)

This query reads 10, 20, 20, 50, and NULL from `V2_FN` in ID order.

```sql
SELECT FIRST(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**Result type for this input**  `DOUBLE`

**Expected result**  `10`

See also · [LAST](/dbms-v2/sql/functions/last/)

## Syntax and usage {#reference}

{{< v2-cut >}}

Aggregate functions returning a specified value from the first or last record in each group ordered
by a reference value.

* FIRST returns the value from the first record in sort order.
* LAST returns the value from the last record in sort order.

```sql
FIRST(sort_expr, return_expr)
LAST(sort_expr, return_expr)
```

### Composite sort keys {#composite-sort-keys}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} Composite FIRST/LAST and ordered EXTENSION ROLLUP are supported from 8.5.13 in the 8.5 series and 8.7.3 in the 8.7 series. Check the edition limits below.

```text
FIRST((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
LAST ((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
```

Enclose two or more keys in parentheses as the first argument. The comparison proceeds left to right, moving to the next key on a tie. The default direction is ASC. FIRST evaluates the return expression on the first row in that order and LAST on the final row. You can specify more than three keys.

- Rows with a NULL first key are excluded. NULL secondary keys follow the type's ORDER BY comparison rules.
- A NULL return value in the selected row is returned unchanged.
- Equal values for every key do not identify a particular row. Deterministic selection requires a unique business key.
- Integer types, FLOAT/DOUBLE, DECIMAL, DATETIME, VARCHAR, IPV4/IPV6 sort keys are supported.
  BINARY keys and DISTINCT with composite keys are not supported.
- Ordinary SELECT keys are not restricted to BASETIME and may be comparable expressions such as `seq + 1`.
  Ordered EXTENSION definitions and ROLLUP queries use source columns only.
- An outer ORDER BY sorts output rows. It does not replace the function's selection criteria.
- Additional key reads, comparisons, copies, and state incur costs. Unchanged performance is not guaranteed.

event_id distinguishes rows with equal time and seq. The time direction can remain ASC while event_id uses DESC.

[Set up equipment and event samples](/assets/dbms-v2/en/functions/sensors.sql) · [Contents and cleanup](/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT code,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM V2F_RAW_TAB
 GROUP BY code;
```

Different key directions in SELECT and ORDER BY select independent candidates. Use the output alias to sort by the displayed aggregate.

```sql
SELECT code, FIRST((time, seq, event_id), price) AS first_price
  FROM V2F_RAW_TAB
 GROUP BY code
 ORDER BY FIRST((time, seq, event_id DESC), price);
```

From 8.7.3, Standard supports an explicit public ROWID as a second or later key, such as
`FIRST((time, ROWID), price)`. It identifies the selected source row, not business or insertion
order. Cluster does not support public ROWID keys. See the
[ROWID example and restrictions](/dbms-v2/tables/rollup/extension-rollup/#standard-rowid-key).

[Complete data and ordered ROLLUP example](/dbms-v2/tables/rollup/extension-rollup/#composite-first-last).


### Single-key example {#single-key-example}

```sql
Mach> create table firstlast_table (id integer, name varchar(20), group_no integer);
Created successfully.
Mach> insert into firstlast_table values (1, 'John', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (2, 'Grey', 1);
1 row(s) inserted.
Mach> insert into firstlast_table values (5, 'Ryan', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (4, 'Andrew', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (7, 'Kyle', 1);
1 row(s) inserted.
Mach> insert into firstlast_table values (6, 'Ross', 1);
1 row(s) inserted.

Mach> select group_no, first(id, name) from firstlast_table group by group_no;
group_no    first(id, name)
-------------------------------------
1           Grey
0           John
[2] row(s) selected.


Mach> select group_no, last(id, name) from firstlast_table group by group_no;
group_no    last(id, name)
-------------------------------------
1           Kyle
0           Ryan
```
