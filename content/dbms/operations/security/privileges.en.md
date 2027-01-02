---
type: dbms
title: "GRANT, REVOKE, and file access"
weight: 30
toc: true
description: "Check the database, target table, and file location separately. COPY needs different privileges for input and output."
aliases:
  - /dbms/security-access-control/privileges/
  - /dbms-9.0/security-access-control/privileges/
---

{{< dbms_since >}}

For example, the ingestion app in plant A needs `CONNECT` on the target logical database and `INSERT` on its sensor table. If the app checks the rows itself, also grant `SELECT` on that table. The following example assumes that the users and tables already exist.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

## Check privileges by task {#load-permissions}

{{< dbms_since "v9.0.0" >}}

If Standard Edition rejects `COPY`, identify whether the operation reads from a file or writes to one. The following table assumes the executing account has access to the target database.

| Task | SQL privileges to check | Server-side checks |
|---|---|---|
| `SELECT ... FROM READ(...)` | `READ` on the input location | Local file access or remote address and authentication method |
| `VALIDATE COPY`, `COPY ... FROM FILE` | `READ` on the input location and `INSERT` on the target table | Actual file and options the database server reads |
| `VALIDATE INSERT`, `INSERT ... SELECT` | Query privileges on the source and `INSERT` on the target. File access is also required for `READ` input. | Actual account and current database |
| `COPY (SELECT ...) TO FILE` | Read access to inputs plus direct `COPY` or stage `WRITE` | Write access for the server and storage |
| Convert between file formats | Input `READ` and the appropriate `COPY` or `WRITE` grant | Storage authentication and stage mode |

