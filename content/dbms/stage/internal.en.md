---
type: dbms
title: "Shared space · INTERNAL STAGE"
weight: 5
toc: true
description: "Share two files from USER1 with USER2 and page through the results."
nextstep: stage/manage
---

{{< dbms_since "v9.0.0" >}} Standard Edition

For transfers across computers, see [SYS and ALICE](/dbms/stage/transfer/#share).

## 1. USER1 creates a shared stage {#create}

Use USER1 from [the personal folder exercise](/dbms/stage/personal/) and an existing USER2. Check with `SHOW STAGES` that USER1 has no REPORTS stage.

[12-share.sql](/assets/dbms/stage/12-share.sql)

```sql
CREATE STAGE REPORTS;
ALTER STAGE REPORTS COPY FILE '@~/archive/part-01.csv' TO 'part-01.csv';
COPY (SELECT CAST(43 AS LONG) AS ID) TO FILE '@REPORTS/part-02.csv' FORMAT CSV;
GRANT READ ON STAGE REPORTS TO USER2;
```

Without `LOCATION`, the server manages storage and the default is `READ WRITE`. The first file is an independent copy. Later changes to the private file do not propagate.

## 2. USER2 checks files and reads the next page {#read}

[13-shared-read.sql](/assets/dbms/stage/13-shared-read.sql)

```sql
SHOW STAGES;
DESC STAGE USER1.REPORTS;
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@USER1.REPORTS/' ORDER BY RELATIVE_PATH;
SELECT ID FROM READ('@USER1.REPORTS/part-01.csv', 'header=true');

SELECT RELATIVE_PATH, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM '@USER1.REPORTS/'
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
  AND RELATIVE_PATH > 'part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 1;

SELECT COUNT(*) AS FILE_COUNT, SUM(SIZE_BYTES) AS TOTAL_BYTES
FROM '@USER1.REPORTS/' WHERE ENTRY_TYPE = 'FILE';
```

| RELATIVE_PATH | ENTRY_TYPE | SIZE_BYTES |
|---|---|---:|
| part-01.csv | FILE | 8 |
| part-02.csv | FILE | 8 |

The first ID is 42. Excluding the last path of page one with `>` leaves `part-02.csv`. The two files total 16 bytes. USER2 has read access only.

## 3. Validate before loading as USER1 (optional) {#load}

Use a writable database with table creation privileges and no STAGE_DEMO table. The first count is zero and the loaded ID is 42.

```sql
CREATE TRANSACTION TABLE STAGE_DEMO (ID LONG PRIMARY KEY);
VALIDATE COPY STAGE_DEMO FROM FILE '@REPORTS/part-01.csv' FORMAT CSV WITH ('header=true') BY NAME;
SELECT COUNT(*) FROM STAGE_DEMO;
COPY STAGE_DEMO FROM FILE '@REPORTS/part-01.csv' FORMAT CSV WITH ('header=true') BY NAME;
SELECT ID FROM STAGE_DEMO;
```

To [copy an entire personal folder](/dbms/stage/directory-actions/#personal-tree), do so before cleanup.

## 4. USER1 revokes access and cleans up {#cleanup}

```sql
ALTER STAGE REPORTS SET READ ONLY;
REVOKE READ ON STAGE REPORTS FROM USER2;
ALTER STAGE REPORTS SET READ WRITE;
```

A new read by USER2 fails with `ACCESS_DENIED`. Changing the mode back does not restore a revoked grant.

> **Deletion warning.** Remove only your test files. ROLLBACK cannot recover them.

```sql
ALTER STAGE REPORTS DROP FILE 'part-01.csv';
ALTER STAGE REPORTS DROP FILE 'part-02.csv';
DROP STAGE REPORTS;
ALTER STAGE @~ DROP FILE 'archive/part-01.csv';
ALTER STAGE @~ DROP DIRECTORY 'archive';
-- DROP TABLE STAGE_DEMO;
```

Uncomment the last line only for the table created in step 3. A plain DROP requires an empty Internal stage. `DROP STAGE REPORTS CASCADE` **deletes all files and directories**.
