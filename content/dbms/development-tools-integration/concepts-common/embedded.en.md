---
type: docs
title: '15.2.1 Embedded API'
weight: 10
toc: true
---

{{< dbms_since "v9.0.0" >}}

Use `machEngine.h` and the MachEngine library. Install `share/zoneinfo` in the dedicated runtime
home and start the database before connecting.

1. `MachConnectWithTimezone(env, user, password, database, timezone, &conn)`
2. `MachAllocStmt(conn, &stmt)`
3. `read_time(stmt)`
4. `MachFreeStmt(stmt)`
5. `MachDisconnect(conn)`

Check each return code. NULL database and timezone arguments select defaults. For connections
without authentication use `MachConnectNoAuthWithTimezone(env, user, database, timezone, &conn)`.
Use ALTER SESSION on an existing connection.

## Check the parameter type and nanoseconds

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

The output is `-1 19 123456789`. `MACH_DATA_TYPE_UNKNOWN` at preparation becomes
`MACH_DATA_TYPE_TIME` after execution. Parameter and column indexes start at zero.

| SQL | C | Bind | Fetch |
|---|---|---|---|
| BOOLEAN | int (0, 1) | MachBindBoolean | MachColumnDataBoolean |
| DATE | MachEngineDate | MachBindDate | MachColumnDataDate |
| TIME | MachEngineTime | MachBindTime | MachColumnDataTime |
| TIMESTAMP WITHOUT TIME ZONE | MachEngineLocalTimestamp | MachBindLocalTimestamp | MachColumnDataLocalTimestamp |

For typed NULL set `MachEngineBindParam.mType` to the scalar type and `mIsNull=1` before calling
`MachBindParam`. APPEND uses `mDateDays` for days since 2000-01-01, `mTimeNanos` for nanoseconds
since midnight and `mBoolean` for 0 or 1.

## Diagnostics

Read `MachErrorSQLState(stmt)` and `MachErrorCode(stmt)` before the next call. `MachErrorPosition`,
`MachErrorColumn` and `MachErrorParameter` return zero if unavailable. SQLSTATE is `00000` on
success.

A tie may surface during execution or fetching. Check `MachErrorCode(stmt)`,
`MachErrorSQLState(stmt)` before the next request. Error 2391 identifies a tie. SQLSTATE `21000` is
shared with other errors.
[Compatibility with earlier servers](../../../reference/error-codes/#tie-conflict)
