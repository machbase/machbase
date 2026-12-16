---
type: docs
title: '18.3 Privilege Management'
weight: 160
toc: true
aliases:
  - /dbms-9.0/security-access-control/privileges/
---

{{< dbms_since >}}

Machbase separates administrative privileges scoped to active databases from DML privileges
on specific tables. Users need both `CONNECT` on the database and the privileges required
for the target operation.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

<a id="privileges"></a>

## Privilege model

| Scope | Privilege | Purpose |
|---|---|---|
| Active database | `CONNECT` | Connect and `USE` |
| Active database | `CREATE`, `DROP`, `ALTER` | Create, drop, and alter objects |
| Active database | `BACKUP` | Back up the database |
| Active database | `DDL` | Combined `CREATE` and `DROP` |
| Active database | `ALL` | `CONNECT`, `CREATE`, `DROP`, `ALTER`, `BACKUP` |
| Mounted database | `USAGE` | Browse a mounted database |
| Administrative database | `MOUNT` | `MOUNT DATABASE`, `UMOUNT DATABASE` |
| Table | `SELECT`, `INSERT`, `DELETE`, `UPDATE` | DML on a specific table |
| Table | `ALL` | All four table DML privileges |
| Server directory | [`READ ON DIRECTORY`](#dfq-file-reads) | Reading local files in that directory and its subdirectories with DFQ |
| Remote endpoint | [`READ ON ENDPOINT`](#dfq-file-reads) | Reading remote DFQ files via a permitted connection address and authentication source |

Database `ALL` does not include table DML or `MOUNT`. Table `ALL` does not include database
administration. A privilege does not enable DML unsupported by the table type; for example,
LOG tables do not support `UPDATE`.

<a id="grant-revoke"></a>

## GRANT / REVOKE

```sql
GRANT privilege_list ON target TO user_name;
REVOKE privilege_list ON target FROM user_name;
```

The following example grants database access and read/write access to one table.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;

REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM app_user;
REVOKE CONNECT ON DATABASE factory_a FROM app_user;
```

Specify a table as `owner.table` in the current database or as `database.owner.table`.
Database-wide grants of DML privileges such as `SELECT` are not supported.

Inspect current privilege records in `M$SYS_USER_ACCESS`.
For granting and revoking DFQ privileges, see [DFQ file reads](#dfq-file-reads).

```sql
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

A record is database-scoped when `OWNER_NAME` and `TABLE_NAME` are `NULL`, and table-scoped
when they have values. `PRIV` is a bitmask representing multiple privileges. Do not interpret
a displayed number as a single privilege name or hardcode it in operational scripts.

<a id="database-privileges"></a>

## Database privileges

Creating a user alone does not grant access to a logical database. Explicitly grant `CONNECT`
on the target database, then add only the required administrative privileges.

```sql
GRANT CONNECT ON DATABASE factory_a TO deploy_user;
GRANT DDL ON DATABASE factory_a TO deploy_user;
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

Default compatibility privilege records for new users are scoped to the default database,
`MACHBASEDB`. They do not automatically extend to other logical databases.

<a id="select-insert-delete-update"></a>
<a id="database-privileges-select-insert-delete-update"></a>

### SELECT / INSERT / DELETE / UPDATE

Grant DML privileges on specific tables.

```sql
GRANT SELECT ON sys.sensor_log TO reader_user;
GRANT INSERT ON sys.sensor_log TO writer_user;
GRANT DELETE ON sys.device_config TO maint_user;
GRANT UPDATE ON sys.device_config TO maint_user;
```

Before granting `DELETE` or `UPDATE`, check the target table type's predicate restrictions.
TAG data changes require tag and time predicates; VOLATILE changes require primary-key predicates.

<a id="create-drop"></a>
<a id="database-privileges-create-drop"></a>

### CREATE / DROP

```sql
GRANT CREATE ON DATABASE factory_a TO deploy_user;
GRANT DROP ON DATABASE factory_a TO deploy_user;
```

`DROP` permits changes that can be difficult to recover from. Do not grant it to accounts
used only for loading or querying. Object ownership alone does not grant access to another database.

<a id="database-privileges-alter"></a>

### ALTER

```sql
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

`ALTER` can affect table structures and operational settings. Grant it only to deployment
or operations accounts separate from application accounts. After a change, query the current
settings and schema again.

<a id="database-privileges-backup"></a>

### BACKUP

```sql
GRANT BACKUP ON DATABASE factory_a TO backup_user;
```

The Machbase server process's OS account also needs write access to the backup path and
sufficient free space, separately from SQL privileges. Prefer a backup database user without
additional DML or DDL privileges.

<a id="database-privileges-mount"></a>

### MOUNT

```sql
GRANT MOUNT ON DATABASE MACHBASEDB TO recovery_user;
```

MOUNT/UMOUNT are administrative operations. `USAGE` to browse a mounted database and `SELECT`
to read its tables are separate privileges. Follow
[Backup, Restore, and Mount](/dbms/operations-configuration-recovery/backup-restore-mount/)
for actual recovery procedures.

<a id="privileges-ddl-all"></a>
<a id="database-privileges-privileges-ddl-all"></a>

### Combined DDL / ALL privileges

```sql
-- CREATE + DROP
GRANT DDL ON DATABASE factory_a TO deploy_user;

-- CONNECT, CREATE, DROP, ALTER, and BACKUP on an active database
GRANT ALL ON DATABASE factory_a TO database_admin;

-- SELECT, INSERT, DELETE, and UPDATE on one table
GRANT ALL ON TABLE factory_a.sys.sensor_log TO table_admin;
```

Combined privileges are convenient but can make least-privilege review harder. Grant individual
privileges to automation accounts where possible.

<a id="privileges-grant-exclude"></a>

## Default grants and exclusions

A user created with `CREATE USER` has default compatibility privilege records for `MACHBASEDB`.
For logical databases, explicitly define the required scope as follows.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

Grant `ALTER`, `BACKUP`, `MOUNT`, `USAGE`, and privileges on other logical databases separately
after reviewing the account's role.

<a id="privileges-2"></a>

## Table privileges

Always manage table privileges together with their target objects.

```sql
GRANT SELECT ON TABLE factory_a.sys.sensor_log TO reader_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO ingest_user;

REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM ingest_user;
```

Dropping a table removes its existing grants. A new object with the same name does not inherit
them. Regrant the required privileges and verify them in `M$SYS_USER_ACCESS`.

<a id="checklist-diagnosis-privileges"></a>

## Privilege diagnostic checklist

Review users and privileges in the following order.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;

SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 ORDER BY USER_NAME, DB_NAME, OWNER_NAME, TABLE_NAME;
```

- Check for unused accounts.
- Ensure read-only accounts have no write, DDL, or administrative privileges.
- `REVOKE` temporary privileges when the approved period ends, then query the results again.
- Before dropping a user, check owned objects and active sessions.
- Validate audit tools that decode numeric `PRIV` values against the privilege definitions for the deployed version.
- For DFQ privileges, check [the read result under the executing account](#dfq-privilege-verification).

<a id="dfq-file-reads"></a>

## DFQ File Reads

{{< dbms_since "v9.0.0" >}}

In Standard Edition, SYS grants DFQ privileges to a user of the current database.
Check the user's `CONNECT` privilege on the database to be queried and the `READ` privilege on the
location to be read.
To let the same user query from another database, grant the privileges in that database too.

### Choose the Target and Grant the Privileges

| Target to read | Privilege required | What to check alongside |
|---|---|---|
| A server-local path or a `file://` URI | `READ ON DIRECTORY` | The actual absolute server directory containing the file, and the read permission of the server OS account |
| A public or anonymous remote file, or a pre-signed HTTPS URL | `READ ON ENDPOINT` with the authentication clause omitted | The actual scheme, host, and port |
| An S3 object signed with an AWS shared-file profile | `READ ON ENDPOINT … PROFILE 'name'` | The translated HTTP(S) address and the profile used |
| An S3 object signed with server environment variable keys | `READ ON ENDPOINT … USING ENVIRONMENT` | The translated HTTP(S) address and whether the environment keys are used |
| FTP(S) read with a server .netrc account | `READ ON ENDPOINT … USING NETRC` | The actual FTP(S) address and the account corresponding to the host |

With the files of [the exercise in 12.12](/dbms/dfq/remote-read/) and the `DFQ_REMOTE_LAB`
account prepared, SYS permits a local file and a public HTTP file as follows.

```sql
GRANT READ ON DIRECTORY '/tmp/dfq-read-lab/files' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
```

For S3, use the connection address translated from the `s3://` string. In the virtual style, where the
bucket is attached to the host, the host including the bucket is the privilege target. `PROFILE` and
`USING ENVIRONMENT` on the same endpoint are separate privileges. An endpoint privilege's scope cannot
be narrowed by appending a path or a wildcard, so set the range of files to expose on the remote
server as well.
See [the GRANT and REVOKE examples per authentication source](/dbms/dfq/operations/#endpoint-read-permissions).

### Using a View, and Revoking Privileges

For an ordinary user to query a view containing DFQ, grant both the `SELECT` on the view and the
`READ` on the source. In a nested view too, the source file privileges are checked against the actual
executing user.
When a redirect is involved, privileges are needed for each address connected to, not only the final
one.

The public HTTP privilege of the exercise above is revoked as follows.

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

A privilege granted with an authentication clause is revoked by naming the same clause and profile.
The revocation applies from the next execution, and privileges are checked again when an
already-prepared SQL statement is re-executed.
To stop a query in progress, use [session cancellation](/dbms/dfq/operations/#remote-read-spool).

### Verifying DFQ Privileges {#dfq-privilege-verification}

`M$SYS_USER_ACCESS` shows database and table privileges. For DFQ, verify by connecting as the target
user to the database where the privilege was granted and running the same READ.

1. Confirm that the expected rows are returned from the permitted path or URI. When a view is
   involved, query the view with the same executing account as well.
2. Revoke the privilege, re-run the same SQL, and confirm `ACCESS_DENIED`.
3. If an approved address is denied, compare in this order: the current database, the host and port
   after URI translation, the actual authentication source, and the redirect destination. For a local
   path, check the server OS permissions too.

See [the DIRECTORY privilege syntax](/dbms/reference/sql/syntax/user-auth-syntax/#read-on-directory)
and [the ENDPOINT privilege syntax](/dbms/reference/sql/syntax/user-auth-syntax/#read-on-endpoint).

## GRANT COPY / REVOKE COPY

{{< dbms_since "v9.0.0" >}}

In the current database, SYS grants COPY on the destination to an existing user. Table and view inputs require query privileges. READ sources need their own READ grant. Each execution checks the grant again, even for prepared statements.

DIRECTORY covers the absolute directory and its descendants. ENDPOINT matches the HTTPS scheme, host, effective port and credential source. The default port is 443. Omit paths, queries and host patterns. Enforce object key restrictions at the storage service.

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

[13.11 Privileges and operations](/dbms/dfe/operations/)

## DDL and prior commits

{{< dbms_version_status "changed" "v9.0.0" >}}

A DDL permission error can occur after earlier DML commits. Verify privileges and repeat only
missing work.

[Check the committed rows](../../rdb-table-usage/transaction/#ddl90)