For example, to check a CSV in `/srv/dfq` before loading it into `SYS.ZZ_MAP`, grant the account [READ on the source directory and INSERT on the target](/dbms/files/read/operations/#load-access). Validation writes no data but requires the same right to insert. `COPY ON DIRECTORY` alone cannot authorize this input. See the [load validation exercise](/dbms/ingestion/validate-load/) and [export privileges](/dbms/files/export/operations/) for examples.

<a id="privileges"></a>

## Privilege model {#privilege-model}

| Scope | Privileges | Purpose |
|---|---|---|
| Active database | `CONNECT` | Connect and `USE` |
| Active database | `CREATE`, `DROP`, `ALTER` | Create, drop, and alter objects |
| Active database | `BACKUP` | Back up the database |
| Active database | `DDL` | Combined `CREATE` and `DROP` |
| Active database | `ALL` | `CONNECT`, `CREATE`, `DROP`, `ALTER`, `BACKUP` |
| Mounted database | `USAGE` | Browse a mounted database |
| Administrative database | `MOUNT` | `MOUNT DATABASE`, `UMOUNT DATABASE` |
| Table | `SELECT`, `INSERT`, `DELETE`, `UPDATE` | DML on a specific table |
| Table | `ALL` | Four table DML privileges |
| Server directory | [`READ ON DIRECTORY`](#dfq-file-reads) | Reading local files in that directory and its subdirectories with DFQ |
| Remote endpoint | [`READ ON ENDPOINT`](#dfq-file-reads) | Reading remote DFQ files via a permitted connection address and authentication source |
| Stage | [`READ` · `WRITE`](#stage-access) | List, read, create, move and delete entries at a named location |

Database `ALL` excludes table DML and `MOUNT`. Table `ALL` excludes database administration. A grant cannot enable DML that the table type does not support. For example, LOG tables do not support `UPDATE`. DFQ `READ` is outside `ALL`. Grant it separately on each directory, endpoint or stage.

<a id="grant-revoke"></a>

## GRANT / REVOKE {#grant--revoke}

```sql
GRANT privilege_list ON target TO user_name;
REVOKE privilege_list ON target FROM user_name;
```

The following grants allow a user to connect to `factory_a`, insert rows into `SYS.sensor_log`, and query them. Skip them if you already ran the grants above.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

The following statements revoke privileges. The first disables writes while retaining read access. Decide separately whether to run the second to revoke database connection privileges.

```sql
REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM app_user;
REVOKE CONNECT ON DATABASE factory_a FROM app_user;
```

Specify a table as `owner.table` in the current database or as `database.owner.table`. Database-wide grants of DML privileges such as `SELECT` are not supported.

Inspect current privilege records in `M$SYS_USER_ACCESS`. For granting and revoking DFQ privileges, see [DFQ file reads](#dfq-file-reads).

```sql
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

A record is database-scoped when `OWNER_NAME` and `TABLE_NAME` are `NULL`, and table-scoped when they have values. `PRIV` is a bitmask representing multiple privileges. Do not interpret a displayed number as a single privilege name or hardcode it in operational scripts.

<a id="database-privileges"></a>

## Database privileges {#database-privileges-2}

Creating a user alone does not grant access to a logical database. Explicitly grant `CONNECT` on the target database, then add only the required administrative privileges.

```sql
GRANT CONNECT ON DATABASE factory_a TO deploy_user;
GRANT DDL ON DATABASE factory_a TO deploy_user;
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

Default compatibility privilege records for new users are scoped to the default database, `MACHBASEDB`. They do not automatically extend to other logical databases.

<a id="select-insert-delete-update"></a>
<a id="database-privileges-select-insert-delete-update"></a>

### SELECT / INSERT / DELETE / UPDATE {#select--insert--delete--update}

Grant DML privileges on specific tables.

```sql
GRANT SELECT ON sys.sensor_log TO reader_user;
GRANT INSERT ON sys.sensor_log TO writer_user;
GRANT DELETE ON sys.device_config TO maint_user;
GRANT UPDATE ON sys.device_config TO maint_user;
```

Before granting `DELETE` or `UPDATE`, check the predicate restrictions for the target table type. TAG data changes require conditions on the tag and time. VOLATILE changes require a condition on the primary key.

<a id="create-drop"></a>
<a id="database-privileges-create-drop"></a>

### CREATE / DROP {#create--drop}

```sql
GRANT CREATE ON DATABASE factory_a TO deploy_user;
GRANT DROP ON DATABASE factory_a TO deploy_user;
```

`DROP` permits changes that can be difficult to recover from. Do not grant it to accounts used only for loading or querying. Object ownership alone does not grant access to another database.

<a id="database-privileges-alter"></a>

### ALTER {#alter}

```sql
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

`ALTER` can affect table structures and operational settings. Grant it only to deployment or operations accounts separate from application accounts. After a change, query the current settings and schema again.

<a id="database-privileges-backup"></a>

### BACKUP {#backup}

```sql
GRANT BACKUP ON DATABASE factory_a TO backup_user;
```

The Machbase server process's OS account also needs write access to the backup path and sufficient free space, separately from SQL privileges. Prefer a backup database user without additional DML or DDL privileges.

<a id="database-privileges-mount"></a>

### MOUNT {#mount}

```sql
GRANT MOUNT ON DATABASE MACHBASEDB TO recovery_user;
```

MOUNT/UMOUNT are administrative operations. `USAGE` to browse a mounted database and `SELECT` to read its tables are separate privileges. Follow [Backup, Restore, and Mount](/dbms/operations/admin/backup-restore-mount/) for actual recovery procedures.

<a id="privileges-ddl-all"></a>
<a id="database-privileges-privileges-ddl-all"></a>

### Combined DDL / ALL privileges {#combined-ddl-all-privileges}

```sql
-- CREATE + DROP
GRANT DDL ON DATABASE factory_a TO deploy_user;

-- CONNECT, CREATE, DROP, ALTER, and BACKUP on an active database
GRANT ALL ON DATABASE factory_a TO database_admin;

-- SELECT, INSERT, DELETE, and UPDATE on one table
GRANT ALL ON TABLE factory_a.sys.sensor_log TO table_admin;
```

Combined privileges are convenient but can make least-privilege review harder. Grant individual privileges to automation accounts where possible.

<a id="privileges-grant-exclude"></a>

## Default grants and exclusions {#default-grants-and-exclusions}

A new user has `CONNECT`, `CREATE`, and `DROP` on the default database `MACHBASEDB`. For a read-only account, SYS can revoke the default create and drop privileges with `REVOKE DDL ON DATABASE MACHBASEDB FROM app_user;`. Grant separate privileges on tables owned by other users. For other logical databases, specify the required scope as follows.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

Grant `ALTER`, `BACKUP`, `MOUNT`, `USAGE`, and DFQ `READ` separately and only where needed.

<a id="privileges-2"></a>

## Table privileges {#table-privileges}

Always manage table privileges together with their target objects.

```sql
GRANT SELECT ON TABLE factory_a.sys.sensor_log TO reader_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO ingest_user;

REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM ingest_user;
```

Dropping a table removes its privileges. Recreating it under the same name during recovery or deployment does not restore those grants. Grant the required privileges again and check `M$SYS_USER_ACCESS`.

<a id="checklist-diagnosis-privileges"></a>

## Privilege diagnostic checklist {#privilege-diagnostic-checklist}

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
- For DFQ privileges, check [the read result under the executing account](#verifying-dfq-privileges).

## Share a location through a stage {#stage-access}

PUT and GET recheck privileges during transfer. Revocation or switching to READ ONLY can interrupt a transfer. PUT checks again before publishing.

[Transfer local files with PUT and GET](/dbms/stage/transfer/)

[Personal storage](/dbms/stage/personal/) is private. [Internal grants and revocations](/dbms/stage/privileges/#share) apply across the instance.

> **Deletion risk.** With `WRITE` alone, a user who knows a file path can delete it. `ROLLBACK` cannot undo file changes.

{{< dbms_since "v9.0.0" >}} Standard Edition

To share daily files, have SYS [register the root once](/dbms/stage/manage/). Grant readers READ on the input stage and report writers WRITE on a separate output stage. Writers also need READ on the output to check their reports.

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

Check whether the SQL uses `@SYS.PLC_DATA/…` or a direct path. When revoking access, check [explicit stage grants](/dbms/reference/system-catalog/meta/#stage-grants) and the DIRECTORY and ENDPOINT grants below separately. [Pause writes or revoke a grant](/dbms/stage/privileges/#pause)

## DFQ file reads {#dfq-file-reads}

{{< dbms_since "v9.0.0" >}}

In Standard Edition, SYS grants DFQ privileges to a user of the current database. Check the user's `CONNECT` privilege on the database to be queried and the `READ` privilege on the location to be read. To let the same user query from another database, grant the privileges in that database too.

### Choose the target and grant the privileges {#choose-the-target-and-grant-the-privileges}

| Target to read | Privilege required | Additional checks |
|---|---|---|
| A server-local path or a `file://` URI | `READ ON DIRECTORY` | The actual absolute server directory containing the file, and the read permission of the server OS account |
| A public or anonymous remote file, or a pre-signed HTTPS URL | `READ ON ENDPOINT` with the authentication clause omitted | The actual scheme, host, and port |
| S3 objects signed with an AWS shared file profile | `READ ON ENDPOINT … PROFILE 'name'` | Resolved HTTP(S) address and profile used |
| An S3 object signed with server environment variable keys | `READ ON ENDPOINT … USING ENVIRONMENT` | The translated HTTP(S) address and whether the environment keys are used |
| FTP(S) read with a server .netrc account | `READ ON ENDPOINT … USING NETRC` | The actual FTP(S) address and the account corresponding to the host |

Once you have the files and `DFQ_REMOTE_LAB` account for the [exercise](/dbms/files/read/remote-read/), SYS can grant access to local and public HTTP files as follows.

```sql
GRANT READ ON DIRECTORY '/tmp/dfq-read-lab/files' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
```

For S3, use the connection address translated from the `s3://` string. In the virtual style, where the bucket is attached to the host, the host including the bucket is the privilege target. `PROFILE` and `USING ENVIRONMENT` on the same endpoint are separate privileges. An endpoint privilege's scope cannot be narrowed by appending a path or a wildcard, so set the range of files to expose on the remote server as well. See [the GRANT and REVOKE examples per authentication source](/dbms/files/read/operations/#endpoint-read-permissions).

### Access through views and revocation {#access-through-views-and-revocation}

For an ordinary user to query a view containing DFQ, grant both the `SELECT` on the view and the `READ` on the source. In a nested view too, the source file privileges are checked against the actual executing user. When a redirect is involved, privileges are needed for each address connected to, not only the final one.

The public HTTP privilege of the exercise above is revoked as follows.

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

A privilege granted with an authentication clause is revoked by naming the same clause and profile. The revocation applies from the next execution, and privileges are checked again when an already-prepared SQL statement is re-executed. To stop a query in progress, use [session cancellation](/dbms/files/read/operations/#remote-read-spool).

### Verifying DFQ privileges {#verifying-dfq-privileges}

`M$SYS_USER_ACCESS` shows database and table privileges. For DFQ, verify by connecting as the target user to the database where the privilege was granted and running the same READ.

1. Confirm that the expected rows are returned from the permitted path or URI. When a view is involved, query the view with the same executing account as well.
2. Revoke the privilege, re-run the same SQL, and confirm `ACCESS_DENIED`.
3. If access to an approved address fails, check the current database first. Then compare the host and port after URI translation, the actual authentication source and the redirect destination, in that order. For local paths, check the server's OS permissions too.

See [the DIRECTORY privilege syntax](/dbms/sql/syntax/user-auth-syntax/#server-directory-read-privilege) and [the ENDPOINT privilege syntax](/dbms/sql/syntax/user-auth-syntax/#read-on-endpoint).

## GRANT COPY / REVOKE COPY {#grant-copy--revoke-copy}

{{< dbms_since "v9.0.0" >}}

SYS grants an existing user **file output** privileges in the current database. Reading a table or view requires query privileges. READ input needs separate READ privileges. Prepared statements also recheck privileges on every execution.

DIRECTORY applies to the specified absolute directory and its subdirectories. ENDPOINT checks the HTTPS scheme, host, effective port, and authentication source. The default port is 443. Paths, queries, and host patterns are not accepted. Configure object key restrictions in the storage system.

The examples below cover input, output, and authentication methods. Choose only the statements for the location and task you use.

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

Revoke unneeded privileges using **the same conditions used in the grant**, as shown below.

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

[Export privileges and operations](/dbms/files/export/operations/)

## DDL and prior commits {#ddl-and-prior-commits}

{{< dbms_version_status "changed" "v9.0.0" >}}

A DDL permission error can occur after earlier DML commits. Verify privileges and repeat only missing work.

[Check the committed rows](/dbms/tables/transaction/transaction/#ddl90)

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[Backup and mount privileges](/dbms/backup/disk/#grants) · [S3 endpoint](/dbms/backup/s3/#endpoint) · [Stage](/dbms/backup/stage/) · [Table alias ownership](/dbms/backup/mount-table/)
