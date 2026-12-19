---
type: dbms
title: Create, select, and drop databases
weight: 220
toc: true
description: Select a logical database on the connected instance and check how to name and access tables in other databases.
aliases:
  - /dbms/reference/sql/syntax/database-syntax/
  - /dbms-9.0/reference/sql/syntax/database-syntax/
---

{{< dbms_since "v8.7.0" >}}

In Standard Edition you can assign factories A and B to separate logical databases on one server. Commands such as `machadmin -c` and `machadmin -d` operate on the physical storage of the entire server instance.

| Purpose | Statement | Check after execution |
|---|---|---|
| Create a logical database for factory A | `CREATE DATABASE factory_a` | Check that the name appears in the [database list](#checking-the-current-database) |
| Select factory A on this connection | `USE factory_a` | `CURRENT_DATABASE()` returns `FACTORY_A` |
| Read logs from factory A without switching connections | `SELECT * FROM factory_a.sys.sensor_log` | Verify that the table has the specified owner |
| Temporarily restrict writes | `ALTER DATABASE factory_a READ ONLY` | Verify that the intended database is still readable |

For the full exercise, see [Manage logical databases by factory](/dbms/operations/admin/multi-database/). The examples here illustrate individual commands.

## CREATE DATABASE {#create-database}

{{< sql_syntax name="database" >}}

```text
create_database_stmt ::=
    'CREATE DATABASE' ['IF NOT EXISTS'] database_name
```

`CREATE DATABASE` creates an active logical database in the current instance. Its default access mode is `READ WRITE`. The instance shares users and authentication information across databases. Each database manages its own tables, views, indexes, and object privileges.

```sql
CREATE DATABASE factory_a;
CREATE DATABASE IF NOT EXISTS factory_b;
```

## ALTER DATABASE {#alter-database}

```text
alter_database_stmt ::=
    'ALTER DATABASE' database_name ( 'READ ONLY' | 'READ WRITE' )
```

A `READ ONLY` database accepts queries but blocks writes through DML, Append, and schema changes. Finish active writes before switching modes. Use the first statement to restrict writes and the second to allow writes again after the operation.

```sql
ALTER DATABASE factory_a READ ONLY;
ALTER DATABASE factory_a READ WRITE;
```

## DROP DATABASE {#drop-database}

```text
drop_database_stmt ::=
    'DROP DATABASE' ['IF EXISTS'] database_name
    [ 'RESTRICT' | 'CASCADE' | 'FORCE' | 'CASCADE FORCE' | 'FORCE CASCADE' ]
```

> **Before dropping a database** You cannot drop `MACHBASEDB` or the database selected on the current connection.
> Select another active database, for example with `USE MACHBASEDB`, and verify the switch with `CURRENT_DATABASE()`.
> Check that you can read the backup, then stop applications and jobs that write to the target.

| Option | Scope and precautions |
|---|---|
| `RESTRICT` | Refuses to drop a database that still has objects or active references |
| `CASCADE` | Also removes objects, metadata, and database-specific privileges |
| `FORCE` | Clears sessions, running statements, cursors, and job references that can be terminated. Connected applications are affected. |
| `CASCADE FORCE` or `FORCE CASCADE` | Removes both objects and references |

If a drop fails, check for remaining objects and connections. Repeated attempts with extra options before you know the cause can remove data still in use.

## USE {#use}

```text
use_database_stmt ::= 'USE' ['DATABASE'] database_name
```

`USE` and `USE DATABASE` change the database only for the current connection. The operation fails if a transaction is active or if you choose a mounted read-only backup. After both statements below, the current database is `FACTORY_B`.

```sql
USE factory_a;
USE DATABASE factory_b;
```

## Checking the current database {#checking-the-current-database}

```sql
SELECT CURRENT_DATABASE();
SELECT DATABASE();
SELECT CURRENT_CATALOG;
SHOW CURRENT DATABASE;
SHOW DATABASES;
```

Check the active database in your application with `CURRENT_DATABASE()`. Even if you set the initial database through connection options or borrowed another connection from a pool, checking before the first query can prevent writes to the wrong database. Run the `SHOW` examples in machsql.

## Object names {#object-names}

Tables, views, and DML targets accept these forms.

```text
table_name                         -- Current database, current user
owner.table_name                   -- Current database, specified owner
database_name.owner.table_name    -- Specified database, specified owner
```

A two-part name always means `owner.table`. For example, `factory_a.sensor_log` identifies a table owned by user `factory_a` in the current database. To name a different database, include all three parts as in `factory_a.sys.sensor_log`. The next example requires both tables to exist.

```sql
SELECT * FROM factory_a.sys.sensor_log;
INSERT INTO factory_b.app.orders VALUES (1, 'ready');
```

To refer directly to another active database, you need `CONNECT` on it and the required DML privileges on the table. Index names, `LOAD DATA` targets, and other objects are subject to the naming restrictions of each statement.

## Privilege syntax and database scope {#privilege-syntax-and-database-scope}

Database privileges and table privileges are independent. Use the final `REVOKE` statement below only to remove the connection privilege from `app_a`.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_a;
GRANT CREATE, ALTER ON DATABASE factory_a TO deployer;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_a;
REVOKE CONNECT ON DATABASE factory_a FROM app_a;
```

Reading a mounted database requires both `USAGE` on the database and `SELECT` on the table. For the administrative privileges needed to run `MOUNT DATABASE` and `UMOUNT DATABASE`, see [USER and AUTH syntax](/dbms/sql/syntax/user-auth-syntax/#grant-revoke) and [Manage multiple databases](/dbms/operations/admin/multi-database/).

## Relationship to BACKUP/RESTORE {#relationship-to-backup-restore}

For a logical restore, use a [single logical database backup](/dbms/sql/syntax/backup-restore-mount-syntax/#restore). You cannot mount or restore an image of an instance with multiple active databases as one logical database. Check the target and image type before [mounting a table backup for inspection](/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database) as well.
