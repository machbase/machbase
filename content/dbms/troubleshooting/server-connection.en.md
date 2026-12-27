---
type: dbms
title: "Server startup and connection failures"
weight: 20
toc: true
description: "Identify whether startup, connection establishment, or user authentication failed."
aliases:
  - /dbms-9.0/troubleshooting/server-connection/
---

{{< dbms_since >}}

| Symptom | Where to check |
|---|---|
| No response even on the server host | [Startup status and server logs](#start-server) |
| Local connections work but remote connections are refused or time out. | [Connection address, port and listener settings](#connection) |
| The server returns a user or authentication error. | [Authentication mode and account status](#failure-authentication) |
| Missing final response, connection reset or slow close | [Check TCP close behavior](#tcp-close) |
| Login succeeds, but queries are denied. | [Object privileges](/dbms/operations/security/privileges/), [Express error 3038](/dbms/troubleshooting/express-3038/) |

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
4. Whether the license reported by `machadmin -f` and the [active edition](/dbms/operations/license/) are what you expect
5. Why an earlier process or lock file remains.

Avoid forced termination or lock-file deletion without understanding the cause. If normal shutdown is impossible, preserve logs and process state, then follow an approved recovery procedure.

### Startup fails after a TRANSACTION buffer change {#tx-buffer-recovery}

1. Check the startup log for `TX_TABLE_BUFFER_SIZE` or an out-of-memory error.
2. Check the [shared buffer setting](/dbms/reference/configuration/configuration/#tx-table-buffer-size) in `$MACHBASE_HOME/conf/machbase.conf`.
   The minimum is `1M`. The server rejects `0`. Replace `32MB` with `32M`.
3. If memory is scarce, lower the value to a size that worked previously. Removing the line restores the 128 MiB default.
4. Start the server with the existing database. Check the value in `V$PROPERTY` and `shared_buffers` in the startup log.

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

Check that the listener address in `V$PROPERTY` matches the interface used by the client. Compare open sessions in `V$SESSION` with the connection pool size. If you change listener settings, restart during a maintenance window and test both local administration and authorized remote applications. Review [access control](/dbms/operations/security/access-control/) settings alongside firewall policy.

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

Verify that the private-key file exists, is readable by the client process, matches the server's public key, and is active and valid. Do not use unsupported syntax such as account unlocking or `CREATE AUTH KEY`. Follow [AUTH KEY Authentication](/dbms/operations/security/authentication-auth-key/) for registration and rotation.

## Troubleshoot TCP connection close {#tcp-close}

Compare client and server logs to see when the client read the last row and when the server closed the connection.
[`TCP_LINGER_TIMEOUT`](/dbms/reference/configuration/configuration/#tcp-linger-timeout) applies only when the server closes TCP.

| Symptom | Checks and actions |
|---|---|
| `Connection reset by peer` | Check for an immediate server close or a disconnect by a network device. If an immediate server close discarded pending data, test `-1` or a short positive timeout. |
| Missing final response | Check whether the application disconnected early. Read all rows and diagnostics before closing the result and then the connection. |
| Slow session cleanup | Check whether the client stopped reading responses. Reduce a positive timeout if the wait is too long. |
| Delays during a query | Check the server and client versions and the TCP path. See [how `TCP_NODELAY` works](/dbms/connect/concepts-common/#tcp-transfer). Increasing the close timeout has no effect during a query. |
| Startup fails after a change | Check the startup log for a property error. Set an integer from `-1` to `60` in `machbase.conf` or remove the line, then start the server. |

## After connectivity returns {#after-connectivity-returns}

Open a **new connection** with the same address and authentication method as the failing application. Verify the target database and the results of the application query. A successful administrator connection alone cannot confirm recovery. For intermittent failures, compare [connection counts and running statements](/dbms/operations/admin/diagnosis-observability/#execution-session) with the state just before the incident.
