---
type: dbms-v2
title: SYSDATE
weight: 311
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Read the current time as DATETIME using a pseudocolumn without parentheses.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT SYSDATE;
```

**Result type for this input**  `DATETIME`

The result depends on the connected user, the session, or the time of execution.

See also · [NOW](/dbms-v2/sql/functions/now/)

## Syntax and usage {#reference}

{{< v2-cut >}}

SYSDATE is a pseudocolumn, not a function, and returns current system time.

NOW provides the same behavior as SYSDATE for convenience.

```sql
SYSDATE
NOW
```

```sql
Mach> SELECT SYSDATE, NOW;

SYSDATE                         NOW
-------------------------------------------------------------------
2017-01-16 14:14:53 310:973:000 2017-01-16 14:14:53 310:973:000
```
