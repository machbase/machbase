---
type: dbms
title: "Prepare for installation"
description: "Record the installation directory, data paths, ports, service account, and license in one worksheet."
nextstep: operations/install/standard-edition
weight: 10
toc: true
aliases:
  - /dbms/installation-deployment-upgrade/pre-install-preparation/
  - /dbms-9.0/installation-deployment-upgrade/pre-install-preparation/
---

{{< dbms_since >}}

Before extracting the installation package, decide **which server and directory should hold the persistent data**. For your first installation, replace the example values in the worksheet with your own. To connect to an existing server, go to [connect to the server](/dbms/getting-started/quick-start/#connect).

| Single-server worksheet | Example value | Where you will use it |
|---|---|---|
| OS account that runs the server | `machbase` | Owner of installation files, data, and logs |
| Installation home | `/home/machbase/machbase_home` | Select `MACHBASE_HOME` and the administration tools |
| Data path | `/home/machbase/machbase_home/dbs` | In `DBS_PATH=?/dbs`, `?` denotes the installation home |
| Client connection | `127.0.0.1:5656` | Example connection from the database host |
| SQL account for testing | `SYS` for practice or a user provided by the administrator | Privileges for connecting, creating tables, writing, and reading |

If you plan to move to a different server, record the data file path and the backup location separately.

## Plan your deployment {#plan-your-deployment}

| Item | Decision | Why it matters |
|---|---|---|
| Edition and version | Standard or Cluster, server and SDK versions | Select supported SQL features and deployment methods |
| OS account | Server account and file owner | Align access to configuration, data, and log directories |
| Installation home | Absolute path containing executables and configuration | Identify the instance controlled by administration commands |
| Data path | Actual `DBS_PATH`, file system, and free space | Identify data to preserve across restarts and upgrades |
| Connection details | Server address, SQL and management ports, allowed clients | Prevent port conflicts and connections to the wrong instance |
| Recovery and licensing | Backup storage, restoration procedure, and license | Establish recovery and operating limits |

The OS account `machbase` controls processes and file access. The database user `SYS` controls SQL connections and database operations. Even when the server starts successfully, loading and backup can fail if file permissions or SQL privileges are missing.

| Item | Description |
|------|------|
| [Requirements](/dbms/operations/install/pre-install-preparation/#pre-install-requirements) | OS version, minimum hardware requirements and network ports |
| [Package Layout](/dbms/operations/install/pre-install-preparation/#package) | Package naming conventions, directory layout and key executables |
| [License Installation](/dbms/operations/install/pre-install-preparation/#license) | Installing license.dat and checking its state |

---

<a id="pre-install-requirements"></a>

## Pre-installation requirements {#pre-installation-requirements}

### Operating system and package {#operating-system-and-package}

The OS and CPU architecture must match the installation package. On Linux, use these two commands to check both.

```bash
uname -s
uname -m
```

For example, if the output is `Linux` and `x86_64`, choose the Linux x86-64 package. Supported operating systems and minimum versions vary by release. Check the release information distributed with the package.

### System resources {#system-resources}

CPU, memory, disk, and network requirements depend on the input rate, retention period, indexing, and ROLLUP configuration. Allow space for installation, raw data, backups, and operating headroom. Test capacity and throughput with a representative workload. Estimate rows from the input rate and retention period, then load sample data to measure row size, compression, and index storage. For 100 devices sending one row per second all day, 100 × 86,400 = **8,640,000 rows per day**. Keeping 30 days gives 259,200,000 raw rows. Actual bytes depend on column lengths, compression, and indexes. Include replica space in Cluster Edition. Different directories on the same disk share an I/O device and a failure domain.

### Default port {#default-port}

| Port | Purpose |
|------|------|
| **5656** | SQL client connections over native TCP |

The default port shown here is for one server. Before starting it, check `PORT_NO` in `conf/machbase.conf` and `MACHBASE_PORT_NO` in the startup shell or service. A valid environment value takes precedence over the file. A running server picks up a new setting at the next startup.

```bash
printf 'MACHBASE_PORT_NO=%s\n' "$MACHBASE_PORT_NO"
ss -ltn 'sport = :5656'
```

On Linux, `ss` lists ports already listening. Replace `5656` if you plan to use another port. If the port is in use for a new installation, identify the service and choose a free port. Use the same number with `machsql -P` on the client.

For a remote client, check that the server listens on a reachable address. Allow only the required ports for that client through the firewall. For Cluster Edition, check each node’s SQL, administration, link, and replication paths against the [node configuration](/dbms/operations/install/cluster-edition/#overview).

### Linux kernel and process settings {#linux-kernel-and-process-settings}

On Linux, check the following before installation.

#### File descriptor limit {#file-descriptor-limit}

A low file descriptor limit can slow workloads that open many files at once. Defaults depend on the OS and account settings. Check the limit under the account that will run the server.

```bash
# Check the current limit
ulimit -Sn
```

The example sets a limit of 65535 for the dedicated `machbase` account. If both the soft and hard limits (`ulimit -Hn`) are adequate, leave them alone. On Linux, allow the process to open at least `HANDLE_LIMIT` files. The default in 9.0 is 8192. Verify the process’s actual limit even in a container or service. If necessary, have the administrator review `/etc/security/limits.conf` and the service configuration. Keep any higher limits.

```
machbase  hard  nofile  65535
machbase  soft  nofile  65535
```

Log in again as the server account. If a service manager starts the server, also check the limit configured for that service.

```bash
ulimit -Sn
# Expected output is 65535.
```

#### Reserve ports {#reserve-ports}

If Machbase service ports overlap the OS ephemeral port range, reserve them to exclude them from automatic allocation. This does not stop another process from explicitly binding the same port. The following example is for Linux administrators.

```bash
current=$(cat /proc/sys/net/ipv4/ip_local_reserved_ports)
ports=5656
sudo sysctl -w net.ipv4.ip_local_reserved_ports="${current:+$current,}$ports"
```

Keep existing reservations and merge them with a comma-separated list. To persist the settings, combine the following values with `net.ipv4.ip_local_reserved_ports` in `/etc/sysctl.conf`.

```
net.ipv4.ip_local_reserved_ports = 5656
```

### Time synchronization {#time-synchronization}

Use NTP or `chrony` to synchronize system clocks. Accurate time matters for time-series data, and clocks across Cluster nodes must be synchronized.

```bash
# Check the time zone
ls -l /etc/localtime
date
```

The two commands display the time zone and current time. Check the synchronization service’s status to verify that the clock is synchronized.

---

<a id="package"></a>

## Package layout {#package-layout}

### Package naming {#package-naming}

Package names follow this pattern, with Edition-specific values.

```
machbase-EDITION-VERSION-OS-CPU-BIT-MODE.EXT
```

| Item | Description | Example |
|------|------|------|
| EDITION | Edition identifier | `SDK`, `cluster` |
| VERSION | Major.Minor.Fix.AUX | `8.7.0.official` |
| OS | Operating system | `LINUX`, `WINDOWS` |
| CPU | CPU architecture | `X86` |
| BIT | Architecture bit width | `64` |
| MODE | Build mode | `release` |
| EXT | File extension | `tgz` for Linux, `zip` or an installer for Windows |

The Standard Edition Linux archive uses the name `machbase-SDK-...tgz`.

This example uses the 8.7.0 distribution. Substitute the filename for the version you are installing.

- Standard Edition — `machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz`
- Cluster Edition — `machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz`

Different minor versions may differ in DB file or protocol compatibility. Check the destination release's compatibility guidance and the [Upgrade Procedure](/dbms/operations/install/upgrade/) for supported paths, including fix-version changes.

### Installation directories {#installation-directories}

Extracting the archive creates the following layout under `$MACHBASE_HOME`.

```text
$MACHBASE_HOME/
├── bin/        Executables
├── conf/       Configuration files, including machbase.conf
├── dbs/        Data storage
├── doc/        License documents
├── include/    C/C++ headers
├── install/    Makefile include files (.mk)
├── lib/        Shared libraries
├── package/    Additional Cluster Edition packages
├── sample/     Sample files
├── trc/        Server logs and traces
├── tutorials/  Tutorials
├── utility/    Utilities
└── 3rd-party/  Grafana plugins and other components
```

### Main executables {#main-executables}

| Executable | Description |
|-----------|------|
| `machbased` | Server daemon |
| `machadmin` | Server start, stop, and database creation |
| `machsql` | Command-line query tool (CLI) |
| `machloader` | Bulk file loading and export |
| `csvimport` | CSV import |
| `csvexport` | CSV export |
| `tagmetaimport` | Bulk TAG metadata registration |

Cluster packages also contain administration tools such as `machcoordinatoradmin` and `machdeployeradmin`. `machclusterctl` is available in packages built to include it.

### Configuration file {#configuration-file}

Edition-specific sample files are under `$MACHBASE_HOME/conf/`.

```bash
ls "$MACHBASE_HOME/conf/"
# machbase.conf
# machbase.conf.sample.standard
# machbase.conf.sample.edge
# machloader.conf.sample
```

The server reads `$MACHBASE_HOME/conf/machbase.conf`. The full Standard package normally includes a configuration copied from `machbase.conf.sample.standard`. If the file is missing, **first verify this is a new installation home**, then create it from the sample for the edition. Never overwrite the configuration of a server holding data with a sample.

#### Lock wait times to check before production {#lock-wait-times-to-check-before-production}

{{< dbms_since "v9.0.0" >}}
Concurrent writes to the same row or unique key can wait until the other transaction ends. Changes to disjoint rows and keys can proceed concurrently. `QUERY_TIMEOUT` in seconds and cancellation also apply to DML waiting for locks. DDL object locks use `DDL_LOCK_TIMEOUT` in seconds separately. See [transaction locks and conflicts](/dbms/tables/transaction/locking-conflict-timeout/) for details and retry conditions.

<a id="license"></a>

## License installation {#license-installation}

### Check license state {#check-license-state}

Check the license type and resource limits for your new server. A running server may still be subject to license restrictions on capacity and features.

| Installation | Default behavior and verification |
|---|---|
| Existing 8.5 and 8.7 installations | Distinguish the default `COMMUNITY` license from an installed license. Check the actual `TYPE` instead of relying on the presence of a file. |
| New 9.0 Standard installation | {{< dbms_version_status "changed" "v9.0.0" >}} With no `conf/license.dat`, the server starts under the default Express license. For a separate license, check the intended installation and validity period. |
| Cluster | The default Express policy for Standard does not apply. Prepare licenses that match your node deployment plan. |

Default Express logs a warning from 48 GiB, or 75% of the 64 GiB DBS allowance. Queries are allowed through 80 GiB. Above that, the next check restricts new SELECT requests even for `SYS`. Start with the server logs in [troubleshooting error 3038](/dbms/troubleshooting/express-3038/). For EXPRESS-UP, apply the limits in the issued license.

See [license management](/dbms/operations/license/) and [version compatibility](/dbms/reference/support-scope-constraints/compatibility-version/). Do not edit the contents of `license.dat` or attach it to a support request.

### Installation methods {#installation-methods}

For a separate license, choose **one** of the three methods. Run local administration commands on the server after checking the installation home. Use a database account with the required privileges for SQL.

#### Method 1. Copy the file before startup {#method-1-copy-the-file-before-startup}

Copy `license.dat` to `$MACHBASE_HOME/conf/`. The server reads it when starting.

```bash
cp license.dat "$MACHBASE_HOME/conf/license.dat"
```

#### Method 2. Use machadmin {#method-2-use-machadmin}

`machadmin` validates and installs the file. If the server is running, it also requests a license reload.

```bash
machadmin -t /path/to/license.dat
```

#### Method 3. Use SQL on a running server {#method-3-use-sql-on-a-running-server}

Replace `/path/to/license.dat` with an actual absolute path the server process can read.

```sql
ALTER SYSTEM INSTALL LICENSE = '/path/to/license.dat';
```

### Verify installation {#verify-installation}

If an online license installation changes the edition, restart the server before checking the new resource settings. Confirm the actual server and port again.

#### machadmin {#machadmin}

```bash
machadmin -f
```

#### V$LICENSE_INFO {#v-license-info}

```sql
SELECT ID, ISSUE_DATE, TYPE, CUSTOMER, VIOLATE_STATUS, VIOLATE_MSG
FROM V$LICENSE_INFO;
```

A `VIOLATE_STATUS` value of 0 means the last check found no violation. Check whether `TYPE` matches your plan and read the status in `VIOLATE_MSG`. If queries are restricted, inspect the server logs for the most recent decision and any measurement failure.

In machsql, you can also check the license with this command.

```sql
SHOW LICENSE;
```

[Install Standard Edition](/dbms/operations/install/standard-edition/) · [Install Cluster Edition](/dbms/operations/install/cluster-edition/) · [Verify the installation](/dbms/operations/install/validation-checklist/)
