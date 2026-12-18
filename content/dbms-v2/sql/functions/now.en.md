---
type: dbms-v2
title: NOW
weight: 274
toc: true
hiddenNav: true
funcgroup: Dates and times
description: Distinguish the NOW pseudocolumn from the transaction time returned by NOW().
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT NOW, NOW();
```

**Result type for this input**  `DATETIME`, `DATETIME`

The result depends on the connected user, the session, or the time of execution.

The first expression is a pseudocolumn without parentheses. The second returns the reference time of the current transaction.

See also · [SYSDATE](/dbms-v2/sql/functions/sysdate/)

## Arguments and restrictions {#arguments-and-restrictions}

See [SYSDATE](/dbms-v2/sql/functions/sysdate/) for argument ranges, return values, and examples of related functions.
