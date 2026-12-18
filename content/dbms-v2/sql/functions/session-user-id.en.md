---
type: dbms-v2
title: SESSION_USER_ID
weight: 301
toc: true
hiddenNav: true
funcgroup: Sessions
description: Get the internal ID of the user who opened the connection and compare it with the catalog entry.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT SESSION_USER_ID();
```

**Result type for this input**  `INTEGER`

The result depends on the connected user, the session, or the time of execution.

See also · [CURRENT_USER](/dbms-v2/sql/functions/current-user/) · [SESSION_USER](/dbms-v2/sql/functions/session-user/) · [CURRENT_USER_ID](/dbms-v2/sql/functions/current-user-id/)

## Arguments and restrictions {#arguments-and-restrictions}

See [CURRENT_USER](/dbms-v2/sql/functions/current-user/) for argument ranges, return values, and examples of related functions.
