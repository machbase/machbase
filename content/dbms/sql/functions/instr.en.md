---
type: dbms
title: INSTR
weight: 248
toc: true
hiddenNav: true
funcgroup: Strings
description: Locate the first occurrence of a separator in a sensor path.
---

**Example for Machbase 9.0 Standard**

```sql
SELECT INSTR('line/motor','/');
```

**Result type for this input**  `UINTEGER`

**Expected result**  `5`

## Syntax and usage {#reference}

{{< dbms-cut >}}

Valid UTF-8 uses one-based character positions, just like `SUBSTR`. `LENGTH` counts bytes.

```sql
SELECT INSTR('温度X', 'X'), LENGTH('温度X'), SUBSTR('温度X', 1, 2);
```

| Character | 温 | 度 | X |
|---|---:|---:|---:|
| Position | 1 | 2 | 3 |
| UTF-8 | 1–3 | 4–6 | 7 |

The results are `3`, `7` and `温度`. Invalid UTF-8 uses byte offsets.

Returns the 1-based starting position of a pattern string in the target string.

* Returns 0 if the pattern is absent.
* An empty VARCHAR pattern is treated as NULL. For TEXT, a NULL pattern yields NULL, while a non-NULL pattern of length zero returns 1.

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
