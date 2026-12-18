---
type: dbms-v2
title: "csvimport / csvexport"
description: "Check file locations, headers, and column order when loading CSV data into a table or exporting it to a local file."
nextstep: reference/command-line-tools/machloader
weight: 40
toc: true
original: /dbms/reference/command-line-tools/csvimport-csvexport/
---

{{< dbms_since >}}

These tools simplify CSV operations with [machloader](/dbms-v2/reference/command-line-tools/machloader/). **File paths refer to the computer where you run the command.** Even when connecting to a remote database, the tools look for `data.csv` on the client.

| Purpose | Choice | Important constraints |
|---|---|---|
| Add rows to an existing table | `csvimport` | Check input column order and types. |
| Import a file with a header | `csvimport -H` | Exclude the first row from the data. |
| Export with a header | `csvexport -H` | Write column names on the first row. |
| Preserve column definitions or date formats | [Use a format file](/dbms-v2/reference/command-line-tools/machloader/#using-schema-files) | Import and export with the same schema. |
| Validate a server file before loading | [VALIDATE COPY](/dbms-v2/ingestion/validate-load/) | In 9.0 Standard the server needs permission to read the file. |

Each example below is independent. Avoid importing the same file repeatedly with different commands. `SYS` and `MANAGER` illustrate the initial practice account. Use the account issued to you in your own environment.

## csvimport {#csvimport}

Import a CSV file into a Machbase table.

### Options {#options}

| Option | Description |
|------|------|
| `-t`, `--table=TABLE_NAME` | Target table name |
| `-d`, `--data=DATA_FILE` | CSV file to import |
| `-s`, `--server=SERVER` | Server IP address (defaults to 127.0.0.1) |
| `-P`, `--port=PORT` | Server port (defaults to 5656) |
| `-u`, `--user=USER` | Username (defaults to SYS) |
| `-p`, `--password=PASSWORD` | User password (defaults to MANAGER) |
| `-H` | Treat the first CSV row as a header and exclude it from ingestion |
| `-C` | Create the table if missing (with `-H`, use header values as column names) |
| `-m`, `--mode=MODE` | Import mode, either `append` (default) or `replace` |
| `-a`, `--atime` | Include `_ARRIVAL_TIME` |
| `-F`, `--dateformat=DATEFORMAT` | Date format for datetime columns |
| `-l`, `--log=LOG_FILE` | Execution log file |
| `-b`, `--bad=BAD_FILE` | Bad file containing rejected source rows |
| `-I`, `--silent` | Run without banner or status output |

### Basic usage {#basic-usage}

Append a CSV file without a header to an existing table. Replace `table_name` and `data.csv` with your table name and file path.

```bash
csvimport -t table_name -d data.csv
```

The next two forms use positional arguments for the same import. Use only one of them.

```bash
csvimport table_name data.csv
csvimport data.csv table_name
```

### Header handling {#header-handling}

If the first line contains column names, include `-H`. For example, the following file contains two data rows.

```csv
id,label
1,pump
2,fan
```

Make sure `ID` and `LABEL` appear in that order in the existing table. `-H` skips the first record without reordering columns by name. If the orders differ, consider [BY NAME](/dbms-v2/sql/syntax/validate/#mapping).

```bash
csvimport -t table_name -d data.csv -H
```

### Automatic table creation {#automatic-table-creation}

Use `-C` only when it is safe to create a table. The examples cover files without and with headers.

```bash
# Generate column names c0, c1, ...
csvimport -t table_name -d data.csv -C

# Use CSV header values as column names
csvimport -t table_with_header -d data.csv -C -H
```

The examples above create LOG tables and give every column the type `VARCHAR(32767)`. If you need numeric calculations on IDs or measurements, create the table beforehand with the intended types.

### Replace mode {#replace-mode}

**This operation clears existing data first.** To keep adding rows, use the default `append` mode. Before replacing data, confirm that the target has a recoverable backup and that the input is error-free. Reimporting an entire file with `replace` to fix a few duplicate rows can erase existing records.

```bash
csvimport -t table_name -d data.csv -m replace
```

### Specifying a server connection {#specifying-a-server-connection}

```bash
csvimport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t sensor_data -d data.csv
```

## csvexport {#csvexport}

Export a table to a CSV file on the client. Choose a name different from the input file, then check write access and free space at the output location.

### Options {#options-2}

| Option | Description |
|------|------|
| `-t`, `--table=TABLE_NAME` | Table to export |
| `-d`, `--data=DATA_FILE` | Output CSV filename |
| `-s`, `--server=SERVER` | Server IP address (defaults to 127.0.0.1) |
| `-P`, `--port=PORT` | Server port (defaults to 5656) |
| `-u`, `--user=USER` | Username (defaults to SYS) |
| `-p`, `--password=PASSWORD` | User password (defaults to MANAGER) |
| `-H` | Write column names as the CSV header |
| `-a`, `--atime` | Include `_ARRIVAL_TIME` |
| `-F`, `--dateformat=DATEFORMAT` | Date format for datetime columns |
| `-l`, `--log=LOG_FILE` | Execution log file |
| `-I`, `--silent` | Run without banner or status output |

### Basic usage {#basic-usage-2}

```bash
csvexport -t table_name -d output.csv
```

You can also use positional arguments without options.

```bash
csvexport table_name output.csv
csvexport output.csv table_name
```

### Exporting with a header {#exporting-with-a-header}

Write column names as the first row (header) of the CSV file.

```bash
csvexport -t table_name -d output.csv -H
```

### Exporting `_ARRIVAL_TIME` {#exporting-arrival-time}

```bash
csvexport -t table_name -d output.csv -a
```

## Examples {#examples}

Choose the import command that matches whether the file has a header. Before appending, record the current row count in the target.

```bash
# Basic import
csvimport -t sensor_data -d sensor_20240101.csv
```

```bash
# Import CSV with a header
csvimport -t sensor_data -d sensor_20240101.csv -H

# Export all data, including a header
csvexport -t sensor_data -d export_20240101.csv -H

# Import with log files
csvimport -t sensor_data -d data.csv -H \
    -l import.log -b import.bad

# Export from a remote server
csvexport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t sensor_data -d remote_export.csv -H -a
```


## Verify results {#verify-results}

- If you imported the `id,label` file above successfully into an empty table, expect **2 rows**.
- If any rows failed, inspect the `-l` log and `-b` file first. Identify the rows already stored before retrying.
- In the exported file, check the header and the data row count separately. Exclude the first line created by `-H` when counting measurements.
