---
type: dbms
title: "Upload and download local files · PUT/GET"
weight: 2
toc: true
description: "Send a CSV to your personal stage, query two rows and compare the download with the original."
nextstep: stage/personal
---

{{< dbms_since "v9.0.0" >}} Standard Edition

Run **machsql on your PC**. No server OS account or shared folder is needed. PUT uploads a file and GET downloads it. Both preserve the source.

{{< dbms-path "CSV round trip" "PC · sensor.csv" "PUT → @~/inbox/" "SELECT · READ" "GET → sensor-copy.csv" >}}

> Use a [compatible server and client](/dbms/stage/transfer-errors/#support). Applications use [SDK transfer APIs](/dbms/connect/stage-transfer/). **Existing destinations are never overwritten.**

## 1. Prepare a CSV on your PC {#prepare}

[sensor.csv](/assets/dbms/stage/transfer/sensor.csv)

```csv
DEVICE,TEMP_C
pump01,21.5
pump02,23.0
```

[stage-transfer-examples.zip](/assets/dbms/stage/transfer/stage-transfer-examples.zip)

Extract the ZIP into a fresh directory. Open a terminal next to `sensor.csv`. Start with no `inbox/sensor.csv` in personal storage and no local `sensor-copy.csv`.

## 2. Upload, query and download {#roundtrip}

Run the script from a terminal or enter its statements in machsql. **Choose one method** and adjust the address, port and user.

If `MACHBASE_CONNECTION_STRING` is set, check which account it selects. In this bundle `.msql` marks scripts containing machsql commands.

```bash
machsql -s 127.0.0.1 -P 5656 -u USER1 -f 01-put-get.msql
```

[01-put-get.msql](/assets/dbms/stage/transfer/01-put-get.msql)

```text
ALTER STAGE @~ ADD DIRECTORY IF NOT EXISTS 'inbox';
PUT ./sensor.csv @~/inbox/sensor.csv;

SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@~/inbox/' ORDER BY RELATIVE_PATH;

SELECT DEVICE, TEMP_C
FROM READ('@~/inbox/sensor.csv', 'header=true', 'type.TEMP_C=DOUBLE')
ORDER BY DEVICE;

GET @~/inbox/sensor.csv ./sensor-copy.csv;
```

`@~` belongs to the connected account. Create inbox first because PUT does not create folders. The listing shows one file and READ returns two rows.

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| inbox/sensor.csv | FILE | 38 |

| DEVICE | TEMP_C |
|---|---:|
| pump01 | 21.5 |
| pump02 | 23.0 |

## 3. Verify the transfer {#verify}

```text
38 bytes uploaded successfully.
38 bytes downloaded successfully.
```

The sample is 38 bytes in UTF-8 without a BOM, with LF after every line. Other line endings change the size. Compare the bytes in your local terminal.

```bash
# Linux / macOS
cmp sensor.csv sensor-copy.csv
```

```bat
fc.exe /b sensor.csv sensor-copy.csv
```

## 4. Load the rows into a table (optional) {#load}

PUT stores a file. With create and insert privileges, use the same account to create and validate a new table. If STAGE_READINGS exists, choose a fresh name throughout.

[02-validate.sql](/assets/dbms/stage/transfer/02-validate.sql)

```sql
CREATE LOG TABLE STAGE_READINGS (DEVICE VARCHAR(32), TEMP_C DOUBLE);

VALIDATE COPY STAGE_READINGS FROM FILE '@~/inbox/sensor.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.DEVICE=VARCHAR', 'type.TEMP_C=DOUBLE') BY NAME;
SELECT COUNT(*) AS LOADED FROM STAGE_READINGS;
```

Check for errors and confirm LOADED is zero. Run the next script **once**. Repeating COPY appends the two rows again.

[02-load.sql](/assets/dbms/stage/transfer/02-load.sql)

```sql
COPY STAGE_READINGS FROM FILE '@~/inbox/sensor.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.DEVICE=VARCHAR', 'type.TEMP_C=DOUBLE') BY NAME;

EXEC TABLE_FLUSH(STAGE_READINGS);
SELECT DEVICE, TEMP_C FROM STAGE_READINGS ORDER BY DEVICE;
```

Expect the same pump01 and pump02 rows. [Convert CSV and download Parquet](/dbms/cookbook/stage-transfer/) without a table.

## 5. Share from SYS with ALICE {#share}

This separate example assumes an existing ALICE and no SYS.MYSTAGE. As SYS create an Internal stage for sharing. Personal space stays private.

> WRITE includes deletion of known files. Grants apply to the whole stage.

[04-share.sql](/assets/dbms/stage/transfer/04-share.sql)

```sql
CREATE STAGE MYSTAGE;
GRANT READ, WRITE ON STAGE MYSTAGE TO ALICE;
```

Run this as ALICE from the folder containing sensor.csv. Both flags should be 1.

[05-shared.msql](/assets/dbms/stage/transfer/05-shared.msql)

```text
SELECT OWNER_NAME, NAME, STAGE_TYPE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES WHERE OWNER_NAME = 'SYS' AND NAME = 'MYSTAGE';
PUT ./sensor.csv @SYS.MYSTAGE/sensor.csv;
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.MYSTAGE/';
GET @SYS.MYSTAGE/sensor.csv ./shared-copy.csv;
```

Revoke both grants as SYS to prevent further downloads by ALICE. The stored file remains. [Revoke grants individually](/dbms/stage/privileges/#share)

```sql
REVOKE READ, WRITE ON STAGE MYSTAGE FROM ALICE;
```

For cleanup as SYS, first list `@SYS.MYSTAGE/`. Remove only your sample with `ALTER STAGE SYS.MYSTAGE DROP FILE 'sensor.csv';` and run `DROP STAGE SYS.MYSTAGE;` only if you created the stage and it is empty.

### Transfer between two PCs {#other-pc}

After [USER1 shares REPORTS with USER2](/dbms/stage/internal/#create), run these commands separately on the two computers. USER2 needs only READ.

```text
-- USER1
PUT ./sensor.csv @REPORTS/team.csv;
-- USER2
GET @USER1.REPORTS/team.csv ./team-copy.csv;
```

After USER1 runs `REVOKE READ ON STAGE REPORTS FROM USER2;` the next GET by USER2 is denied. Remove the test team.csv before dropping the empty stage.

## 6. Clean up {#cleanup}

As the original user, `ALTER STAGE @~ DROP FILE 'inbox/sensor.csv';` removes only the staged copy. Local files and loaded rows remain. Delete only files you created.

[06-cleanup.sql](/assets/dbms/stage/transfer/06-cleanup.sql) · [machsql](/dbms/reference/command-line-tools/machsql/#put) · [SDK](/dbms/stage/sdk/) · [COMPLETION_UNKNOWN](/dbms/stage/transfer-errors/#unknown)
