---
type: dbms
title: TS_CHANGE_COUNT
weight: 328
toc: true
hiddenNav: true
funcgroup: Aggregate functions
description: Count the first value as one run. Consecutive repetitions of the same value stay in that run.
---

**Example for Machbase 9.0 Standard**

Record motor states as 0 for stopped and 1 for running. The sequence 0, 1, 1, 0 has two state changes and three runs.

Check that `V2F_STATE` does not exist in your empty practice database, then run the statements in order.

```sql
CREATE LOG TABLE V2F_STATE (id INTEGER, v INTEGER);
INSERT INTO V2F_STATE VALUES(1,0);
INSERT INTO V2F_STATE VALUES(2,1);
INSERT INTO V2F_STATE VALUES(3,1);
INSERT INTO V2F_STATE VALUES(4,0);
SELECT TS_CHANGE_COUNT(v) FROM V2F_STATE;
```

The result is 3. Grouping consecutive equal values leaves three runs, 0, 1, and 0.

Read the input table directly. JOINs and inline views cannot guarantee the required order and cause an error.

When you finish, drop only the table you created for the exercise.

```sql
DROP TABLE V2F_STATE;
```

## Syntax and usage {#reference}

{{< dbms-cut >}}

An initial NULL starts a run. Consecutive NULLs stay in the same run. Each transition between NULL and a value starts another.

| Observation order | Result |
|---|---:|
| 1, 1, 2, 2 | 2 |
| NULL, NULL, NULL | 1 |
| NULL, 1, 1, NULL | 3 |
| No rows | NULL |

Count runs of identical consecutive values. The first value starts the first run.

Do not combine this function with a join or an inline view because neither guarantees chronological input. VARCHAR is unsupported.

* **Unavailable in Cluster Edition.**

```sql
TS_CHANGE_COUNT(column)
```

```sql
Mach> CREATE LOG TABLE ipcount_table (id INTEGER, ip IPV4);
Created successfully.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.2');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.1');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (1, '192.168.0.2');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.3');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.3');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.4');
1 row(s) inserted.

Mach> INSERT INTO ipcount_table VALUES (2, '192.168.0.4');
1 row(s) inserted.

Mach> SELECT id, TS_CHANGE_COUNT(ip) from ipcount_table GROUP BY id;
id          TS_CHANGE_COUNT(ip)
------------------------------------
2           2
1           4
[2] row(s) selected.
```
