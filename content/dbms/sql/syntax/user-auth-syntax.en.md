---
type: dbms
title: Users and privileges with USER, AUTH KEY, and GRANT
weight: 200
toc: true
description: Distinguish account creation and authentication, database access, table privileges, and permissions for reading and exporting files.
aliases:
  - /dbms/reference/sql/syntax/user-auth-syntax/
  - /dbms-9.0/reference/sql/syntax/user-auth-syntax/
---

{{< dbms_since >}}

If a sensor collector can connect but cannot store readings, check privileges on the selected database and on the target table separately. For file input or output, also check access from the server handling the file.

| Task | Item to check |
|---|---|
| Log in with a new account | [Accounts and password policies](#create-user), [AUTH KEY](#auth-key) |
| Share a location by name | [GRANT READ, WRITE ON STAGE](/dbms/sql/syntax/stage-syntax/#grant) · [File privileges](/dbms/stage/privileges/#actions) |
| Write readings to another factory's database | `CONNECT` on the active database and [INSERT](#grant-revoke) on the target table |
| Load a file on the server | [Directory READ](#server-directory-read-privilege) and table `INSERT` |
| Query HTTP or S3 sources | [READ by endpoint and authentication method](#read-on-endpoint) |
| Save query results to a file | `SELECT` on the source and [COPY](#grant-copy--revoke-copy) on the destination |

Usernames, passwords, keys, and paths illustrate the syntax. Run only the statements you need to avoid creating the same object twice or immediately revoking a privilege you just granted.

---

<a id="create-drop-alter-user"></a>

## CREATE USER {#create-user}

{{< sql_syntax name="create-user" >}}

```text
create_user_stmt ::=
    'CREATE USER' user_name 'IDENTIFIED BY' password
    [ 'PASSWORD POLICY' ( 'NONE' | 'LOW' | 'HIGH' ) ]
    [ 'WITH AUTH KEY' '(' auth_key_spec ')' ]
  | 'CREATE USER' user_name 'WITH AUTH KEY' '(' auth_key_spec ')'

auth_key_spec ::=
    "key='" pem_public_key "',"
    "valid_before='" YYYY-MM-DD "',"
    "comment='" text "'"
```

Usernames are stored in uppercase. You can include `PASSWORD POLICY` only when setting a password. The first and third examples below are alternative ways to create `app_user`. To register just a public key on an existing account, see [Add an AUTH KEY](#add-an-auth-key).

```sql
-- Create a basic user
CREATE USER app_user IDENTIFIED BY 'App#1234';

-- Specify password policy
CREATE USER ops_user IDENTIFIED BY 'Ops@Strong1' PASSWORD POLICY HIGH;

-- Create with AUTH KEY (public-key authentication)
CREATE USER app_user IDENTIFIED BY 'App#1234'
WITH AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\nMFkw...(omitted)...==\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='initial key'
);
```

### Password policies {#password-policies}

| Policy | Description |
|------|------|
| `NONE` | No strength restrictions or expiration |
| `LOW` | At least 10 characters, including letters and special characters. Consecutive digits and keyboard patterns are restricted. |
| `HIGH` | LOW rules + no reuse of the last 24 passwords + automatic expiration after 90 days |

When `ENABLE_CASE_SENSITIVE_PASSWORD` enables case sensitivity, LOW and HIGH both require uppercase and lowercase letters. Check the [policy level and expiration date](/dbms/operations/security/account/#password-policies) after configuration.

---

## DROP USER {#drop-user}

```text
drop_user_stmt ::= 'DROP USER' user_name
```

The `SYS` user cannot be dropped. Dropping a user that still owns tables raises an error.

Dropping a user from another administrator session does not immediately
terminate existing sessions. New connections fail. Existing sessions retain
the user name and ID from login. See
[Account Management](/dbms/operations/security/account/#drop-user-active-session)
for procedures and [User Context Functions](/dbms/sql/functions/functions-full/#current-session-user)
for verification functions.

```sql
DROP USER old_user;
```

---

## ALTER USER {#alter-user}

```text
-- Change password
alter_user_pwd_stmt ::=
    'ALTER USER' user_name 'IDENTIFIED BY' new_password
    [ 'PASSWORD POLICY' ( 'NONE' | 'LOW' | 'HIGH' ) ]
```

Policy-only changes are not allowed. Always specify a new password when
changing the policy.

```sql
-- Change password
ALTER USER app_user IDENTIFIED BY 'NewPass#456';

-- Change password and policy together
ALTER USER app_user IDENTIFIED BY 'NewPass#456' PASSWORD POLICY HIGH;
```

---

## CONNECT {#connect}

```text
user_connect_stmt ::= 'CONNECT' user_name '/' password
```

Reconnect as another user without exiting the current tool. The command below assumes the original password. If you changed it above, use the new password. After reconnecting, check the [current user](/dbms/sql/functions/functions-full/#current-session-user) and [current database](/dbms/sql/syntax/database-syntax/#checking-the-current-database).

```sql
CONNECT app_user/App#1234;
```

---

<a id="grant-revoke"></a>

## GRANT / REVOKE {#grant--revoke}

{{< sql_syntax name="grant" >}}

{{< sql_syntax name="revoke" >}}

The following syntax applies to databases and tables. To query files, use the separate syntax for [directory READ](#server-directory-read-privilege) and [endpoint READ](#read-on-endpoint).

```text
grant_stmt  ::= 'GRANT'  priv_list 'ON' object_ref 'TO'   user_name
revoke_stmt ::= 'REVOKE' priv_list 'ON' object_ref 'FROM' user_name

priv_list  ::= priv_value ( ',' priv_value )*
object_ref ::= 'DATABASE' database_name
             | [ 'TABLE' ] [ [ database_name '.' ] owner_name '.' ] table_name
```

### Table privileges {#table-privileges}

```sql
-- Table DML privileges
GRANT SELECT ON sensor_log TO reader;
GRANT SELECT, INSERT ON sys.sensor_log TO writer;
GRANT ALL ON sys.sensor_log TO app_user;

-- Revoke privileges
REVOKE INSERT ON sys.sensor_log FROM writer;
REVOKE ALL ON sys.sensor_log FROM app_user;
```

Table privileges are `SELECT`, `INSERT`, `DELETE`, `UPDATE`, and `ALL`. Here `ALL` covers DML on that table.

### Database privileges (Machbase 8.5 and later) {#database-privileges-machbase-8-5-and-later}

```sql
-- DDL privileges (CREATE + DROP)
GRANT DDL ON DATABASE factory_a TO deploy_user;

-- Individual DDL privileges
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO create_user;
GRANT DROP   ON DATABASE factory_a TO drop_user;
GRANT ALTER  ON DATABASE factory_a TO ops_user;

-- Operational privileges
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT MOUNT  ON DATABASE MACHBASEDB TO mount_user;
GRANT USAGE  ON DATABASE factory_a_backup TO report_user;

-- CONNECT, CREATE, DROP, ALTER, and BACKUP for the active database
GRANT ALL ON DATABASE factory_a TO admin_user;

-- Revoke privileges
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

On an active database, `DDL` combines `CREATE` and `DROP`. `ALL` includes `CONNECT`, `CREATE`, `DROP`, `ALTER`, and `BACKUP`. Check `MOUNT` for mount operations and `USAGE` for querying a mounted database separately.

### Operations requiring database privileges {#operations-requiring-database-privileges}

| Operation | Required privilege |
|------|------------|
| Create TABLE, VIEW, INDEX, ROLLUP, TABLESPACE, or RETENTION objects | `CREATE` or `DDL` |
| Drop the objects above | `DROP` or `DDL` |
| ALTER SYSTEM | `ALTER` |
| BACKUP DATABASE | `BACKUP` |
| MOUNT/UMOUNT DATABASE | `MOUNT` |

### Default privileges for new users {#default-privileges-for-new-users}

New users receive `CONNECT`, `CREATE`, and `DROP` on the default database `MACHBASEDB`.
Grant table DML privileges separately to access another user's tables.
CONNECT on other logical databases, administrative privileges, and DFQ `READ` privileges also require separate grants.

---

<a id="auth-key"></a>

## AUTH KEY management {#auth-key-management}

{{< dbms_since "v8.5.0" >}} Supported in Cluster Edition.

{{< dbms_since "v8.5.3" >}} Supported in Standard Edition.

An AUTH KEY is the public key registered for logins that sign a server challenge. Supply only the public key at `key=` below. The client performing authentication keeps the private key file.

Check the user and key ID in the [list of registered keys](#list-auth-key-entries) before substituting the example ID 3. Confirm a separate connection with the new key, then deactivate the old one and delete it when no longer needed. See [Key rotation](/dbms/operations/security/authentication-auth-key/#key-rotation).

### Supported algorithms {#supported-algorithms}

| Algorithm | Supported parameters | Signature schemes |
|---------|-------------|----------|
| ECDSA | P-256, P-384, P-521 | ECDSA |
| RSA | 2048, 3072, 4096 bits | RSA_PKCS1_V15, RSA_PSS |

### Generate key files (openssl) {#generate-key-files-openssl}

Choose just one of the two methods. Run it in a directory with no files of the same name so that existing keys remain intact. The last line shows an ECDSA public key example. If you chose RSA, change the public key path accordingly.

```bash
# Generate an ECDSA P-256 key
openssl ecparam -name prime256v1 -genkey -noout -out app_user.key
openssl ec -in app_user.key -pubout -out app_user.pub
chmod 600 app_user.key

# Generate an RSA 2048-bit key
openssl genrsa -out app_user_rsa.key 2048
openssl rsa -in app_user_rsa.key -pubout -out app_user_rsa.pub
chmod 600 app_user_rsa.key

# Convert PEM to inline SQL (newlines to \n)
awk '{printf "%s\\n", $0}' app_user.pub
```

### Add an AUTH KEY {#add-an-auth-key}

```text
alter_user_add_auth_key_stmt ::=
    'ALTER USER' user_name 'ADD AUTH KEY' '(' auth_key_spec ')'

auth_key_spec ::=
    "key='" pem_public_key "',"
    "valid_before='" YYYY-MM-DD "',"
    "comment='" text "'"
```

```sql
ALTER USER app_user ADD AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\nMFkw...(omitted)...==\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='primary key'
);
```

Added keys are immediately registered as active (`ACTIVATED=1`).

### Activate / deactivate an AUTH KEY {#activate-deactivate-an-auth-key}

```text
alter_user_activate_key_stmt   ::= 'ALTER USER' user_name 'ACTIVATE AUTH KEY ID'   key_id
alter_user_deactivate_key_stmt ::= 'ALTER USER' user_name 'DEACTIVATE AUTH KEY ID' key_id
```

```sql
ALTER USER app_user DEACTIVATE AUTH KEY ID 3;
ALTER USER app_user ACTIVATE AUTH KEY ID 3;
```

### Change AUTH KEY validity {#change-auth-key-validity}

```text
alter_user_alter_key_stmt ::=
    'ALTER USER' user_name 'ALTER AUTH KEY ID' key_id
    "VALID_BEFORE='" YYYY-MM-DD "'"
```

```sql
ALTER USER app_user ALTER AUTH KEY ID 3 VALID_BEFORE='2048-06-30';
```

### Delete an AUTH KEY {#delete-an-auth-key}

```text
alter_user_drop_key_stmt ::=
    'ALTER USER' user_name 'DROP AUTH KEY ID' key_id
```

```sql
ALTER USER app_user DROP AUTH KEY ID 3;
```

### List AUTH KEY entries {#list-auth-key-entries}

```sql
SELECT key_id, user_name, key_algo, key_param, activated, valid_before, comment
  FROM V$USER_AUTH_KEYS
 WHERE user_name = 'APP_USER'
 ORDER BY key_id;
```

The main columns of `V$USER_AUTH_KEYS` are `KEY_ID`, `USER_NAME`, `KEY_ALGO`, `KEY_PARAM`, `ACTIVATED`, `VALID_AFTER`, `VALID_BEFORE`, `COMMENT`, and `PUBKEY`.

---

## Related documentation {#related-documentation}

- [User Management Guide](/dbms/operations/security/account/) – Operational procedures and examples
- [System/Session Management Syntax](/dbms/sql/syntax/system-session-alter-syntax/) – ALTER SYSTEM and ALTER SESSION

## Server directory READ privilege {#server-directory-read-privilege}

{{< dbms_since "v9.0.0" >}}

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

SYS lets an existing user in the current database read regular files under the specified absolute path. The server's OS account must also have read access. For a VIEW, permissions are checked for the executing user. Revocation applies to the next execution and newly opened files. Queries already in progress may continue. See [Path, multiple-file, and platform restrictions](/dbms/files/read/operations/).

## Remote ENDPOINT READ privilege {#read-on-endpoint}

{{< dbms_since "v9.0.0" >}}

```text
GRANT READ ON ENDPOINT 'scheme://host[:port]'
    [PROFILE 'profile_name' | USING ENVIRONMENT | USING NETRC] TO user_name

REVOKE READ ON ENDPOINT 'scheme://host[:port]'
    [PROFILE 'profile_name' | USING ENVIRONMENT | USING NETRC] FROM user_name
```

SYS permits an existing user of the currently active, writable database, binding the remote address
and the authentication source together.
Omitting the authentication clause permits requests with no server credentials. For S3, name in the
privilege the actual HTTP(S) address that `s3://` was translated into. An omitted port applies that
scheme's default port.
State the scheme, host, and port, and do not include a path, query, fragment, or account
information.
When revoking, name the kind of authentication and the profile used in the grant.

When a view is queried, the executing user's privileges are checked. Privileges apply to the current
database, and after a revocation even a prepared SQL statement is checked again on its next
execution.

See [the examples per authentication source and the view execution privileges](/dbms/files/read/operations/#endpoint-read-permissions).

## GRANT COPY / REVOKE COPY {#grant-copy--revoke-copy}

{{< dbms_since "v9.0.0" >}}

For direct paths, SYS grants COPY to a user in the current database. For a stage destination, use [WRITE ON STAGE](/dbms/sql/syntax/stage-syntax/#grant). Table and view inputs require query privileges. READ sources need their own READ grant. Each execution checks the grant again, even for prepared statements.

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;

REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

[Privileges and operations](/dbms/files/export/operations/)

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[Backup and mount privileges](/dbms/backup/disk/#grants) · [S3 endpoint](/dbms/backup/s3/#endpoint) · [Stage](/dbms/backup/stage/) · [Table alias ownership](/dbms/backup/mount-table/)
