---
type: dbms
title: "Privileges by task"
weight: 70
toc: true
description: "Grant connection, schema change, insert, and query privileges only on the resources each task requires."
aliases:
  - /dbms-9.0/reference/support-scope-constraints/privileges/
---

If you can open a file from factory A but cannot load it, check the account reading the file and the owner of the target table separately. Even a check with `VALIDATE` verifies the privileges needed for the actual load. See [Local file load privileges](/dbms/files/read/operations/#load-access) and [Accounts and privileges](/dbms/operations/security/).

{{< dbms_since >}}

## How to investigate a privilege error {#how-to-investigate-a-privilege-error}

1. Verify the server, database and **user account** the application connected with. In Standard 8.7 and later, you can [check the current database](/dbms/sql/syntax/database-syntax/#checking-the-current-database).
2. Access to a database is separate from privileges to query or modify another user’s tables. For example, `factory_a.sys.sensor_log` refers to `sensor_log` owned by `SYS` in the `factory_a` database.
3. Verify that the operation itself is supported in the [table support matrix](/dbms/reference/support-scope-constraints/table-types-type/). Additional privileges cannot enable an ordinary `UPDATE` on LOG.
4. For operations involving files, distinguish [read and write directions](#file-actions) below.

## Database privileges {#database-privileges}

You can connect to an active database or select it with `USE`. Grant the `MOUNT` privilege on `MACHBASEDB` to an account that attaches backups. To read an already mounted backup, grant `USAGE` on that database and `SELECT` on the target table. A [mounted backup](/dbms/reference/support-scope-constraints/backup-mount/#image-type) is read-only. You cannot switch to it with `USE` or write to it.

| Privileges | Allowed Operations | Granted by default |
|------|-------------|:--------:|
| `CONNECT` | Connect to an active database, select it with `USE` and browse objects. | O (MACHBASEDB compatibility) |
| `CREATE` | Create tables, views, indexes, rollups, tablespaces, and retention policies | O |
| `DROP` | Drop tables, views, indexes, rollups, tablespaces, and retention policies | O |
| `ALTER` | Change table structure and execute `ALTER SYSTEM` | X |
| `BACKUP` | Execute `BACKUP DATABASE` | X |
| `MOUNT` | Execute `MOUNT DATABASE` / `UMOUNT DATABASE` | X |
| `USAGE` | Browse a mounted database. | X |
| `DDL` | CREATE + DROP (composite privilege) | — |
| `ALL` | Grant CONNECT, CREATE, DROP, ALTER, and BACKUP together | — |

> An O under “Granted by default” marks a compatibility privilege on `MACHBASEDB` that users created with `CREATE USER` receive by default.
> Grant privileges on other logical databases separately.

`DDL` groups `CREATE` and `DROP`. Adding a column requires a separate `ALTER` privilege. Database-level `ALL` still excludes DML privileges to read or write another user’s tables, `MOUNT`, `USAGE` and file access.

## Table privileges {#table-privileges}

Table privileges control DML on a specific table.

| Privileges | Allowed Operations |
|------|-------------|
| `SELECT` | SELECT from the table |
| `INSERT` | INSERT into the table |
| `DELETE` | DELETE from the table |
| `UPDATE` | UPDATE the table |
| `ALL` | Combines `SELECT`, `INSERT`, `DELETE` and `UPDATE`. |

## DFQ read privileges {#dfq-read-privileges}

{{< dbms_since "v9.0.0" >}}

| Privileges | Allowed Operations |
|---|---|
| `READ ON DIRECTORY` | Read local files in the specified server directory and its subdirectories. |
| `READ ON ENDPOINT` | Read remote files when both the connection address and authentication source match. |
| `READ ON STAGE` | List files and read schemas and data in a stage |
| `WRITE ON STAGE` | Create or delete files and empty directories. [Moves and recursive deletion](/dbms/stage/privileges/#changes) also require READ. |

In Standard Edition, privileges are granted per current database and per user. Reading through a view applies the executing user's READ privileges as well. For the granting, revoking, and verification procedures, see [DFQ file reads](/dbms/operations/security/privileges/#dfq-file-reads).

### Privileges for file operations {#file-actions}

In 9.0 Standard, input files require `READ`. For output, grant `COPY` on the direct location or `WRITE` on the [stage](/dbms/stage/privileges/#actions). These grants are independent.

| Task | Check on input | Check on output |
|---|---|---|
| Read a file for a query only | `READ` on the input location | Return results to the client. |
| `VALIDATE COPY` or `COPY ... FROM FILE` | `READ` on the input location | `INSERT` on the target table |
| `VALIDATE INSERT` or `INSERT ... SELECT` | `SELECT` on the source table or `READ` on the file | `INSERT` on the target table |
| Save query results with `COPY ... TO FILE`. | `SELECT` on the source table | Direct `COPY` or stage `WRITE` |
| Convert one file into another | `READ` on the source location | Direct `COPY` or stage `WRITE` |

For local files, the database server process also needs the appropriate read or write permissions. For remote addresses, check the actual scheme, host, port and authentication method. See [Directory and endpoint output privileges](/dbms/sql/syntax/user-auth-syntax/#grant-copy--revoke-copy) and the [load validation exercise](/dbms/ingestion/validate-load/).

## GRANT / REVOKE syntax {#grant-revoke-syntax}

The commands below serve different purposes for different accounts. They require an existing database, users and table. `GRANT CONNECT ON DATABASE factory_a` grants a privilege and leaves the issuing session in its current database. `sys.sensor_data` identifies a table in the **current database**. Run only the statements you need in the correct database.

```sql
-- Grant database privileges
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO app_user;
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT ALL ON DATABASE factory_a TO admin_user;

-- Grant table privileges
GRANT SELECT ON sys.sensor_data TO reader_user;
GRANT INSERT ON sys.sensor_data TO writer_user;

```

Use the following statements only to revoke privileges. Check the database, target table and user first.

```sql
-- Revoke privileges
REVOKE SELECT ON sys.sensor_data FROM reader_user;
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

## Privileges for common operations {#privileges-for-common-operations}

| Task | Privilege Scope | Required Privilege |
|------|-------------|---------|
| `CREATE TABLE` | Database | CREATE |
| `DROP TABLE` | Database | DROP |
| `ALTER TABLE` | Database | ALTER |
| `BACKUP DATABASE` | Database | BACKUP |
| `MOUNT DATABASE` | Database | MOUNT |
| Table SELECT | Table | SELECT |
| Table INSERT | Table | INSERT |
| Table UPDATE | Table | UPDATE |
| Table DELETE | Table | DELETE |
| Local file READ | Server directory | READ ON DIRECTORY and server OS read access |
| Remote file READ | Remote endpoint | READ ON ENDPOINT and the corresponding authentication source |

## Checking privileges {#checking-privileges}

```sql
SELECT NAME, USER_ID FROM M$SYS_USERS ORDER BY USER_ID;

-- The privilege records of databases and tables
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

The second query above targets `APP_USER`. To check the example account `reader_user`, change the predicate to `READER_USER`. Match the target using `DB_NAME`, `OWNER_NAME` and `TABLE_NAME`. SYS can see all privilege records. Ordinary users see their own records. To verify file read privileges, [run READ as the target account](/dbms/operations/security/privileges/#verifying-dfq-privileges).

## Detailed reference {#detailed-reference}

For the complete privilege model and examples, see [Privilege Management](/dbms/operations/security/privileges/).

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[Backup and mount privileges](/dbms/backup/disk/#grants) · [S3 endpoint](/dbms/backup/s3/#endpoint) · [Stage](/dbms/backup/stage/) · [Table alias ownership](/dbms/backup/mount-table/)
