---
type: dbms-v2
title: CURRENT_USER_ID
weight: 226
toc: true
hiddenNav: true
funcgroup: Sessions
description: Get the ID of the user whose privileges apply to the current statement.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT CURRENT_USER_ID();
```

**Result type for this input**  `INTEGER`

The result depends on the connected user, the session, or the time of execution.

See also · [CURRENT_USER](/dbms-v2/sql/functions/current-user/) · [SESSION_USER](/dbms-v2/sql/functions/session-user/) · [SESSION_USER_ID](/dbms-v2/sql/functions/session-user-id/)

## Arguments and restrictions {#arguments-and-restrictions}

See [CURRENT_USER](/dbms-v2/sql/functions/current-user/) for argument ranges, return values, and examples of related functions.
