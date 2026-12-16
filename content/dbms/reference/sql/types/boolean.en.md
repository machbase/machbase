---
type: docs
title: 'BOOLEAN'
weight: 60
toc: true
---

{{< dbms_since "v9.0.0" >}}

Use `BOOLEAN` for a device flag. Store `TRUE` for running, `FALSE` for stopped and `NULL` when the
device has yet to report its state.

```sql
SELECT TRUE, FALSE, TRUE AND NULL, FALSE AND NULL;
```

The results are `true`, `false`, `NULL` and `false`. Use `IS NOT NULL` to select devices with a
known state.

## Input and comparison

For INSERT, UPDATE, DEFAULT, integer binds and comparisons, integer `0` means false and `1` means
true. Other integers, floating-point values and DECIMAL do not convert automatically. Keep an
integer column for status codes with more than two states.

[Insert example](../../../../data-modeling-table-design/schema-objects-definition/#schedule)

```sql
SELECT CAST(TRUE AS INTEGER), CAST(FALSE AS INTEGER),
       CAST(NULL AS BOOLEAN);
```

Converting true and false to integers yields 1 and 0. NULL remains NULL.

## NULL in predicates

```sql
SELECT NULL IS UNKNOWN AS undecided,
       FALSE AND NULL AS and_result,
       TRUE OR NULL AS or_result;
SELECT CAST('yes' AS BOOLEAN) AS enabled,
       CAST(0 AS BOOLEAN) AS disabled,
       CAST(TRUE AS INTEGER) AS one_value;
SELECT TRUE OR NULL, FALSE AND NULL, NOT TRUE, TRUE AND NULL;
```

| SQL | Result |
|---|---|
| TRUE OR NULL | true |
| FALSE AND NULL | false |
| NOT TRUE | false |
| TRUE AND NULL | NULL |

WHERE retains only true rows. A number alone gives error 2135. COUNT(flag) counts both true and
false, skipping NULL. Use WHERE flag to count only true rows. SUM, AVG, MIN and MAX do not accept
BOOLEAN.

String conversion ignores case and surrounding spaces. True accepts true, yes, on and 1. False
accepts false, no, off and 0. Unique prefixes such as t, n and of work. The prefix o is ambiguous.
Explicit CAST treats every nonzero integer as true.

```sql
SELECT CAST(2 AS BOOLEAN), CAST(-1 AS BOOLEAN), CAST('of' AS BOOLEAN);
```

The first two values are true and the last is false. The example below returns only id 2 initially,
then both 1 and 2 after UPDATE.

```sql
CREATE LOOKUP TABLE MB90_duty_flag (
    id INTEGER PRIMARY KEY,
    active BOOLEAN DEFAULT 0
);
INSERT INTO MB90_duty_flag VALUES(1, 0);
INSERT INTO MB90_duty_flag VALUES(2, 1);
SELECT id FROM MB90_duty_flag WHERE active = 1;
UPDATE MB90_duty_flag SET active = 1 WHERE id = 1;
SELECT id FROM MB90_duty_flag WHERE 1 = active ORDER BY id;
SELECT TRUE = 1, FALSE = 0;
DROP TABLE MB90_duty_flag;
```

`IN (0, 1)` and `BETWEEN 0 AND 1` exclude NULL. Distributed IN subqueries in Cluster require a top-level WHERE conjunction. A distributed NOT IN subquery gives 7050. A NOT IN value list is allowed.

### BOOL and unknown states

```sql
SELECT CAST('yes' AS BOOL), NULL IS NOT TRUE;
```

BOOL is an alias for BOOLEAN. Both results are true. WHERE NOT flag selects false only. WHERE flag
IS NOT TRUE includes unknown states. The numeric condition below raises 2135.

```sql
SELECT 1 WHERE 1;
```

### Display and filtering

```sql
SELECT TRUE AS flag, 1 AS n, 0 = 1 AS matched, CAST(NULL AS BOOLEAN) AS missing;
SELECT TRUE AS t, FALSE AS f;
SELECT CAST(NULL AS BOOLEAN) AS n;
SELECT TRUE OR NULL AS a, FALSE AND NULL AS b, NOT TRUE AS c;
SELECT 1 AS n WHERE TRUE AND NULL;
```

In the first result true is boolean and 1 is an integer. Distinguish a single row containing NULL
from an empty result after filtering.
