---
type: dbms
title: "Installation verification checklist"
weight: 50
toc: true
description: "Check server status, the actual connection target, and read and write access. On Cluster Edition, also verify replication."
nextstep: getting-started/quick-start
aliases:
  - /dbms/installation-deployment-upgrade/validation-checklist/
  - /dbms-9.0/installation-deployment-upgrade/validation-checklist/
---

{{< dbms_since >}}

After a new installation or upgrade, find the **first check that failed**. Record the host, installation directory, address, port, and time of the check. After an upgrade, compare these with your previous records.

{{< dbms-path "Verification sequence" "Process" "Port" "Connection" "Version and license" "Reads and writes" "Cluster replication" >}}

| Responsibility | Steps to run | Success criteria |
|---|---|---|
| Develop an application that connects to the database | [Steps 3–5](#connect) | Connect to the intended server and database and read data |
| New Standard installation | [Steps 1–6](#standard) | Write and read back the same value through the actual service path |
| New Cluster deployment | [Steps 7–9](#cluster) and [steps 4–5](#version) on the Broker | Verify role-specific states, SQL execution, and replication |
| Migration from an earlier version | Steps for your environment and [compatibility checks](#upgrade) | Compare key data counts, time ranges, and application query results |

## Standard Edition checklist {#standard}

### 1. Check the server process {#1-check-the-server-process}

Log in to the server and check the target instance’s `MACHBASE_HOME` and executables. The example uses a Linux terminal. On Windows, run `machadmin.exe -e` from the installation home.

```bash
printf '%s\n' "$MACHBASE_HOME"
command -v machadmin
machadmin -e
```

```text
Machbase server is running with PID(<pid>).
```

`<pid>` shows the ID of the active process. If there are several instances, match the process IDs to their paths. On Linux, check the running process with the following command.

```bash
ps -ef | grep machbased | grep -v grep
```

If the server is down, check the most recent startup log first. Do not run `machadmin -c` again to recover an existing database.

### 2. Check the listening port {#2-check-the-listening-port}

```bash
ss -ltnp 'sport = :5656'
```

```text
LISTEN 0 128 0.0.0.0:5656 ...
```

The address above illustrates the output format. Replace `5656` with your configured port. A server listening only on `127.0.0.1` accepts connections only from that host. An open port alone does not verify a remote application’s network path or access rights.

### 3. Test a machsql connection {#connect}

Connect from the machine that runs the application. If it is a different host, replace `127.0.0.1` with the **server address**. Use your assigned account. A fresh test installation uses `SYS` and `MANAGER` as the initial administrator and password.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

The `Mach>` prompt after the password confirms a successful login.

```text
MACHBASE_CONNECT_MODE=INET, PORT=5656 EDITION=STANDARD
Mach>
```

If only local connections succeed, check listening addresses, port mappings, access policies, and the firewall. For login failures, check the account, authentication method, and expiry. If object access fails after login, check database selection and SQL privileges.

### 4. Check the connected server’s build and edition {#version}

From here on, run one statement at a time at `Mach>`.

```sql
SELECT * FROM V$VERSION;
```

| Column | Information to verify |
|---|---|
| `EDITION` | Whether the edition matches your deployment, such as Standard or Cluster |
| `BINARY_SIGNATURE` | Build details of the binary running on the connected server |
| `BINARY_DB_*`, `BINARY_META_*` | Database and metadata format versions used by the binaries |
| `FILE_DB_*`, `FILE_META_*` | Database and metadata format versions of the actual files |

`machbased -v` identifies the binary on the computer where you run it. Product release numbers and internal file format versions also differ. See the [V$VERSION columns](/dbms/reference/system-catalog/virtual-table-full/#vversion).

{{< dbms_since "v8.7.0" >}} Check the current logical database on Standard Edition.
If you selected the default database, the result is `MACHBASEDB`.

```sql
SELECT CURRENT_DATABASE();
```

### 5. Check the license {#5-check-the-license}

```sql
SELECT ID, ISSUE_DATE, TYPE, VIOLATE_STATUS FROM V$LICENSE_INFO;
```

Check that `TYPE` matches the intended license. A `VIOLATE_STATUS` of 0 means the last check found no violations. `ISSUE_DATE` is the issue date. Check validity separately under [license management](/dbms/operations/license/). For a violation, compare `VIOLATE_MSG` with the server logs.

If a storage violation blocks SELECT under default Express, even the administrator cannot query this view. Start with the server logs in [troubleshooting error 3038](/dbms/troubleshooting/express-3038/).

### 6. Insert and query one row {#6-insert-and-query-one-row}

Run write tests in a **dedicated test database** with permission to create, populate, read, and drop tables. Use `SHOW TABLES;` to check that `check_test` is unused. If it exists, use a new name throughout. If creation fails, stop here.

```sql
CREATE LOG TABLE check_test (id INTEGER, ts DATETIME);
```

```sql
INSERT INTO check_test (id, ts) VALUES (1, NOW);
SELECT id, ts FROM check_test;
```

Verify one row with `id=1` and its insertion time. The time changes on each run. After checking, drop only the test table you just created.

```sql
DROP TABLE check_test;
```

This verifies the LOG insert path. If your service uses TAG, TRANSACTION, or SDK APPEND, load a small representative sample with that table type and input method and compare the results.

## Additional Cluster Edition checks {#cluster}

### 7. Check each node’s desired state {#7-check-each-nodes-desired-state}

Run this in the Coordinator administration shell.

```bash
machcoordinatoradmin --cluster-status
```

Compare node counts by role with the deployment plan. Healthy states vary by role. Check `primary` for the Coordinator, `leader` for the Broker, and replication status for the Warehouse. See [configuration examples and commands](/dbms/operations/install/cluster-edition/#machclusterctl-status-check-state).

### 8. Test a Broker connection {#8-test-a-broker-connection}

From the client, connect to the Broker’s SQL service port. Administration and link ports cannot serve this request.

```bash
machsql -s 192.168.1.11 -P 5656 -u SYS
```

At `Mach>`, query the following **Cluster-only** view. Standard Edition lacks it and may return `ERR-02025`. For Standard, complete steps through 6 in the [Standard checklist](#standard). If you expected Cluster, check the host and Broker port again.

```sql
SELECT * FROM V$NODE_STATUS;
```

[V$NODE_STATUS](/dbms/reference/system-catalog/virtual-table-full/#vnode_status) returns one row for the connected node. Confirm that `NODETYPE` is Broker and compare `HOST` and `STATE` against step 7. `COORD_HOST` and `COORD_HTTP_ADMIN_PORT` are the Coordinator address and management port. Use `machcoordinatoradmin --cluster-status` for the full node and group configuration.

### 9. Check data replication {#9-check-data-replication}

Create a fresh test table through the Broker. Check that its name is unused first, as in step 6.

```sql
CREATE LOG TABLE cluster_check_test (id INTEGER, ts DATETIME);
```

```sql
INSERT INTO cluster_check_test (id, ts) VALUES (1, NOW);
SELECT COUNT(*) FROM cluster_check_test;
```

The first query should return 1. Check the following **separately**.

- **SQL access** — Verify that you can read the row inserted through the Broker.
- **Replication** — Use `machcoordinatoradmin --cluster-status` to check active and standby peers in the same group. If necessary, an operator can run the same query on each peer’s native port. Different Warehouse groups may contain different data.

Direct connections for replication diagnosis are for administrators. Applications normally connect through the Broker. Reconnect through the Broker to drop the test table after verification.

```sql
DROP TABLE cluster_check_test;
```

## Acceptance criteria and troubleshooting {#acceptance-criteria-and-troubleshooting}

| First failed check | What to record first | Action |
|---|---|---|
| Start the server | Installation home and first error in `machbase.trc` | [Startup failure](/dbms/troubleshooting/server-connection/) |
| Connection or authentication | Address and port the client uses, and error number | [Connection and authentication](/dbms/troubleshooting/server-connection/#a-connection-cannot-be-established) |
| Query restrictions | Actual license type and recent check logs | [Express storage](/dbms/troubleshooting/express-3038/) |
| Table creation or insert | Owner, database, privileges, first failed SQL, and error code | [Ingestion problems](/dbms/troubleshooting/item/) |
| Role or replication state | Node address, group, desired and actual states | [Cluster diagnostics](/dbms/troubleshooting/cluster/) |

The default log is `$MACHBASE_HOME/trc/machbase.trc`. Exclude passwords and the contents of license files from support requests. See [operations and incident diagnosis](/dbms/operations/admin/diagnosis-observability/).

Accept the service once the server, connection, privilege, representative SQL, and required replication checks pass. To verify persistence across restarts, compare results before and after a normal shutdown and restart in a separate test environment. Never reinitialize a production server for practice.

## Checks after migration to 9.0 {#upgrade}

{{< dbms_since "v9.0.0" >}}

After a DDL failure, verify the stored rows. Compare how fractional seconds and `Z` in date inputs are interpreted. Send one SQL statement per request and check the new SDK’s result types and error codes. See the [changes by version](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90).
