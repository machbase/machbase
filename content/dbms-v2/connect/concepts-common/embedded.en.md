---
type: dbms-v2
title: Bind and read time values with the Embedded API
weight: 10
toc: true
original: /dbms/development-tools-integration/concepts-common/embedded/
description: Manage the lifetime of MachEngine and its handles inside your application and verify the nanosecond component of a TIME value.
nextstep: connect/cli-odbc
---

{{< dbms_since "v9.0.0" >}}

This example is for C developers who start MachEngine inside the application process. To connect to a DBMS already running on the network, see [Your first SQLCLI query in C or C++](/dbms-v2/connect/cli-odbc/#first-query).

{{< v2-path "Embedded engine lifetime" "Initialize the environment" "Start the database" "Use connections and statements" "Release statements and connections" "Stop the database and release the environment" >}}

## Prepare the runtime environment {#prepare-the-runtime-environment}

- Use `machEngine.h` and the MachEngine library from the same distribution. An ordinary SQLCLI installation may not include the embedded engine header.
- Install `share/zoneinfo` in a dedicated home directory for the embedded engine. Avoid opening the same home and data files while a production server is using them.
- After `MachInitialize(home, port, options, &env)` succeeds, call `MachIsDBCreated(env)` to check for a database. A return value of `1` means it already exists. Call `MachCreateDB(env)` only when setting up a new practice home for the first time.
- Connect after `MachStartupDB(env)` succeeds. The function below accepts a statement handle from an environment that is already running.

## Connect and release resources {#connect-and-release-resources}

1. `MachConnectWithTimezone(env, user, password, database, timezone, &conn)`
2. `MachAllocStmt(conn, &stmt)`
3. `read_time(stmt)`
4. `MachFreeStmt(stmt)`
5. `MachDisconnect(conn)`

Check the return value of each call. On failure, release the resources already allocated in reverse order. Pass `NULL` for `database` and `timezone` to use their defaults. Embedded applications using the existing connection API without authentication can also call `MachConnectNoAuthWithTimezone(env, user, database, timezone, &conn)`. To change the time zone of an open session, use `ALTER SESSION`.

When all sessions have ended, call `MachShutdownDB(env)` to shut down the database started by this process. Finally release the environment with `MachFinalize(env)`. Run this sequence once at shutdown, outside the row-reading loop.

## Check the parameter type and nanoseconds {#check-the-parameter-type-and-nanoseconds}

Bind `08:30:00.123456789` and read it back to verify nanosecond precision. SQLCLI numbers columns from 1 in `SQLGetData`. MachEngine numbers parameters and columns from 0. The three values printed below are the input type at preparation time, the result type after execution, and the nanosecond component. The return value of `MachFetch` indicates success or failure. The `end` flag tells you whether there is another row. Even on success (0), skip column access when `end=1`. Check `is_null` after receiving a row.

```c
#include <stdio.h>
#include <machEngine.h>

int read_time(void *stmt)
{
    MachEngineTime input = {8, 30, 0, 123456789}, result = {0};
    MachEngineParamInfo info = {0};
    int end = 0, type = 0, size = 0;
    char is_null = 0;
    if (MachPrepare(stmt, "SELECT ? AS start_time") ||
        MachParamInfo(stmt, 0, &info) ||
        MachBindTime(stmt, 0, &input) || MachExecute(stmt) ||
        MachColumnType(stmt, 0, &type, &size) ||
        MachFetch(stmt, &end) || end ||
        MachColumnDataTime(stmt, 0, &result, &is_null) || is_null)
        return 1;
    printf("%d %d %09d\n", info.mType, type, result.mNanosecond);
    return 0;
}
```

The output is `-1 19 123456789`. The type changes from `MACH_DATA_TYPE_UNKNOWN` at preparation time to `MACH_DATA_TYPE_TIME` after execution. Parameter and column numbering starts at 0.

| SQL | C | Bind | Fetch |
|---|---|---|---|
| BOOLEAN | int (0, 1) | MachBindBoolean | MachColumnDataBoolean |
| DATE | MachEngineDate | MachBindDate | MachColumnDataDate |
| TIME | MachEngineTime | MachBindTime | MachColumnDataTime |
| TIMESTAMP WITHOUT TIME ZONE | MachEngineLocalTimestamp | MachBindLocalTimestamp | MachColumnDataLocalTimestamp |

For a typed NULL, put the actual type in `mType` of `MachEngineBindParam`, set `mIsNull=1`, and pass it to `MachBindParam`. For APPEND, `mDateDays` counts days from 2000-01-01, `mTimeNanos` counts nanoseconds since midnight, and `mBoolean` is 0 or 1.

## Diagnostics {#diagnostics}

If `read_time` returns 1, distinguish a failed call from end of results or a NULL value. After an API failure, read `MachErrorSQLState(stmt)`, `MachErrorCode(stmt)`, and `MachErrorMsg(stmt)` before releasing the statement. `MachErrorPosition`, `MachErrorColumn`, and `MachErrorParameter` return 0 when the information is unavailable. If there is no error, SQLSTATE is `00000`.

A time-series SQL query can report a tie error during execution or while fetching rows. Check `MachErrorCode(stmt)`,
`MachErrorSQLState(stmt)` before the next request. Error 2391 identifies a tie. SQLSTATE `21000` is
shared with other errors.
[Compatibility with earlier servers](/dbms-v2/reference/error-codes/#tie-conflict)
