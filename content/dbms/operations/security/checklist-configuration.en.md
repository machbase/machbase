---
type: dbms
title: "Pre-deployment and periodic audit checklist"
weight: 60
toc: true
description: "Record granted privileges and actual access tests to verify that each approved account can perform only the tasks it needs."
aliases:
  - /dbms/security-access-control/checklist-configuration/
  - /dbms-9.0/security-access-control/checklist-configuration/
---

{{< dbms_since >}}

When adding a collection server or replacing equipment, document who needs which databases, tables, and files. Retire obsolete accounts and sessions and remove directory privileges associated with the old equipment.

| Role to test | Required tasks | Restrictions to check separately |
|---|---|---|
| Dashboard | Query approved sensor history | Unneeded write and DDL privileges |
| File collector | Read approved paths and write to the target | Files outside the permitted scope and export privileges |
| Operator | Assigned backup and inspection tasks | Privileges on other logical databases |

Run these tests in a separate environment where changing data is allowed. For production checks, first separate read-only steps from operations that modify data.

## Accounts and authentication {#accounts-and-authentication}

- Change the initial `SYS` password immediately after installation using your organization's secret management procedure.
- Create a dedicated account for each application and reserve `SYS` for administrative tasks.
- Do not store passwords in source code, documentation, or command history.
- Review unused accounts and accounts nearing expiration.
- For AUTH KEY, assign responsibility for private-key storage, rotation, and revocation.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;

SELECT USER_NAME, KEY_ID, KEY_ALGO, KEY_PARAM, ACTIVATED, VALID_BEFORE
  FROM V$USER_AUTH_KEYS
 ORDER BY USER_NAME, KEY_ID;
```

## Privileges {#privileges}

- Grant only the required `CONNECT` privileges on each logical database.
- Review read-only accounts for write, DDL, and backup privileges. If needed, use `REVOKE DDL` to withdraw the default `CREATE` and `DROP` privileges that new accounts receive on `MACHBASEDB`.
- For DFQ, allow only the required directory or endpoint and its actual authentication source. Test reads and revocation as the executing VIEW user, rather than relying on the owner.
- Record expiration dates and owners responsible for revoking temporary privileges.
- Distinguish READ, INSERT, and COPY for [file ingestion and export](/dbms/operations/security/privileges/#load-permissions).
- Recheck privileges after recreating a user or table.

```sql
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 ORDER BY USER_NAME, DB_NAME, OWNER_NAME, TABLE_NAME;
```

`PRIV` is a bitmask. If a custom audit tool translates numbers into privilege names, verify the mapping against your deployed version. Test file permissions with the target account. For grants and revocation, see [privilege management](/dbms/operations/security/privileges/).

## Network access {#network-access}

- First determine whether remote access is required.
- Restrict `BIND_IP_ADDRESS` to the required IPv4 interface.
- Review source address allowlists in firewalls or security groups.
- Apply configuration changes through maintenance procedures that include restart and connection validation.

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS');
```

## Post-change evidence {#post-change-evidence}

After a security change, add the following results to the change record.

1. User and expiration date query results.
2. Target user and database/table privilege query results.
3. Successful access from allowed addresses and blocked access from disallowed addresses.
4. For AUTH KEY changes, successful access with the new key and rejected access with the old key.
5. For DFQ, verify that the execution account can use READ on permitted inputs and loses access after revocation.
6. Were diagnostics and sensitive input values left by pooled connections [cleared](/dbms/sql/syntax/system-session-alter-syntax/#insert-preview)?

Do not change the `SYS` password, listener, or firewall on a shared production server for testing. Verify the recovery path in a separate test environment before approving production changes.
