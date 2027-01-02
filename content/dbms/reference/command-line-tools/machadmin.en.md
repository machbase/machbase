---
type: dbms
title: "machadmin"
weight: 10
toc: true
description: "Check server status and choose the command for startup, shutdown, database creation, restore, or license management."
nextstep: operations/install/validation-checklist
aliases:
  - /dbms-9.0/reference/command-line-tools/machadmin/
---

{{< dbms_since >}}

Run `machadmin` on the server. First verify the **target installation home and data path**. On a host with several instances, selecting the wrong home can lead you to misread the server status or stop a different database.

## Checking server status {#checking-server-status}

On Linux, compare the installation home and executable selected in the current terminal.

```bash
printf 'MACHBASE_HOME=%s\n' "$MACHBASE_HOME"
command -v machadmin
machadmin -e
```

| Result | Meaning and next step |
|---|---|
| `Machbase server is running with PID(14098).` | The command shows a PID. The number varies between runs. Continue with the [SQL connection check](/dbms/operations/install/validation-checklist/#connect). |
| `Machbase server is not running.` | Check the target home and startup log. If a database already exists, do not run `-c` to check its status. |
| Other error | Check which account started the server, its home settings and permissions. Record the first message. |

## Options {#options}

```bash
machadmin --help
```

| Option | Behavior |
|---|---|
| `-e`, `--check` | Check whether the server process is running. |
| `-u`, `--startup` | Start the server |
| `--recovery[=simple,complex,reset]` | Set the recovery mode at startup. The default is `simple`. |
| `-s`, `--shutdown` | Shut down the server normally |
| `-k`, `--kill` | Force server termination |
| `-c`, `--createdb` | Create a physical database |
| `-d`, `--destroydb` | Delete the physical database. |
| `-i`, `--silent` | Reduce output, including the banner. |
| `-r`, `--restore` | Restore a database from backup. |
| `-x`, `--extract` | Convert a backup file to a backup directory. |
| `-w`, `--viewimage` | Inspect backup image file information. |
| `-t`, `--licinstall` | Install a license file |
| `-f`, `--licinfo` | Show installed license information. |
| `--home-path=path` | Specify the installation home to manage. |

## Start the server {#start-the-server}

If installation is complete and the database already exists, run the following command.

```bash
machadmin -u
```

When you see `Machbase server started successfully.`, confirm the status with `machadmin -e`. If startup fails, check the logs and paths in [Server startup problems](/dbms/troubleshooting/server-connection/).

### Specifying a recovery mode {#specifying-a-recovery-mode}

Startup recovery modes and `-r`, which restores a database from backup, serve different purposes. Choose the appropriate command from the alternatives below. Preserve the original data and server logs before recovery.

| Mode | Startup command | Purpose |
|---|---|---|
| `simple` | `machadmin -u --recovery=simple` | Default recovery after a normal shutdown |
| `complex` | `machadmin -u --recovery=complex` | Recovery after an abnormal stop such as power loss. It can take longer than the default mode. |
| `reset` | `machadmin -u --recovery=reset` | Full check. **Some data may be lost.** |

If default recovery fails, review the error and backup status first. A failed startup alone is no reason to run `reset` repeatedly.

## Stop the server {#stop-the-server}

Let active clients finish their writes before requesting a normal shutdown.

```bash
machadmin -s
```

Check for `Machbase server shut down successfully.` and confirm that the process has stopped. `machadmin -k` forcibly terminates the process. The next startup may require recovery, so use it only when a normal shutdown is impossible and you understand the impact.

## Creating and deleting the database {#creating-and-deleting-the-database}

On a **new installation**, verify that `DBS_PATH` is reserved for the new database, then run this command once.

```bash
machadmin -c
```

`Database created successfully.` confirms that creation finished. Start the server before connecting. To add only a logical database, see [CREATE DATABASE](/dbms/sql/syntax/database-syntax/).

**`machadmin -d` deletes the physical database for this instance.** To restart, disconnect or remove a single practice table, use the procedure for that task. Check the existing data and backups first. Only when retiring the instance should you compare the target path with the deletion prompt and proceed.

## Restoring the database {#restoring-the-database}

For an [offline restore](/dbms/operations/admin/backup-restore-mount/#offline-restore-2), stop the target server. Use a separate empty restore home and verify that neither that home nor the actual `DBS_PATH` overlaps with the source. Do not create a new database before restoring.

```bash
machadmin -r /path/to/backup
```

[Chapter 16 · Backup and restore](/dbms/backup/) · Even with one DB, omitting the name saves the entire instance. Specify the name as in `BACKUP DATABASE MACHBASEDB` for mounts and online restore.

For Standard 9.0 instance recovery use an actual URI such as `machadmin -r s3://my-bucket/archives/server/inc1`. Offline recovery cannot resolve @STAGE. [Home and credentials](/dbms/backup/offline/)

For example, if the backup is at `/home/mach/backup/machbase_backup_20240101`, use that absolute path. If the command fails, leave the server stopped and check the exit code and logs. After success, compare row counts, important business keys and time ranges in the required tables with the source.

## Manage licenses {#manage-licenses}

Check the currently installed license.

```bash
machadmin -f
```

Specify the actual path to the issued file only when installing a new license.

```bash
machadmin -t /path/to/license.dat
```

Run `machadmin -f` again to verify installation. If an edition change requires new resource settings, schedule a normal restart. See [Installing a license](/dbms/operations/install/pre-install-preparation/#license) for SQL installation and verification steps.

## Silent mode {#silent-mode}

Use `-i` to reduce output in scripts. `machadmin -i -e` checks status, `machadmin -i -u` starts the server and `machadmin -i -s` requests a normal shutdown. Do not call start and stop in succession. Always check each command’s exit code and the server state, even with reduced output.

## Examples {#examples}

| Purpose | Procedure |
|---|---|
| New server installation | Verify `-c` succeeded → `-u` → `-e` → connect with SQL |
| Planned shutdown | `-e` → finish ingestion → `-s` → verify process exit |
| Replace the license after shutdown | Verify `-s` succeeded → `-t new_license.dat` → `-f` → `-u` → `-e` |
| Database restore | Isolate the target paths → verify `-r` succeeded → `-u` → verify tables and data |
