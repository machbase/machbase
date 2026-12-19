---
type: dbms
title: "Create and retire accounts and manage password expiry"
weight: 20
toc: true
description: "Review access for new users and change passwords before they expire. Close active connections before deleting an account, as they can remain open afterward."
aliases:
  - /dbms/security-access-control/account/
  - /dbms-9.0/security-access-control/account/
---

{{< dbms_since >}}

The example `app_user` is a test ingestion account. Identify the application’s database and tables. Check account creation, privileges, and the actual application connection separately. Passwords in the code are examples. Never use them in production or commit actual passwords to version history.

<a id="create-delete-user"></a>

## Create and drop users {#create-and-drop-users}

```sql
CREATE USER app_user IDENTIFIED BY 'App#Strong123' PASSWORD POLICY HIGH;

SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 WHERE NAME = 'APP_USER';
```

Verify the result includes `APP_USER`, `PWD_POLICY_LEVEL` is 2, and `VALID_BEFORE` contains an expiration date. For logical databases other than the default, grant `CONNECT` on the target database separately. The following example needs an existing `factory_a` and `SYS.sensor_log` in it.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

### Change a password {#change-a-password}

Check expiration dates and the accounts used by connection pools and scheduled jobs. Coordinate the change with deployment of application credentials. You can specify the new password and policy together.

```sql
ALTER USER app_user IDENTIFIED BY 'App#Changed456' PASSWORD POLICY HIGH;
```

After changing the password, verify sign-in and table access on a fresh connection. Check that scheduled jobs have stopped trying to connect with the old password.

### Retire an account {#retire-an-account}

Skip the example if you intend to keep the user. You cannot drop users who still own objects. Stop automatic reconnection by the application and review [active sessions](#drop-user-active-session), [table privileges](/dbms/operations/security/privileges/#checklist-diagnosis-privileges), and your plan for owned objects first.

```sql
DROP USER app_user;
```

Dropping an account also removes its directory and endpoint READ privileges. Even if you recreate it with the same name, review SQL object privileges and file access separately. Grant the required DFQ privileges again and verify them with the new account.

You cannot drop `SYS` or the account used by your current connection. To continue as another account in `machsql`, authenticate a new session with `CONNECT user/password;` or reconnect the client.

<a id="drop-user-active-session"></a>

### Drop a user with active sessions {#drop-a-user-with-active-sessions}

Dropping a user from another administrative session does not immediately terminate sessions already authenticated as that user. Existing sessions retain the username and internal ID saved at login, but the deleted user cannot establish new connections and no longer appears in `M$SYS_USERS`. Check active sessions and close application connections before dropping the user.

From Machbase 8.7.0, use [CURRENT_USER and SESSION_USER](/dbms/sql/functions/functions-full/#current-session-user) to inspect the user context of existing sessions.

<a id="policy-password"></a>

## Password policies {#password-policies}

| Policy | Main behavior |
|---|---|
| `NONE` | Default compatibility policy with no strength or expiration restrictions |
| `LOW` | Checks length and character composition |
| `HIGH` | LOW checks plus restrictions on recent password reuse and an expiration period |

LOW and HIGH require at least 10 characters. The case check depends on `ENABLE_CASE_SENSITIVE_PASSWORD`. HIGH sets `VALID_BEFORE` to 90 days from the time of assignment. The next example assigns HIGH to a new user and then changes it to LOW with a new password. Query the policy and expiration date at each step to compare them.

```sql
CREATE USER reader_user
  IDENTIFIED BY 'Reader#Strong123'
  PASSWORD POLICY HIGH;

ALTER USER reader_user
  IDENTIFIED BY 'Reader#Changed456'
  PASSWORD POLICY LOW;
```

Specify a new password together with the policy rather than changing the policy alone. Check the current policy and expiration date as follows.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;
```

`PWD_POLICY_LEVEL` is `0=NONE`, `1=LOW`, or `2=HIGH`. Use your production secret management mechanism instead of embedding passwords in applications. For full syntax, see [USER/AUTH Syntax](/dbms/sql/syntax/user-auth-syntax/#create-drop-alter-user).
