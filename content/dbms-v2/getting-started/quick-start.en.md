---
type: dbms-v2
title: 10-minute quick start
weight: 20
toc: true
original: /dbms/getting-started/quick-start/
description: Connect to a running server, record a service start, and distinguish the time of the event from the time the record arrived.
nextstep: getting-started/first-sensor
---

{{< dbms_since >}}

If the server is ready, begin with a **read-only check**. With write access, insert a row into a practice LOG table and look for `service started` in the output. Allow extra time for installation.

{{< v2-path "Steps" "Connect" "Check the version" "Create a table" "Insert one row" "Compare timestamps" >}}

## Choose where to begin {#choose-where-to-begin}

| Where you are now | Start here |
|---|---|
| No server yet | [Install on Linux](/dbms-v2/operations/install/standard-edition/#linux), [install on Windows](/dbms-v2/operations/install/standard-edition/#windows), or [choose a deployment method](/dbms-v2/operations/install/) |
| Server available and terminal open | [Step 1. Connect](#connect) |
| Already at the `Mach>` prompt | [Step 2. Check the version](#read-only) |
| Using the SQL editor in Neo | [Check the connection target](/neo/sql/), then go to [step 2](#read-only). Use `SHOW`, `DESC`, and `EXIT` only in machsql. |

The example uses a local server at `127.0.0.1:5656`. For a remote machine, specify its address and SQL port. For Cluster Edition, connect to the **Broker**.

### 1. Connect from a terminal {#connect}

Run the command in a Linux terminal or a Windows Command Prompt. Use uppercase `-P` for the port number.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

At the prompt, enter the practice account’s password. A new installation starts with administrator `SYS` and password `MANAGER`. If you have another account, change `-u SYS` accordingly. In production use the account issued to you and keep passwords out of command history.

```text
Machbase User Password:
...
Mach>
```

**`Mach>` means the client is waiting for input.** Enter only the SQL that follows it. Type the semicolon (`;`) at the end of each statement and press Enter.

### 2. Check the server without changing data {#read-only}

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

A row showing the server build and edition confirms that SQL requests and responses work. Stop if this is not your practice server. With a read-only account, finish here and see the [command cheat sheet](/dbms-v2/getting-started/command-cheatsheet/).

Depending on the package, `BINARY_SIGNATURE` may show a build ID. The DB and META storage format numbers are separate from the product release number. See [Check the installation against the running server](/dbms-v2/operations/install/validation-checklist/#version).

## Store and read one event {#store-and-read-one-event}

Use a **practice database and account** with permission to create and drop tables and to insert and read rows. Either run steps 3–5 one statement at a time or [run the SQL file](#script). In `machsql`, use `SHOW TABLES;` to check that `DBMS_GS_QUICK` does not exist. If the name is in use, choose another and change it throughout the exercise.

### 3. Create a LOG table for events {#3-create-a-log-table-for-events}

```sql
CREATE LOG TABLE DBMS_GS_QUICK (
  EVENT_ID INTEGER,
  EVENT_TIME DATETIME,
  LEVEL VARCHAR(10),
  MESSAGE VARCHAR(40)
);
```

Continue only if creation succeeds. Use `DESC DBMS_GS_QUICK;` in `machsql` to inspect the four columns and types you declared. Step 5 reads the `_arrival_time` column that Machbase adds to the LOG table automatically.

{{< dbms_version_status "changed" "v8.7.0" >}}
If you omit the table type, 8.5 creates a LOG table and 8.7.0 and later create a TRANSACTION table. Use [CREATE LOG TABLE](/dbms-v2/sql/syntax/ddl-syntax/#table-types) to specify the type explicitly when storing logs.

### 4. Insert the service start event {#4-insert-the-service-start-event}

```sql
INSERT INTO DBMS_GS_QUICK (EVENT_ID, EVENT_TIME, LEVEL, MESSAGE)
VALUES (
  1,
  TO_DATE('2026-07-02 09:00:00', 'YYYY-MM-DD HH24:MI:SS'),
  'INFO',
  'service started'
);
```

`TO_DATE` converts the example date and time into a `DATETIME` value. Check that the client reports one row inserted. Repeating a successful insert adds a second copy of the event.

### 5. Compare the two timestamps {#5-compare-the-two-timestamps}

```sql
SELECT _arrival_time, EVENT_ID, EVENT_TIME, LEVEL, MESSAGE
FROM DBMS_GS_QUICK
ORDER BY EVENT_ID;
```

A fresh table returns one row like the one below. Fractional seconds are omitted here.

| _arrival_time | EVENT_ID | EVENT_TIME | LEVEL | MESSAGE |
|---|---:|---|---|---|
| Time the server received the insert | 1 | 2026-07-02 09:00:00 | INFO | service started |

`EVENT_TIME` is the **event time** recorded by the device or application. In this example, the DBMS records the **arrival time** in `_arrival_time` automatically. If you collect yesterday’s alarm today, the event date is yesterday and the arrival date is today. [Choose the timestamp](/dbms-v2/tables/log/arrival-time-model/) that answers your question.

### 6. Remove the practice table and disconnect {#cleanup}

After you finish querying, run the following command only on **the table you just created**. If you changed the name, also use that name in `DROP TABLE`. This deletes the stored rows as well.

```sql
DROP TABLE DBMS_GS_QUICK;
```

In `machsql`, enter `EXIT;` to disconnect. Leave the DBMS running if you plan to continue with other exercises.

## Run the SQL file {#script}

[Download the first LOG exercise](/assets/dbms-v2/en/start/first-log.sql)

This file contains just the three statements from steps 3–5. **Check that `DBMS_GS_QUICK` is absent from the target database and run the file once.** If a table already uses that name, do not run the file. On Linux, save the file as `/tmp/dbms_gs_quick.sql`, for example. On Windows, specify the actual path after `-f`.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f /tmp/dbms_gs_quick.sql
```

`-f` reads a SQL file on the client computer. Check the results, then clean up the practice table separately in [step 6](#cleanup). If you have already completed the interactive exercise, skip this file.

## Troubleshooting {#troubleshooting}

| Symptom | Next action |
|---|---|
| `machsql` not found | Check the installation directory and `PATH` on the client computer. On Linux, try `"$MACHBASE_HOME/bin/machsql"`. |
| Connection or authentication failed | Check [server status, port, and account](/dbms-v2/troubleshooting/server-connection/) in that order. |
| Table already exists | Do not run the next INSERT. Check `DESC DBMS_GS_QUICK;` and remove only your own practice table, or choose a new name and start again. |
| The same row appears more than once | Check whether you repeated the INSERT. A LOG table adds a record for each insert. |
| No results appear | Check that you connected to the same server and database and that the INSERT succeeded. See [Diagnose ingestion issues](/dbms-v2/troubleshooting/item/). |

Continue with [storing sensor data](/dbms-v2/getting-started/first-sensor/) or [querying CSV](/dbms-v2/getting-started/first-file/).
