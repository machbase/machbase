---
type: dbms
title: "Accounts and least privilege by role"
weight: 10
toc: true
description: "Separate dashboard queries, device data ingestion, and schema deployment. Check which privileges each connection needs."
aliases:
  - /dbms/security-access-control/security-model/
  - /dbms-9.0/security-access-control/security-model/
---

{{< dbms_since >}}

| Client or role | Required actions | Actions to manage separately |
|---|---|---|
| Dashboard | Query approved tables | Modify data and create objects |
| Equipment data collector | Append data to the target and check results only when needed | Change table definitions |
| Deployment tool | Create and drop objects in the designated database | Production queries and writes |
| Backup operator | Back up the assigned data | Manage accounts and modify business data |

Start with the commands each role needs. Check [privilege management](/dbms/operations/security/privileges/#privileges-grant-exclude) for the default create and drop privileges new users have on `MACHBASEDB`.

## Machbase security architecture {#machbase-security-architecture}

{{< dbms-path "Connection stages" "Access control" "User authentication" "Select a database" "Check privileges" >}}

1. `BIND_IP_ADDRESS` and `GRANT_REMOTE_ACCESS` determine which networks can connect.
2. Authenticate the user with the password or AUTH KEY method selected for the connection.
3. Check the account’s privileges on the current database, tables, and source files.

The same user can get different results when connected to a different database.

## Default SYS account {#default-sys-account}

Use the initial administrator `SYS` to create accounts and manage privileges. Edition and license restrictions can also apply to SYS. For example, signing in as the administrator does not lift [query restrictions](/dbms/troubleshooting/express-3038/) caused by Express DBS usage.

| Item | Contents |
|------|------|
| Account name | `SYS` |
| Default password | `MANAGER` |
| Privileges | All privileges (superuser) |
| Can the account be dropped? | No |

> Change the initial password immediately after installation. Replace the new password placeholder according to
> your secret management procedure and verify access with a new session after the change.
>
> ```sql
> ALTER USER SYS IDENTIFIED BY 'new_password';
> ```

<a id="related-documentation-ref"></a>

## Related documentation {#related-documentation}

- See [Account management](/dbms/operations/security/account/) for the user lifecycle and password policies.
- See [Managing privileges](/dbms/operations/security/privileges/) for database, table and DFQ privileges and GRANT/REVOKE.
- See [AUTH KEY authentication](/dbms/operations/security/authentication-auth-key/) for public key registration and rotation.
- See [Access control](/dbms/operations/security/access-control/) for remote access and listeners.

The example assumes a Standard test installation with `sensor_log` owned by SYS and a logical database named `factory_a`. Check for existing accounts with the same names and **replace the sample passwords**. Run each role’s statements separately and test access in a fresh connection.

## Principle of least privilege {#principle-of-least-privilege}

Use these principles in production.

- **Reserve SYS for administrative tasks** and keep routine queries and ingestion on separate accounts.
- **Separate accounts by purpose** so that reads, ingestion, deployment (DDL) and backups each have their own account.
- **Limit privileges by table** and grant only the DML operations the account needs on those tables.
- **Limit the scope of DFQ access** by [granting privileges](/dbms/operations/security/privileges/#dfq-file-reads) only for required server directories or remote endpoints and authentication sources.
- **Review accounts regularly** to remove unused accounts and identify excessive privileges.

```sql
-- Read-only account
CREATE USER reader IDENTIFIED BY 'Reader#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM reader;
GRANT SELECT ON sys.sensor_log TO reader;

-- Collector account that reads back data after writing
CREATE USER writer IDENTIFIED BY 'Writer#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM writer;
GRANT SELECT, INSERT ON sys.sensor_log TO writer;

-- Dedicated DDL account (table creation and deletion)
CREATE USER deploy IDENTIFIED BY 'Deploy#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM deploy;
GRANT CONNECT ON DATABASE factory_a TO deploy;
GRANT DDL ON DATABASE factory_a TO deploy;
```

The `writer` account also gets `SELECT` to check its own input. If reads are unnecessary, grant just `INSERT` on the required tables. The `DDL` privilege for `deploy` combines CREATE and DROP. To change existing objects, check whether `ALTER` is required separately.
