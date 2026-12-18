---
type: dbms-v2
title: CURRENT_USER
weight: 225
toc: true
hiddenNav: true
funcgroup: Sessions
description: Check whose privileges apply to the current SQL. Inside a view, the effective user can differ from the login account.
original: /dbms/reference/sql/functions/functions-full/
---

**Example for Machbase 9.0 Standard**

```sql
SELECT CURRENT_USER();
```

**Result type for this input**  `VARCHAR`

The result depends on the connected user, the session, or the time of execution.

See also · [SESSION_USER](/dbms-v2/sql/functions/session-user/) · [CURRENT_USER_ID](/dbms-v2/sql/functions/current-user-id/) · [SESSION_USER_ID](/dbms-v2/sql/functions/session-user-id/)

## Syntax and usage {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}} Available since Machbase 8.7.0

Returns the effective user for current SQL execution and the authenticated session user, by name or
internal ID.
Supported in both Standard and Cluster Editions.

| Function | Return Type | Description |
|---|---|---|
| `CURRENT_USER()` | `VARCHAR` | Effective username for current SQL execution |
| `SESSION_USER()` | `VARCHAR` | Authenticated username of the current session |
| `CURRENT_USER_ID()` | `INTEGER` | Effective user's internal ID |
| `SESSION_USER_ID()` | `INTEGER` | Authenticated session user's internal ID |

All four functions take no arguments and require parentheses. The parenthesis-free `CURRENT_USER`
keyword and `USER`, `SYSTEM_USER`, and `CURRENT_SCHEMA` aliases are not supported.

```sql
SELECT CURRENT_USER() AS current_name,
       SESSION_USER() AS session_name,
       CURRENT_USER_ID() AS current_id,
       SESSION_USER_ID() AS session_id;
```

In ordinary SQL, current user and session user are the same.

```text
CURRENT_NAME  SESSION_NAME  CURRENT_ID  SESSION_ID
SYS           SYS           1           1
```

### User context inside a view {#user-context-inside-a-view}

When querying another user's definer VIEW, SQL inside the VIEW runs with the owner's privileges.

- `CURRENT_USER()` and `CURRENT_USER_ID()` return the VIEW owner.
- `SESSION_USER()` and `SESSION_USER_ID()` return the user and user ID of the session calling the VIEW.

For a reproducible owner/caller example, see [VIEW Syntax](/dbms-v2/sql/syntax/view-syntax/#view-user-context).

### Active sessions after user deletion {#active-sessions-after-user-deletion}

If an administrator runs `DROP USER` in another session, an existing connection for that user stays open. The four functions in that session continue to return the name and ID saved at login. The deleted user cannot open a new connection and no longer appears in `M$SYS_USERS`.

User IDs are internal Machbase metadata identifiers. Use them only to compare or join current
metadata, not as long-term business user keys.

```sql
SELECT COUNT(*)
  FROM M$SYS_USERS
 WHERE NAME = SESSION_USER()
   AND USER_ID = SESSION_USER_ID();
```

### Errors {#errors}

Passing arguments returns `ERR-02036`. The other three functions follow the same rule.

```sql
SELECT CURRENT_USER(1);
-- ERR-02036: Function [CURRENT_USER] has an invalid argument.
```

For account lifecycle details, see [Account Management](/dbms-v2/operations/security/account/).
