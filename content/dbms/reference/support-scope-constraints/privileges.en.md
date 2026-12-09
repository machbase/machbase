---
type: docs
title: '19.6.7 Feature Support by Privilege'
weight: 70
toc: true
aliases:
  - /dbms-8.9/reference/support-scope-constraints/privileges/
---

{{< dbms_since >}}

Machbase privileges are divided into **database privileges** and **table privileges** by scope.

## Database Privileges

Database privileges apply to the specified active database. Grant `MOUNT` on
`MACHBASEDB`. Grant `USAGE` and table `SELECT` separately for access to mounted
 databases.

| Privilege | Allowed Operations | Granted by Default |
|------|-------------|:--------:|
| `CONNECT` | Connect to an active database, `USE`, and discover objects | O (MACHBASEDB compatibility) |
| `CREATE` | Create tables, views, indexes, rollups, tablespaces, and retention policies | O |
| `DROP` | Drop tables, views, indexes, rollups, tablespaces, and retention policies | O |
| `ALTER` | Change table structure and execute `ALTER SYSTEM` | X |
| `BACKUP` | Execute `BACKUP DATABASE` | X |
| `MOUNT` | Execute `MOUNT DATABASE` / `UMOUNT DATABASE` | X |
| `USAGE` | Discover objects in mounted databases | X |
| `DDL` | CREATE + DROP (composite privilege) | — |
| `ALL` | Grant CONNECT, CREATE, DROP, ALTER, and BACKUP together | — |

> “Granted by default: O” means compatibility defaults on `MACHBASEDB` for users created with `CREATE USER`.
> Grant privileges on other logical databases separately.

## Table Privileges

Table privileges control DML on a specific table.

| Privilege | Allowed Operations |
|------|-------------|
| `SELECT` | SELECT from the table |
| `INSERT` | INSERT into the table |
| `DELETE` | DELETE from the table |
| `UPDATE` | UPDATE the table |
| ALL | SELECT, INSERT, DELETE, and UPDATE together |

## DFQ Read Privileges

{{< dbms_since "v8.9.0" >}}

| Privilege | Operations allowed |
|---|---|
| `READ ON DIRECTORY` | Reading local files in that server directory and its subdirectories |
| `READ ON ENDPOINT` | Reading remote files matching the combination of actual connection address and authentication source |

In Standard Edition, privileges are granted per current database and per user. Reading through a view
applies the executing user's READ privileges as well. For the granting, revoking, and verification
procedures, see
[DFQ file reads](/dbms/security-access-control/privileges/#dfq-file-reads).

## GRANT / REVOKE Syntax

```sql
-- Grant database privileges
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO app_user;
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT ALL ON DATABASE factory_a TO admin_user;

-- Grant table privileges
GRANT SELECT ON sys.sensor_data TO reader_user;
GRANT INSERT ON sys.sensor_data TO writer_user;

-- Revoke privileges
REVOKE SELECT ON sys.sensor_data FROM reader_user;
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

## Privileges for Common Operations

| Operation | Privilege Scope | Required Privilege |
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

## Checking Privileges

```sql
SELECT NAME, USER_ID FROM M$SYS_USERS ORDER BY USER_ID;

-- The privilege records of databases and tables
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

SYS queries all privilege records while an ordinary user queries their own. For DFQ's file
privileges, verify by
[running a READ as the target account](/dbms/security-access-control/privileges/#dfq-privilege-verification).

## Detailed Reference

For the complete privilege model and examples, see
[Privilege Management](/dbms/security-access-control/privileges/).
