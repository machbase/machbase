---
type: dbms-v2
title: INSTR
weight: 248
toc: true
hiddenNav: true
funcgroup: Strings
description: Locate the first occurrence of a separator in a sensor path.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT INSTR('line/motor','/');
```

**Result type for this input**  `UINTEGER`

**Expected result**  `5`

## Syntax and usage {#reference}

{{< v2-cut >}}

Returns the 1-based starting position of a pattern string in the target string.

* Returns 0 if the pattern is absent.
* The function returns NULL if the pattern has length zero or is NULL.

```sql
INSTR(target_string, pattern_string)
```

```sql
Mach> CREATE LOG TABLE string_table(c1 VARCHAR(20));
Created successfully.

Mach> INSERT INTO string_table VALUES ('abstract');
1 row(s) inserted.

Mach> INSERT INTO string_table VALUES ('override');
1 row(s) inserted.

Mach> SELECT c1, INSTR(c1, 'act') FROM string_table;
c1                    INSTR(c1, 'act')
------------------------------------------
override              0
abstract              6
[2] row(s) selected.
```
