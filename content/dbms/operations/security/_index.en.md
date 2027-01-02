---
type: dbms
title: "Security and privileges"
weight: 40
toc: true
description: "Check how each role connects and which data it can read and write. Review default privileges and file permissions separately."
aliases:
  - /dbms/security-access-control/
  - /dbms-9.0/security-access-control/
---

{{< dbms_since >}}

**Authentication** verifies who is connecting. **Authorization** determines which operations
that identity can perform on each object. A collector that logs in successfully still needs
permission to insert measurements, and reading another team’s records requires a separate grant.

[New ingestion account](/dbms/operations/security/account/) · [Connection problems](/dbms/troubleshooting/server-connection/) · [CSV file permissions](/dbms/operations/security/privileges/#load-permissions)

<a id="choose-a-task-ref"></a>

## Choose a task {#choose-a-task}

{{< dbms-cards >}}
operations/security/security-model|Separate accounts by role|Decide which privileges queries, ingestion, deployment, and backup require
operations/security/account|Manage accounts and expiry|Create and drop users, apply password policies, and handle active sessions
operations/security/privileges|GRANT and REVOKE|Check access to databases, tables, directories, and remote endpoints
operations/security/authentication-auth-key|Register and rotate AUTH KEY credentials|Register the public key, verify a new connection, and retire the old key
operations/security/access-control|Control remote connections|Verify access from approved networks
operations/security/checklist-configuration|Deployment and periodic audits|Compare actual account privileges with verification records after changes
{{< /dbms-cards >}}

<a id="different-tasks-on-the-same-data-need-different-privileges-ref"></a>

## Different tasks on the same data need different privileges {#different-tasks-on-the-same-data-need-different-privileges}

{{< dbms-path "From connection to operation" "Approved connection path" "User authentication" "Connect to the target database" "Object and file privileges" >}}

If the equipment dashboard signs in but cannot read a table, check the target database and object privileges before changing the listener address. If the TCP connection itself fails, granting more table privileges cannot fix it.

| Task | What to check after connecting |
|---|---|
| Display sensor history on a production dashboard | `CONNECT` on the target database and `SELECT` on the table |
| Insert rows from an ingestion app | `INSERT` on the table and input type support in the selected API |
| Validate and load a CSV file | [Server file access and INSERT on the target](/dbms/operations/security/privileges/#load-permissions) |
| Read or write at a shared location | [Stage ownership, READ and WRITE](/dbms/operations/security/privileges/#stage-access) |
| Export to a direct path | [SELECT on source data and COPY on the output location](/dbms/operations/security/privileges/#grant-copy--revoke-copy) |
| Inspect a read-only backup | [Mount administration and backup query privileges](/dbms/operations/security/privileges/#database-privileges-mount) |

After changing accounts or access scope, use a separate test environment and an account with the application’s actual privileges. Verify that required tasks succeed and unauthorized ones are denied. Use the steps in [server startup and connection failures](/dbms/troubleshooting/server-connection/).
