---
type: dbms
title: Register sensors with tagmetaimport
weight: 120
toc: true
description: Import the locations and states of three sensors from CSV. Compare success and failure counts on the first run and on replay.
nextstep: tables/tag/data-input-mutation
aliases:
  - /dbms/tag-table-usage/tagmetaimport/
  - /dbms-9.0/tag-table-usage/tagmetaimport/
---

{{< dbms_since >}}

Register the sensors before taking the first measurement. A successful import leaves **3 sensors and 0 readings**.
Loading this file into the same table again conflicts with existing names.

| Step | Target to use | Expected result |
|---|---|---|
| Table creation | `ch5_meta_import` | Check the order of `location` and `status` |
| CSV input | `-t _CH5_META_IMPORT_META` | 3 successful rows excluding the header |
| List registrations | `ch5_meta_import METADATA` | One row per sensor, 3 in all |
| Reset attributes | UPDATE or UPSERT on METADATA | Apply new values only to the selected entries |

<a id="metadata-import-tagmetaimport-tag"></a>

## Register metadata with tagmetaimport {#register-metadata-with-tagmetaimport}

`tagmetaimport` passes the specified `-t` unchanged to `machloader`. For this exercise, explicitly
set `-t _CH5_META_IMPORT_META`. Supplying only `-t ch5_meta_import` does not automatically select
METADATA. In SQL, use `ch5_meta_import METADATA` for queries and changes.

## 1. Prepare the table {#1-prepare-the-table}

Run this SQL in an exercise database without conflicting objects.

```sql
CREATE TAG TABLE ch5_meta_import (
    name VARCHAR(40) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
) METADATA (
    location VARCHAR(40),
    status VARCHAR(20)
);
```

## 2. Prepare CSV {#2-prepare-csv}

Save the following as `ch5_metadata.csv` on the client.

```csv
name,location,status
TEMP_001,Building-A/F1,READY
TEMP_002,Building-A/F2,STOP
TEMP_003,Building-B/F3,READY
```

Put the tag name first, followed by values in METADATA declaration order. Omit the DATA time and
value fields and system columns `_ID` and `_LAST_UPDATE_TIME`. For a header, specify `-H`. A header
alone does not map arbitrary column orders automatically.

## 3. Import and verify {#3-import-and-verify}

{{< callout type="info" >}}
Run the first command of this step in the **client shell, outside the SQL prompt**. If you create
the table and immediately run the following queries, even the registration list has 0 rows. If
the tool fails, stop before the update exercise.
{{< /callout >}}

Set the address and account for your practice server. Run with `MACHBASE_HOME` and the library
environment for the installed 9.0 package.

```bash
tagmetaimport -s 127.0.0.1 -P 5656 -u SYS -p MANAGER \
  -t _CH5_META_IMPORT_META -d ch5_metadata.csv -H \
  -l ch5_import.log -b ch5_import.bad
```

Confirm 3 successes and 0 failures on the first run, then return to the SQL window connected to
the same database. The METADATA query below returns three rows, `TEMP_001`, `TEMP_002` and `TEMP_003`.
Since no readings have been inserted, `COUNT(*)` in the second query returns 0.

```sql
SELECT name, location, status, _last_update_time
  FROM ch5_meta_import METADATA ORDER BY name;
SELECT COUNT(*) FROM ch5_meta_import;
```

## 4. Existing tags and reruns {#4-existing-tags-and-reruns}

Continue only after checking **all three rows** in the METADATA query above. If you skip CSV registration,
the update to `TEMP_001` has no target, and the duplicate key example creates `TEMP_002` as a new
tag. With only one row at the end, you cannot verify that an existing registration was updated.

Reloading the same file does not update existing tags automatically. This path uses ordinary METADATA
INSERT, so duplicate tags count as failed rows. Expect 0 successes and 3 failures on the second
run, with existing attributes unchanged. Check the success and failure counts and the bad and log
files alongside the exit status.

For a file mixing new and invalid rows, do not assume one transaction covers the whole file. Check
the tags already loaded, then correct and retry only the failed rows. Use explicit UPDATE or a
supported UPSERT to change existing attributes.

```sql
UPDATE ch5_meta_import METADATA SET status = 'DONE' WHERE name = 'TEMP_001';
INSERT INTO ch5_meta_import METADATA VALUES ('TEMP_002', 'Building-C/F2', 'READY')
ON DUPLICATE KEY UPDATE;
SELECT name, location, status FROM ch5_meta_import METADATA ORDER BY name;
```

TEMP_001 changes to DONE. TEMP_002 changes to Building-C/F2 and READY. The modification time changes
only when a value actually changes. Repeating the same value preserves it. The `tagmetaimport`
tool does not automatically perform an UPSERT.

## Cleanup and related documentation {#cleanup-and-related-documentation}

After checking results, run `DROP TABLE ch5_meta_import;` to remove only
the exercise table. Remove CSV, log, and bad files after confirming they
are no longer needed for reprocessing.

See the [tagmetaimport Reference](/dbms/reference/command-line-tools/tagmetaimport/)
for options and [TAG Metadata](/dbms/tables/tag/tag-metadata/) for SQL registration and change rules.
