---
type: docs
title: '17. Accounts, Privileges, and Access Control'
weight: 170
toc: true
aliases:
  - /dbms-8.9/security-access-control/
---

{{< dbms_since >}}

Protecting production data requires systematic account, privilege, and access control
configuration. This chapter explains the security model and practical configuration procedures.

## Chapter contents

| Order | Section | Description |
|-----:|------|------|
| 17.1 | [Security Model Overview](./security-model/) | Security architecture, default account, privilege types, AUTH KEY authentication |
| 17.2 | [Account Management](./account/) | Create and drop users, change passwords, password policies (NONE/LOW/HIGH) |
| 17.3 | [Privilege Management](./privileges/) | GRANT/REVOKE, table and database privileges, [DFQ file reads](./privileges/#dfq-file-reads) |
| 17.4 | [AUTH KEY Authentication](./authentication-auth-key/) | Public-key challenge authentication, key generation, registration, and management |
| 17.5 | [Access Control](./access-control/) | Remote access and bind IP settings |
| 17.6 | [Security Configuration Checklist](./checklist-configuration/) | Pre-deployment checks for production |

## Four areas of security

**1. Security model** — Understand how accounts, privileges, and authentication work together.
Reserve SYS for administration and give each user only the required privileges.

**2. Account management** — Manage identities that access the database. Create and drop users,
and apply password policies (NONE/LOW/HIGH) and public-key AUTH KEY authentication.

**3. Privilege management** — Restrict the operations an account can perform. Apply least
privilege using table-level DML privileges (SELECT, INSERT, DELETE, UPDATE) and database-level
DDL and operational privileges (CREATE, DROP, ALTER, BACKUP, MOUNT).

DFQ's local files are controlled with `READ ON DIRECTORY` and its remote files with
`READ ON ENDPOINT`. A remote privilege names the connection address together with the actual
authentication source. See [DFQ file read privileges](./privileges/#dfq-file-reads).

**4. Access control** — Control which network paths permit connections. `GRANT_REMOTE_ACCESS`
controls remote access, while `BIND_IP_ADDRESS` selects the listener's network interface.
