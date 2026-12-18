---
type: dbms-v2
title: "Server startup and connection failures"
weight: 20
toc: true
description: "Identify whether startup, connection establishment, or user authentication failed."
original: /dbms/troubleshooting/server-connection/
---

{{< dbms_since >}}

| Symptom | Where to check |
|---|---|
| No response even on the server host | [Startup status and server logs](#start-server) |
| Local connections work but remote connections are refused or time out. | [Connection address, port and listener settings](#connection) |
| The server returns a user or authentication error. | [Authentication mode and account status](#failure-authentication) |
| Login succeeds, but queries are denied. | [Object privileges](/dbms-v2/operations/security/privileges/), [Express error 3038](/dbms-v2/troubleshooting/express-3038/) |

Port 5656 in the commands below is an example. If several databases run on the same host, first check the `MACHBASE_HOME` used by the service and the actual `PORT_NO`.

<a id="start-server"></a>

## The server does not start {#the-server-does-not-start}

```bash
machadmin -e
tail -100 "$MACHBASE_HOME/trc/machbase.trc"
```

If the server is already running, go to [Connection test](#connection) without starting a second copy. If startup failed, find the first failure and preceding warnings in the log and compare them with the following checks.

1. Whether another process uses the configured port.
2. Whether the Machbase server's OS account can read and write installation, data, and log paths.
3. Whether the file system has sufficient space and inodes.
4. Whether the license reported by `machadmin -f` and the [active edition](/dbms-v2/operations/license/) are what you expect
5. Why an earlier process or lock file remains.

Avoid forced termination or lock-file deletion without understanding the cause. If normal shutdown is impossible, preserve logs and process state, then follow an approved recovery procedure.

<a id="connection"></a>

## A connection cannot be established {#a-connection-cannot-be-established}

First test a local connection on the server host. If the server listens on a specific interface, use that address in place of `127.0.0.1`. Substitute the account and authentication method you actually use.

```bash
machadmin -e
machsql -s 127.0.0.1 -P 5656 -u app_user
```

For password authentication, machsql prompts you for the password if you omit `-p`. Confirm you are connecting to the same instance. If only remote access fails, check the following.

- The address and port used by the client
- Current `GRANT_REMOTE_ACCESS` and `BIND_IP_ADDRESS` values
- OS and cloud firewalls and the intermediate network path
- Whether `MAX_SESSION_COUNT` has been reached and sessions remain unclosed

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS', 'MAX_SESSION_COUNT');

SELECT ID, USER_NAME, CLOSED
  FROM V$SESSION
 ORDER BY ID;
```

Check that the listener address in `V$PROPERTY` matches the interface used by the client. Compare open sessions in `V$SESSION` with the connection pool size. If you change listener settings, restart during a maintenance window and test both local administration and authorized remote applications. Review [access control](/dbms-v2/operations/security/access-control/) settings alongside firewall policy.

<a id="failure-authentication"></a>

## Authentication fails {#authentication-fails}

First check the authentication mode selected for the connection. `AUTH_MODE` is a client connection option, not a server `V$PROPERTY` setting.

For password authentication, check the username, password policy, and expiration date.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 WHERE NAME = 'APP_USER';
```

For AUTH KEY authentication, inspect registered keys and client options.

```sql
SELECT KEY_ID, USER_NAME, KEY_ALGO, KEY_PARAM, ACTIVATED, VALID_BEFORE
  FROM V$USER_AUTH_KEYS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY KEY_ID;
```

```bash
machsql -s 127.0.0.1 -P 5656 -u app_user \
  -c "AUTH_MODE=CHALLENGE" \
  -K /secure/path/app_user.key
```

Verify that the private-key file exists, is readable by the client process, matches the server's public key, and is active and valid. Do not use unsupported syntax such as account unlocking or `CREATE AUTH KEY`. Follow [AUTH KEY Authentication](/dbms-v2/operations/security/authentication-auth-key/) for registration and rotation.

## After connectivity returns {#after-connectivity-returns}

Open a **new connection** with the same address and authentication method as the failing application. Verify the target database and the results of the application query. A successful administrator connection alone cannot confirm recovery. For intermittent failures, compare [connection counts and running statements](/dbms-v2/operations/admin/diagnosis-observability/#execution-session) with the state just before the incident.
