---
type: dbms
title: "Separate logical databases and check the current database"
weight: 30
toc: true
description: "When plants use tables with the same name, check the current database and object owner. Logical databases share instance resources."
aliases:
  - /dbms/operations-configuration-recovery/multi-database/
  - /dbms-9.0/operations-configuration-recovery/multi-database/
---

{{< dbms_since "v8.7.0" >}}

Both plant A and plant B can have a table named `sensor_event`. Use database names to separate their data and qualify each object when reading the records together.

| Name | Interpretation |
|---|---|
| `sensor_event` | Current database and current user |
| `SYS.sensor_event` | Table owned by SYS in the current database |
| `manual_multidb_a.SYS.sensor_event` | Table owned by SYS in the specified database |

## Scope {#scope}

- Multiple databases are a Standard Edition feature.
- A logical database does not create a separate server process or resource quota.
- Object names have up to three parts, as in `object`, `owner.object`, and `database.owner.object`.
- Include the owner when specifying another database.
- Mounted databases provide read-only access to backups, separate from active databases.

## Decisions before adoption {#decisions-before-adoption}

1. Define owners and application users for each database.
2. Define `CONNECT` and minimum object privileges.
3. Check how the connection pool resets the current database when it lends and receives a connection.
4. Define backup units, recovery order, and naming rules for mounted databases.
5. Establish monitoring that distinguishes usage and failures by database.

## Quick verification {#quick-verification}

Start as SYS in a dedicated Standard test installation. Make sure `manual_multidb_a` and `manual_multidb_b` do not exist. `IF NOT EXISTS` would reuse any existing database of the same name. If there is a conflict, replace both example names consistently. Stop if table creation or insertion fails. Do not proceed to the deletion step.

```sql
CREATE DATABASE IF NOT EXISTS manual_multidb_a;
CREATE DATABASE IF NOT EXISTS manual_multidb_b;
```

When both CREATE statements succeed, switch to A and check its name on **the same SQL connection**. A new connection for each statement does not retain the previous `USE` setting.

```sql
USE manual_multidb_a;
SELECT CURRENT_DATABASE();
```

Confirm `MANUAL_MULTIDB_A` before creating the first table.

```sql
CREATE LOG TABLE sensor_event (
    event_time DATETIME,
    message    VARCHAR(100)
);
INSERT INTO sensor_event VALUES (SYSDATE, 'from-a');
```

Now switch to B. If the result still shows A, do not run the next `CREATE`.

```sql
USE manual_multidb_b;
SELECT CURRENT_DATABASE();
```

Confirm `MANUAL_MULTIDB_B` and insert into B’s table. Tables in different databases can share a name.

```sql
CREATE LOG TABLE sensor_event (
    event_time DATETIME,
    message    VARCHAR(100)
);
INSERT INTO sensor_event VALUES (SYSDATE, 'from-b');
```

Query both databases using `database.owner.table`. The example assumes `SYS` created the tables.

```sql
SELECT message FROM manual_multidb_a.SYS.sensor_event;
SELECT message FROM manual_multidb_b.SYS.sensor_event;
```

Even after the last `USE` selected B, the first result is `from-a` and the second is `from-b`. On `ERR-02024`, check whether you are still connected to A or a previous exercise left objects behind. On `ERR-02839`, check the database name and whether creation succeeded. If you ignore the error and run the next `INSERT`, you might write to the wrong database.

Return to the default database and remove **only the two databases created for this exercise**. `CASCADE FORCE` affects objects and active connections in the target database. Do not run it in a shared environment.

```sql
USE MACHBASEDB;
SELECT CURRENT_DATABASE();
```

Confirm that the current database is `MACHBASEDB` and no other connections are using the two practice databases before continuing.

```sql
DROP DATABASE manual_multidb_a CASCADE FORCE;
DROP DATABASE manual_multidb_b CASCADE FORCE;
```

`USE database_name` changes the database for the current connection. Before switching, finish any active transaction and close open cursors, *prepared statements* and Appenders. Identify objects in another database with `database.owner.object`.

## Privilege boundaries {#privilege-boundaries}

Users need both `CONNECT` on the target database and the privileges required for the actual object operation. For SQL to create or drop databases and manage privileges, see [Accounts and Privileges](/dbms/operations/security/privileges/). Do not grant blanket administrator privileges to production accounts.

## Application connections {#application-connections}

<a id="94-python"></a>
<a id="95-nodejs"></a>
<a id="97-net"></a>

SDKs differ in the option name for the initial database and in connection pool initialization behavior. Check support in each SDK's connection documentation, and verify the following immediately after borrowing a connection.

```sql
SELECT CURRENT_DATABASE();
```

If another database is returned, pause reads and writes on that connection. Check the initial database specified by the application and any `USE` left over from a previous request. Verify again on the same connection.

For language-specific settings, see [Development and Application Integration](/dbms/connect/). For version requirements, see [Server and SDK Compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/).

## Backup and recovery {#backup-and-recovery}

Before backup, record the active databases to include and their recovery order. A full instance image with multiple active databases cannot be restored or mounted as one logical database. Mounted databases are read-only, and you cannot switch to one using `USE`. Query it from the current database with `mount_alias.owner.table`. See [backup image types](/dbms/reference/support-scope-constraints/backup-mount/#image-type) and the [mount query example](/dbms/operations/admin/backup-restore-mount/#query-database-mount).

## Operations checklist {#operations-checklist}

- Does `CURRENT_DATABASE()` return the expected value after connecting and after pool reuse?
- Do SQL and monitoring distinguish same-named objects in different databases?
- Does each user have only the required database and object privileges?
- Have backup and recovery drills verified every target database?
- Before dropping a database, have you checked open connections, objects, and backup retention requirements?

For exact `CREATE/DROP/USE DATABASE` syntax, see [DATABASE Syntax](/dbms/sql/syntax/database-syntax/).
