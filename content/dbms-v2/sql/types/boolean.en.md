---
type: dbms-v2
title: BOOLEAN values and unknown states
weight: 60
toc: true
description: Distinguish a stopped device from one that has yet to report its status, and compare the rows each condition selects.
original: /dbms/reference/sql/types/boolean/
---

{{< dbms_since "v9.0.0" >}}

Use `BOOLEAN` for a device flag. Store `TRUE` for running, `FALSE` for stopped and `NULL` when the
device has yet to report its state.

```sql
SELECT TRUE, FALSE, TRUE AND NULL, FALSE AND NULL;
```

The results are `true`, `false`, `NULL` and `false`. Use `IS NOT NULL` to select devices with a
known state.

## Stopped devices and unresponsive devices {#stopped-devices-and-unresponsive-devices}

Register three devices in an empty practice database. Device 1 is stopped, device 2 is running, and device 3 has yet to respond.

```sql
CREATE LOOKUP TABLE device_flags (
    id INTEGER PRIMARY KEY,
    active BOOLEAN DEFAULT 0
);
INSERT INTO device_flags VALUES (1, 0);
INSERT INTO device_flags VALUES (2, 1);
INSERT INTO device_flags VALUES (3, NULL);

SELECT COUNT(*) AS total, COUNT(active) AS known FROM device_flags;
SELECT id FROM device_flags WHERE active ORDER BY id;
SELECT id FROM device_flags WHERE NOT active ORDER BY id;
SELECT id FROM device_flags WHERE active IS NOT TRUE ORDER BY id;
```

| State to check | Predicate | ID |
|---|---|---|
| Running | `WHERE active` | 2 |
| Confirmed stopped | `WHERE NOT active` | 1 |
| Unable to confirm operation | `WHERE active IS NOT TRUE` | 1, 3 |

There are three rows, and `COUNT(active) = 2` counts the devices with a known state. Use `NOT active` to report only devices confirmed stopped. Use `active IS NOT TRUE` if you also need to inspect devices that have not responded.

Run `DROP TABLE device_flags;` to remove the table created for this exercise.

## Input and comparison {#input-and-comparison}

| Input method | Integer 0 | Integer 1 | Other integers |
|---|---|---|---|
| INSERT, UPDATE, DEFAULT, integer binding, comparison | False | True | No automatic conversion |
| `CAST(integer AS BOOLEAN)` | False | True | True |

Floating-point and DECIMAL values do not convert to Boolean values automatically. Keep an integer column if several status codes have distinct meanings.

[Insert example](/dbms-v2/schema-design/schema-objects-definition/#schedule)

```sql
SELECT CAST(TRUE AS INTEGER), CAST(FALSE AS INTEGER),
       CAST(NULL AS BOOLEAN);
```

Converting true and false to integers yields 1 and 0. NULL remains NULL.

## NULL in predicates {#null-in-predicates}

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

`WHERE` keeps only rows for which the condition is true. A number alone raises `ERR-02135`. To count true values, use `WHERE flag` with `COUNT(*)`. BOOLEAN does not support `SUM`, `AVG`, `MIN`, or `MAX`.

String conversion ignores case and leading or trailing spaces. The true values are true, yes, on, and 1. The false values are false, no, off, and 0. Unique prefixes such as t, n, and of work, but o is ambiguous. An explicit CAST from an integer treats every nonzero integer as true.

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
```

Both of the last two comparisons return true. After checking the results, drop only the table you just created.

```sql
DROP TABLE MB90_duty_flag;
```

`IN (0, 1)` and `BETWEEN 0 AND 1` exclude NULL. Distributed IN subqueries in Cluster require a top-level WHERE conjunction. A distributed NOT IN subquery gives 7050. A NOT IN value list is allowed.

### BOOL and unknown states {#bool-and-unknown-states}

```sql
SELECT CAST('yes' AS BOOL), NULL IS NOT TRUE;
```

BOOL is an alias for BOOLEAN. Both results are true. WHERE NOT flag selects false only. WHERE flag
IS NOT TRUE includes unknown states. The numeric condition below raises 2135.

```sql
SELECT 1 WHERE 1;
```

### Display and filtering {#display-and-filtering}

```sql
SELECT TRUE AS flag, 1 AS n, 0 = 1 AS matched, CAST(NULL AS BOOLEAN) AS missing;
SELECT TRUE AS t, FALSE AS f;
SELECT CAST(NULL AS BOOLEAN) AS n;
SELECT TRUE OR NULL AS a, FALSE AND NULL AS b, NOT TRUE AS c;
SELECT 1 AS n WHERE TRUE AND NULL;
```

In the first result true is boolean and 1 is an integer. Distinguish a single row containing NULL
from an empty result after filtering.
