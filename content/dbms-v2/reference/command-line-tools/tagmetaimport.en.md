---
type: dbms-v2
title: "tagmetaimport"
description: "Register sensor names and units in advance. Distinguish duplicate input from a change to an existing value."
nextstep: tables/tag/tagmetaimport
weight: 50
toc: true
original: /dbms/reference/command-line-tools/tagmetaimport/
---

{{< dbms_since >}}

Preregister tag names, units and locations from a CSV file. Use a separate ingestion step for sensor timestamps and readings. To edit attributes of existing tags, see [Updating metadata](/dbms-v2/tables/tag/tag-metadata/).

| Item | Name in this example | Purpose |
|---|---|---|
| Logical TAG table used in SQL | `meta_demo_tag` | Define the table, query metadata and change it. |
| Target passed to `tagmetaimport -t` | `_META_DEMO_TAG_META` | Specify where to insert metadata. |
| Input file on the machine running the tool | `tag_meta.csv` | List name, unit and location in that order. |

For a logical table named `sensor_tag`, the tool’s target is `_SENSOR_TAG_META`. The examples below use `meta_demo_tag` to avoid confusion with tables from other exercises. If you change the table name, also change the name passed to `-t`.

The tool inserts new rows. It does not automatically update existing tags. The file is not committed as a single transaction, so earlier successful rows can remain after an error.

## Options {#options}

```bash
tagmetaimport -h
```

| Option | Description |
|------|------|
| `-s`, `--server=SERVER` | Server IP address (defaults to 127.0.0.1) |
| `-P`, `--port=PORT` | Server port (defaults to 5656) |
| `-u`, `--user=USER` | Username (defaults to SYS) |
| `-p`, `--password=PASSWORD` | User password (defaults to MANAGER) |
| `-t`, `--table=TABLE_NAME` | Name of the metadata storage table. For the logical table meta_demo_tag, specify _META_DEMO_TAG_META. |
| `-d`, `--data=DATA_FILE` | Metadata CSV path |
| `-l`, `--log=LOG_FILE` | Log file path |
| `-b`, `--bad=BAD_FILE` | Path to the file for rejected input records |
| `-H`, `--header` | Treat the first CSV row as a header |
| `-D`, `--delimiter=DELIMITER` | Field delimiter (defaults to `,`) |
| `-E`, `--encoding=CHARSET` | File encoding (defaults to UTF8) |
| `-I`, `--silent` | Reduce progress output. Check success/failure counts in the completion summary |
| `-h`, `--help` | Display options |

## Input file format {#input-file-format}

Arrange CSV columns in the same order as the TAG table's metadata columns.

First create the following table in a new practice database. If a table with this name already exists, use a new name throughout the exercise and leave the existing table unchanged.

```sql
CREATE TAG TABLE meta_demo_tag (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE      SUMMARIZED
) METADATA (
    unit   VARCHAR(32),
    location VARCHAR(128)
);
```

After creation, connect to `machsql` as the same owner, run `DESC meta_demo_tag;` and verify that `UNIT` and `LOCATION` are present. `ERR-02024` means a table of the same name already exists. If you skip creation and continue, missing metadata columns can cause `ERR-02030`. Check the existing columns and their order first.

Save `tag_meta.csv` with a header as shown below. The file has four data rows.

```
name,unit,location
sensor_001,celsius,Building-A Floor-1
sensor_002,celsius,Building-A Floor-2
sensor_003,bar,Boiler-Room
sensor_004,rpm,Motor-Section
```

To use a file without a header, prepare `tag_meta_no_header.csv` with the following contents. Its tag names overlap with those in the previous file. Choose just one file.

```
sensor_001,celsius,Building-A Floor-1
sensor_002,celsius,Building-A Floor-2
```

## Examples {#examples}

In the operating system shell, run **only one** of the following commands, matching your file format and target server. Check that the tool connects to the same server, database and owner you used for SQL.

`SYS` and `MANAGER` below are examples for the initial practice environment. Keep your actual production password out of command history.

### Basic import {#basic-import}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta_no_header.csv
```

Omit `-H` because the file has no header. The example above has two rows to import.

### Importing CSV with a header {#importing-csv-with-a-header}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.csv -H
```

Here `-H` skips the header row. With an empty target and no duplicate names, expect 4 successes and 0 failures. The remaining examples show options for other input environments.

### Importing to a remote server {#importing-to-a-remote-server}

```bash
tagmetaimport -s 192.168.0.10 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.csv -H
```

### Tab-delimited files {#tab-delimited-files}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta.tsv -D '\t' -H
```

### File encoded in MS949 {#file-encoded-in-ms949}

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
    -t _META_DEMO_TAG_META -d tag_meta_kr.csv -E MS949 -H
```

## Behavior {#behavior}

- `-t` does not automatically convert a logical TAG name to its METADATA target. Use `_META_DEMO_TAG_META` for the logical table meta_demo_tag. Use this internal name only to identify the tool’s input target.
- Existing tag names cause ordinary METADATA INSERT errors. Check failure counts and the bad/log files.
- If measurements arrived first and already registered the name, use SQL to update the metadata.
- For a small number of new tags, run `INSERT ... METADATA` against the logical TAG table in `machsql`.

```sql
-- Insert metadata directly in machsql
INSERT INTO meta_demo_tag METADATA (name, unit, location)
VALUES ('sensor_005', 'volt', 'Panel-Room');
```

## Check import results {#check-import-results}

1. Add the success and failure counts in the completion summary and compare the sum with the number of input rows excluding the header.
2. If there are duplicates, check the names in the files written with `-l` and `-b`. Do not reload the entire source.
3. Follow [Query metadata](/dbms-v2/tables/tag/tagmetaimport/) to inspect the tags and column values that were actually registered.

## Notes {#notes}

- Create the TAG table before importing.
- CSV column order must match the TAG table's metadata column order.
- Exclude the `BASETIME` column (`time`) and `SUMMARIZED` column (`value`) from the metadata file.

Update existing values with `UPDATE meta_demo_tag METADATA ...` or an explicit SQL UPSERT. At the end of the exercise, remove only the logical table you created. Do not drop a table by the internal name passed to `-t`. For examples of new inserts and failed retries, see [Bulk metadata registration](/dbms-v2/tables/tag/tagmetaimport/). The server maintains `_LAST_UPDATE_TIME` for new metadata rows and changes to actual values.
