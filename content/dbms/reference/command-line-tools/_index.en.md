---
type: dbms
title: "Command-line tools"
description: "Find terminal commands for SQL connections, file loading, server administration, and cluster operations."
weight: 40
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/
---

A **command-line tool** is a program you run by typing its name and options in a terminal. Use
`machadmin` to check server status, `machsql` to connect and execute SQL, and `machloader` to
load rows from a file.

{{< dbms_since >}}

Run command-line tools in an **operating system terminal**. If you see `Mach>`, you are in the SQL client. Leave it with `EXIT;` or open another terminal to run the command.

## Choose a tool for the task {#choose-a-tool-for-the-task}

| Question | Tool and first check | Where to run it |
|---|---|---|
| Is the server running? | [machadmin](/dbms/reference/command-line-tools/machadmin/) · `machadmin -e` | Server with the target installation home selected |
| Which server and database am I connected to? | [machsql](/dbms/reference/command-line-tools/machsql/) · Verify the connection details, then run `SELECT * FROM V$VERSION;`. | Client |
| How do I transfer a CSV file on this computer? | [csvimport / csvexport](/dbms/reference/command-line-tools/csvimport-csvexport/) · Check for a header. | Client that reads or writes the file |
| How do I preserve data types and date formats? | [machloader](/dbms/reference/command-line-tools/machloader/) · Check the format file. | Client that reads or writes the file |
| How do I register sensor names and units in advance? | [tagmetaimport](/dbms/reference/command-line-tools/tagmetaimport/) · Check metadata column order. | Client with the CSV file |
| How do I check the status of cluster nodes? | [machclusterctl](/dbms/reference/command-line-tools/machclusterctl/) · `machclusterctl status` | Primary Coordinator management shell |

PUT and GET are [machsql commands](/dbms/reference/command-line-tools/machsql/#put). Applications call dedicated APIs. [Native SDK transfers](/dbms/connect/stage-transfer/)

{{< dbms_since "v9.0.0" >}}
In Standard, use [VALIDATE COPY](/dbms/ingestion/validate-load/) to validate a file the database server can access directly before writing any rows. SQL resolves file paths and read permissions on the server. `machloader` reads the file on the client.

## Tools {#tools}

| Tool | Edition | Description |
|------|--------|------|
| [machadmin](/dbms/reference/command-line-tools/machadmin/) | Standard / Cluster | Server startup/shutdown, database creation/deletion, and license management |
| [machsql](/dbms/reference/command-line-tools/machsql/) | Standard / Cluster | Interactive SQL terminal |
| [machloader](/dbms/reference/command-line-tools/machloader/) | Standard / Cluster | Import/export of CSV and other text files |
| [csvimport / csvexport](/dbms/reference/command-line-tools/csvimport-csvexport/) | Standard / Cluster | Simple CSV import/export wrappers |
| [tagmetaimport](/dbms/reference/command-line-tools/tagmetaimport/) | Standard / Cluster | Bulk TAG table metadata import |
| [machclusterctl](/dbms/reference/command-line-tools/machclusterctl/) | Cluster | Cluster-wide startup, shutdown, and management |
| [machcoordinatoradmin](/dbms/reference/command-line-tools/machcoordinatoradmin/) | Cluster | Coordinator node management and cluster configuration |
| [machdeployeradmin](/dbms/reference/command-line-tools/machdeployeradmin/) | Cluster | Deployer node management |

## Distinguish machsql connection options from management commands {#distinguish-machsql-connection-options-from-management-commands}

The table lists connection options for `machsql`. Other tools can use different options and defaults, so check the relevant option reference or `--help` output. For example, **`machsql -s` sets the server address**, and **`machadmin -s` stops the server**. Similarly, `machsql -f` runs a SQL file, and `machadmin -f` shows license information.

| Option | Default | Description |
|------|--------|------|
| `-s`, `--server` | 127.0.0.1 | Server IP address |
| `-P`, `--port` | 5656 | Server port |
| `-u`, `--user` | SYS | Username |
| `-p`, `--password` | MANAGER in the initial account example | User password. Omit it to enter the password interactively. |

## Tool location {#tool-location}

Tools included in the installation package are in `$MACHBASE_HOME/bin/`. Availability depends on the installed edition and package.

```bash
ls "$MACHBASE_HOME/bin/"
# machadmin  machsql  machloader  csvimport  csvexport  tagmetaimport  ...
```

If `$MACHBASE_HOME/bin` is in PATH, run each tool by name.

```bash
export PATH="$MACHBASE_HOME/bin:$PATH"
command -v machsql
command -v machadmin
```

If both paths point to the intended installation home, continue to [Connect and run your first query](/dbms/getting-started/quick-start/).

## WebAdmin / MWA {#webadmin--mwa}

{{< dbms_version_status "unsupported" "v8.7.0" >}} Migrate procedures and startup scripts that used WebAdmin or the static ClusterAdmin UI in 8.5 to the server and cluster command-line tools.

[Migration from 8.5](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## Collector {#collector}

{{< dbms_version_status "unsupported" "v9.0.0" >}} Collector tools in 8.5 and 8.7 included `machcollector`, `machcollectord`, `machcollectoradmin` and the regular expression utility `machregex`. Record the collection paths, parsing rules and targets before upgrading.

[Support ending in 9.0.0](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)
