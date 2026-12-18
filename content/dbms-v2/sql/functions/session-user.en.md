---
type: dbms-v2
title: SESSION_USER
weight: 300
toc: true
hiddenNav: true
funcgroup: Sessions
description: Identify the login account for a connection. Use it to check which session handled a pooled request.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT SESSION_USER();
```

**Result type for this input**  `VARCHAR`

The result depends on the connected user, the session, or the time of execution.

See also · [CURRENT_USER](/dbms-v2/sql/functions/current-user/) · [CURRENT_USER_ID](/dbms-v2/sql/functions/current-user-id/) · [SESSION_USER_ID](/dbms-v2/sql/functions/session-user-id/)

## Arguments and restrictions {#arguments-and-restrictions}

See [CURRENT_USER](/dbms-v2/sql/functions/current-user/) for argument ranges, return values, and examples of related functions.
