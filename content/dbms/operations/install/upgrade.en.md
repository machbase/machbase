---
type: dbms
title: "Upgrade and migrate data"
description: "Check whether you can replace the binaries in place. Back up and compare the data before switching over."
nextstep: operations/install/validation-checklist
weight: 40
toc: true
aliases:
  - /dbms/installation-deployment-upgrade/upgrade/
  - /dbms-9.0/installation-deployment-upgrade/upgrade/
---

> **Before adopting global stages**　Standard QP catalog format 4 cannot directly use earlier databases or backups. [Preserve originals and prepare a new database](/dbms/stage/restore/#format).

{{< dbms_since >}}

**When moving from 8.7 to 9.0, you cannot open the existing database files directly.** Keep the old and new servers separate. Start with the [logical migration procedure](#storage-format-migration). The 8.7.0 package names below illustrate the steps. Check that your source and target versions support the chosen procedure.

## Choose a migration method first {#choose-path}

| Current situation | Procedure | Prerequisites |
|---|---|---|
| 8.7 → 9.0 or incompatible physical files | [Logical export and reload](#storage-format-migration) | Compare the schema, data, privileges, and business results in the new database |
| 8.5 → 8.7 series | [Check discontinued features](#upgrade-check-870) and follow the release-specific migration steps | Remove obsolete dependencies and check the exact version combination |
| Standard installation that can open the existing database directly | [Stop the server and replace the package](#standard-edition) | Confirm physical compatibility and prepare a tested backup |
| Replace only Brokers and Warehouses in a compatible cluster | [Online upgrade](#cluster-edition-online) | Prepare for temporary disconnections and write delays |
| Replace all roles in a compatible cluster | [Full shutdown](#cluster-edition-full-stop) | Prepare packages for every role and schedule downtime |

{{< dbms-path "Before and after switchover" "Record the baseline" "Test backup and restore" "Verify in isolation" "Switch over" "Compare results" >}}

### Record before switchover {#record-before-switchover}

| Record | Verify after switchover |
|---|---|
| Server `V$VERSION`, edition, and driver version | The target build supports the required SQL and SDK types |
| Installation home, actual `DBS_PATH`, log directory, and port | The new home does not use old files unintentionally |
| Row counts, earliest and latest times, and key aggregates per table | Query the same range at the same input cutoff and compare |
| Last successful write time and key reported by the application | Check for missing, replayed, or duplicate rows from the downtime |
| Old package, configuration, license, and recoverable backup | Version to revert to, estimated recovery time, and responsible operator |

Start with the [installation verification checklist](/dbms/operations/install/validation-checklist/) to identify the server and connection path.

## Before upgrading {#before-upgrading}

- Check compatibility between the current and target versions. A minor-version change can involve a different database file format.
- Take a backup before upgrading. See [backup procedures](/dbms/operations/admin/backup-restore-mount/#backup).
- Identify clients with ongoing INSERT or APPEND operations.

<a id="upgrade-check-870"></a>

### Machbase 8.7.0 pre-upgrade check {#machbase-8-7-0-pre-upgrade-check}

{{< dbms_version_status "unsupported" "v8.7.0" >}} [Discontinued 8.5 properties](/dbms/reference/configuration/configuration/#removed-properties-870)

When upgrading from 8.5 to 8.7.0, identify the following dependencies and migrate them to supported alternatives before replacing binaries.

1. Look for `HTTP_AUTH`, `HTTP_ENABLE`, `HTTP_MAX_MEM`, `HTTP_PORT_NO`, `RS_CACHE_*`, `STREAM_THREAD_COUNT` and `STREAM_WAIT_MS` in the current configuration and compare the keys with the supported list. Remove obsolete keys and keep supported ones. In particular, Cluster still uses `HTTP_ADMIN_PORT` as a management port. Keep it even though its name matches `HTTP_*`.
2. Migrate applications calling `/machbase` or `/machiot` to a backend using a supported SDK.
3. Update SQL or operational scripts that invoke `STREAM_*` procedures or `FLUSH RESULT_CACHE`.
4. Migrate C/C++ applications using `machcli.h` and `MachCLI*()` to Machbase SQLCLI or ODBC. SQLCLI and ODBC are separate API sets.
5. Replace operational workflows and dashboards that depend on WebAdmin/MWA with command-line tools or separate applications.
6. If ordered EXTENSION ROLLUPs (`EXTENSION ORDER BY`) were created in 8.5.13 or later, upgrade to 8.7.3 or later. Releases 8.7.0 through 8.7.2 do not recognize the sort definition and may interpret those objects as existing EXTs. See [older binaries and rollback](/dbms/tables/rollup/extension-rollup/#ordered-rollup-compatibility).

See [version compatibility](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870) for the complete list of removed and retained features.

## Replace packages when physical files are compatible {#replace-packages-when-physical-files-are-compatible}

| Edition | Method | Link |
|--------|------|------|
| Standard Edition | Stop the server and replace the package | [Standard upgrade](/dbms/operations/install/upgrade/#standard-edition) |
| Cluster Edition | Upgrade Brokers and Warehouses sequentially | [Online upgrade](/dbms/operations/install/upgrade/#cluster-edition-online) |
| Cluster Edition | Stop the entire cluster | [Full-stop upgrade](/dbms/operations/install/upgrade/#cluster-edition-full-stop) |

The three procedures above apply **only when the new version can still read the existing physical files**. A full cluster shutdown does not convert file formats. If formats differ, plan [data migration](#storage-format-migration) first.

---

<a id="standard-edition"></a>

## Standard Edition upgrade {#standard-edition-upgrade}

Stop the server, replace the package, and restart. Apply this procedure only to supported version transitions that can open the existing physical database files. If the transition requires data conversion or export/import, follow the release-specific migration procedure first.

### Preparation {#preparation}

1. **Verify the backup.** Use a supported BACKUP command and test restoration in a separate environment. Simply copying a live data directory does not establish that you can restore the database.

2. **Finish ingestion.** Complete all active Append or INSERT operations and record the last successful row.

3. **Check the current version.** Run this from a terminal set to the server installation home.
   ```bash
   machbased -v
   ```

### Procedure {#procedure}

#### 1. Stop the server {#1-stop-the-server}

```bash
machadmin -s
# Machbase server shut down successfully.
```

<a id="2-preserve-the-existing-package-and-configuration-ref"></a>

#### 2. Preserve the existing package and configuration {#2-preserve-the-existing-package-and-configuration}

Retain the current configuration and license as well as executables and libraries in a separate location. Check that the destinations below do not already contain an earlier backup.

```bash
cp -a "$MACHBASE_HOME/bin" "$MACHBASE_HOME/bin.bak"
cp -a "$MACHBASE_HOME/lib" "$MACHBASE_HOME/lib.bak"
cp -a "$MACHBASE_HOME/conf" "$MACHBASE_HOME/conf.bak"
```

**Preserve the data directory (`dbs/`) and any separately configured `DBS_PATH`.** The preceding copies retain the executables and configuration. Keep a separate database backup. Once the new version has modified data, restoring old executables alone may leave the database unusable. Follow the backup and restore procedure you have verified.

#### 3. Extract and apply the new package {#3-extract-and-apply-the-new-package}

Extract the new package into a separate working directory and inspect its contents and configuration changes first.

```bash
upgrade_stage=$(mktemp -d)
tar zxf machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz -C "$upgrade_stage"
```

Extraction alone does not replace executables in the existing installation. The following example applies executables, libraries, and headers from a Standard tarball containing `bin/`, `lib/`, and `include/`. Confirm that the server is stopped first. If any command fails, do not proceed to server startup.

```bash
(
  set -e
  test -n "$MACHBASE_HOME"
  test -x "$upgrade_stage/bin/machbased"
  test -d "$upgrade_stage/lib"
  test -d "$upgrade_stage/include"
  test -d "$MACHBASE_HOME/bin"
  test -d "$MACHBASE_HOME/lib"
  test -d "$MACHBASE_HOME/include"
  cp -a "$upgrade_stage/bin/." "$MACHBASE_HOME/bin/"
  cp -a "$upgrade_stage/lib/." "$MACHBASE_HOME/lib/"
  cp -a "$upgrade_stage/include/." "$MACHBASE_HOME/include/"
  "$MACHBASE_HOME/bin/machbased" -v
)
```

Preserve the existing `conf/machbase.conf`, license, and data at the actual `DBS_PATH`, and merge new configuration entries into the existing configuration. Copying replaces distribution files with matching names but does not automatically remove files present only in the old version. Select SDK and plugin files explicitly for the new version, and consult the release instructions for additional replacements and removals. Start the server only after checking the reported binary version and reviewing the configuration.

#### 4. Start the server {#4-start-the-server}

```bash
machadmin -u
# Machbase server started successfully.
```

#### 5. Check the version {#5-check-the-version}

```bash
machbased -v

# Connect to the server.
machsql -s 127.0.0.1 -P 5656 -u SYS
```

```sql
SELECT EDITION, BINARY_DB_MAJOR_VERSION, BINARY_DB_MINOR_VERSION FROM V$VERSION;
```

The two numbers above describe file formats. Check the actual server build on the same connection.

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

If the version or data differs from expectations, check the target home, restore status, and logs before resuming ingestion.

### Important constraints {#important-constraints}

- Do not delete `dbs/` or initialize it with `machadmin -d`.
- Minor-version upgrades may require database file migration. Read the release notes.
- On Windows, stop the Machbase service before applying the new package or installer.

---

<a id="cluster-edition"></a>

## Cluster Edition upgrade {#cluster-edition-upgrade}

Choose a method based on whether you can interrupt service.

| Method | Service interruption | Suitable situations |
|------|-----------|------------|
| [Online upgrade](/dbms/operations/install/upgrade/#cluster-edition-online) | Sequential Broker/Warehouse restarts | Replacing only Brokers and Warehouses |
| [Full-stop upgrade](/dbms/operations/install/upgrade/#cluster-edition-full-stop) | Cluster outage | When every role must be replaced and physical compatibility is confirmed |

### Common precautions {#common-precautions}

- Do not run DDL or DELETE during the upgrade.
- Do not concurrently add, start, stop, or remove nodes.
- Online upgrades cover Brokers and Warehouses. To replace the Coordinator, Deployer and Lookup nodes as well, use a full cluster shutdown upgrade.
- Before upgrading, back up and test recovery in a separate environment.

---

<a id="cluster-edition-online"></a>

### Online upgrade {#online-upgrade}

Upgrade Brokers and Warehouses in sequence while the cluster runs. Restarting the last Broker can disconnect clients, and a Warehouse group may temporarily become read-only. To replace all binaries, including Coordinator, Deployer, and Lookup, follow the [full shutdown upgrade](/dbms/operations/install/upgrade/#cluster-edition-full-stop).

#### Procedure {#procedure-2}

##### 1. Change the package in cluster.yaml {#1-change-the-package-in-cluster-yaml}

Set `cluster.package.name` and `cluster.package.origin_path` to the new package. When package contents change, assign distinct names to both the package and archive file.

```yaml
cluster:
  package:
    name: machbase-v8.7.0
    origin_path: /home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz
```

`registered_path` is the Coordinator package-repository path recorded by `machclusterctl export`. Use `origin_path` to specify the upgrade archive.

##### 2. Inspect the execution plan {#2-inspect-the-execution-plan}

```bash
machclusterctl upgrade -f cluster.yaml --online --dry-run --verbose
```

##### 3. Run the online upgrade {#3-run-the-online-upgrade}

```bash
machclusterctl upgrade -f cluster.yaml --online --yes --verbose
```

Omitting `--online` also selects online mode, but specifying it makes the operational procedure explicit.

##### 4. Check overall status {#4-check-overall-status}

```bash
machclusterctl status
```

#### Manual upgrade reference {#manual-upgrade-reference}

When calling `machcoordinatoradmin --upgrade-node` directly, specify both the target node and the package name.

```bash
machcoordinatoradmin --upgrade-node=192.168.1.11:5401 --package-name=machbase-v8.7.0
```

Online upgrades cover only Brokers and Warehouses. Upgrading the sole remaining Broker may disconnect clients for the duration of that upgrade.

Test reconnection, retries, and write delays even in online mode. Use a full shutdown when protocol compatibility changes or all roles need matching binaries.

Check the role-specific states and versions of all target nodes, then validate representative queries, input, and replication.

---

<a id="cluster-edition-full-stop"></a>

### Full-stop upgrade {#full-stop-upgrade}

Shut down the entire cluster and upgrade all nodes together. Use this when all binaries, including Coordinator, Deployer, and Lookup, must be replaced and the existing physical database is compatible.

#### Procedure {#procedure-3}

##### 1. Finish client activity {#1-finish-client-activity}

Verify that all INSERT, APPEND and SELECT operations have completed.

##### 2. Change the package in cluster.yaml {#2-change-the-package-in-cluster-yaml}

Set `cluster.package.name` and `cluster.package.origin_path` to the new package. There must be no pending topology changes, such as node additions, removals, or port changes. Apply topology changes with `apply` before running the upgrade.

`machclusterctl upgrade --full-stop` replaces the package in every node home, including Coordinator and Deployer. Set `origin_path` to a complete Cluster package containing `machcoordinatoradmin` and `machdeployeradmin`.

##### 3. Inspect the execution plan {#3-inspect-the-execution-plan}

```bash
machclusterctl upgrade -f cluster.yaml --full-stop --dry-run --verbose
```

##### 4. Run the full-stop upgrade {#4-run-the-full-stop-upgrade}

```bash
machclusterctl upgrade -f cluster.yaml --full-stop --yes --verbose
```

With the entire cluster stopped, `machclusterctl` extracts the package into a temporary staging location and applies it to the node homes.

#### Manual deployment reference {#manual-deployment-reference}

For manual deployment, register the new package with the Coordinator.

```bash
machcoordinatoradmin --add-package=machbase-v8.7.0 \
  --file-name=/home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz
```

Stop Warehouse → Broker → Lookup → Deployer → Coordinator in that order.

```bash
machcoordinatoradmin --shutdown-node=192.168.1.13:5501
machcoordinatoradmin --shutdown-node=192.168.1.14:5501
machcoordinatoradmin --shutdown-node=192.168.1.11:5401
machcoordinatoradmin --shutdown-node=192.168.1.10:5301
machdeployeradmin --shutdown
machcoordinatoradmin --shutdown
```

When replacing packages in node homes, preserve `conf/machbase.conf` and the `dbs/`, `meta/`, and `package/` directories. Extract the package in a separate working location, then replace files while excluding the paths that must be retained.

Start Coordinator → Deployer → Lookup → Broker → Warehouse in that order.

```bash
machcoordinatoradmin --startup
machdeployeradmin --startup
machcoordinatoradmin --startup-node=192.168.1.10:5301
machcoordinatoradmin --startup-node=192.168.1.11:5401
machcoordinatoradmin --startup-node=192.168.1.13:5501
machcoordinatoradmin --startup-node=192.168.1.14:5501
```

After restarting, synchronize Broker and Warehouse package metadata with the new package name.

```bash
machcoordinatoradmin --upgrade-node=192.168.1.11:5401 --package-name=machbase-v8.7.0
machcoordinatoradmin --upgrade-node=192.168.1.13:5501 --package-name=machbase-v8.7.0
machcoordinatoradmin --upgrade-node=192.168.1.14:5501 --package-name=machbase-v8.7.0
```

##### 5. Check status {#5-check-status}

```bash
machclusterctl status
```

Before resuming service, verify Broker connections, representative reads and writes, replication, license, and configuration as well as node status. Compare [installation validation](/dbms/operations/install/validation-checklist/) with the pre-upgrade record. Retain the previous package, configuration, and backup until verification is complete.

#### Important constraints {#important-constraints-2}

- A major-version upgrade may change the database file format. Read the release notes and take a backup before upgrading.
- Do not delete or initialize `conf/machbase.conf`, `dbs/`, `meta/`, or `package/`.

## Physical META versions for an 8.7 to 9.0 upgrade {#physical-meta-versions-for-an-8-7-to-9-0-upgrade}

{{< dbms_since "v9.0.0" >}}

META is the internal format for structural information such as tables and indexes. A server upgrade requires a physical format compatibility check.

| Source | Target | Reuse physical database or backup directly |
|---|---|---|
| 8.7 META 17.0 | 9.0 Standard META 19.0 | No |
| 8.7 META 17.0 | 9.0 Cluster META 18.0 | No |

An 8.7 database or backup cannot satisfy the META major and minor version checks for startup, MOUNT, or physical RESTORE. Review [version compatibility](/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta) and avoid pointing the new binaries at the existing database.

## Migrate data across storage formats {#storage-format-migration}

{{< dbms_version_status "unsupported" "v9.0.0" >}} [Properties discontinued in 9.0.0](/dbms/reference/configuration/configuration/#removed-properties-900)

The old catalog is not converted automatically. **Logical migration** extracts structures and values from the old server and reloads them into tables in the new version.

1. **Preserve the old server.** Record its version, table definitions, indexes, accounts, privileges, baseline counts, and time ranges. Separately verify that the previous version can restore the pre-upgrade backup.
2. **Export using tools the old server supports.** Preserve data types and timestamp precision with [machloader](/dbms/reference/command-line-tools/machloader/) or the appropriate SDK query API. `COPY TO FILE` is a 9.0 feature unavailable in 8.7.
3. **Prepare a new database in a separate home and data path.** Remove the obsolete settings below, create the target edition’s schema, and check column order, keys, constraints, and defaults.
4. **Reload a small sample first.** On 9.0 Standard Edition, use [VALIDATE](/dbms/sql/syntax/validate/) to check for conversion failures, duplicates, and overlong values. Compare empty strings with NULL as well.
5. **Choose a write cutover point.** Apply rows added after the original export separately. Use the last timestamp and key to find gaps and duplicates. If results differ, keep the original environment and rollback options available until you resolve the cause.
6. **Compare the complete results.** Check row counts, timestamp ranges, key aggregates, privileges, and application queries over the same range as the source. On Cluster Edition, also verify [replication by group](/dbms/operations/install/validation-checklist/#cluster).

### Reusing an old configuration file {#reusing-an-old-configuration-file}

The following seven keys were removed in 9.0. Leaving them in the new `machbase.conf` causes unknown-key errors. Remove them before startup and keep the old version’s original file separately.

- `TRANSACTION_BUSY_TIMEOUT_MS`
- `TRANSACTION_SYNCHRONOUS`
- `TRANSACTION_JOURNAL_MODE`
- `META_SYNCHRONOUS`
- `META_JOURNAL_MODE`
- `SQLITE_TRACE_FAILURE`
- `SQLITE_LONG_TERM_INTERVAL`

{{< dbms_version_status "unsupported" "v9.0.0" >}} In 8.5 and 8.7, `COLLECTOR_TIMEOUT_SEC` set the Collector timeout (default 30 seconds). Version 9.0 still accepts the key for configuration compatibility and shows it in `V$PROPERTY`, but ignores the value.

[Support ending in 9.0.0](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)

## Checks after migration to 9.0 {#upgrade-90-check}

{{< dbms_since "v9.0.0" >}}

- After a DDL error, query the same table to see whether earlier DML was committed.
- Compare fractional seconds and `Z` in date inputs with the time zone and precision of stored results.
- Send one SQL statement per execution request and check result types and error codes with the supported SDK.
- Resume service after verifying queries, writes, and retry behavior.

[Change matrix](/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)
