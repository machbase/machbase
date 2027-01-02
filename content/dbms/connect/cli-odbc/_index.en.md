---
type: dbms
title: Machbase SQLCLI and ODBC
weight: 40
toc: true
description: Choose SQLCLI or ODBC for a C or C++ application. Check the connection string, handles, results, length indicators for NULL, and diagnostics.
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/cli-odbc/
  - /dbms/reference/sdk-api/cli-odbc/
  - /dbms-9.0/development-tools-integration/cli-odbc/
  - /dbms-9.0/reference/sdk-api/cli-odbc/
---

{{< dbms_since >}}

**SQLCLI** is a function-based interface for connecting to a database and running SQL from C or
C++. **ODBC** provides a common calling convention across databases. A driver manager routes
requests to a driver. For Machbase extensions, check which driver supplies the functions at
runtime.

Start with [SQLCLI](#first-query) for a C or C++ application that sends readings directly from equipment. If your tool already uses an ODBC driver manager, connect with a [registered data source name](#connection-strings). These interfaces use different libraries and support different sets of extensions even when they run the same SQL.

{{< dbms-path "Resources for a single query" "Allocate environment" "Connect to server" "Execute statement" "Fetch row" "Release in reverse order" >}}

## Test the connection without changing data {#first-query}

Set the [shared connection variables](/dbms/connect/#common-connection-information) `MACH_HOST`, `MACH_PORT`, `MACH_USER`, and `MACHBASE_PASSWORD` in the shell where you run the program. Prepare the Linux [SQLCLI headers and libraries](#headers-and-libraries). This example assumes that connection values contain no semicolons. After executing the query, it fetches one row with `SQLFetch` and reads the first column with `SQLGetData`.

**check_server.c**

```c
#include <stdio.h>
#include <stdlib.h>
#include <machbase_sqlcli.h>

int main(void) {
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    SQLLEN size = 0;
    SQLCHAR result[64] = {0};
    char dsn[1024];
    int connected = 0, status = 1;
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 2;
    int n = snprintf(dsn, sizeof dsn,
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (n < 0 || n >= (int) sizeof dsn) return 2;
    if (!SQL_SUCCEEDED(SQLAllocEnv(&env))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLAllocConnect(env, &dbc))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLDriverConnect(dbc, NULL, (SQLCHAR *) dsn,
            SQL_NTS, NULL, 0, NULL, SQL_DRIVER_NOPROMPT))) goto cleanup;
    connected = 1;
    if (!SQL_SUCCEEDED(SQLAllocStmt(dbc, &stmt))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLExecDirect(stmt,
            (SQLCHAR *) "SELECT EDITION FROM V$VERSION", SQL_NTS))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLFetch(stmt))) goto cleanup;
    if (!SQL_SUCCEEDED(SQLGetData(stmt, 1, SQL_C_CHAR,
            result, sizeof result, &size)) || size == SQL_NULL_DATA) goto cleanup;
    puts((char *) result);
    status = 0;
cleanup:
    if (stmt) SQLFreeStmt(stmt, SQL_DROP);
    if (connected) SQLDisconnect(dbc);
    if (dbc) SQLFreeConnect(dbc);
    if (env) SQLFreeEnv(env);
    return status;
}
```

```bash
gcc check_server.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o check_server
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./check_server
```

On a Standard server, one row displays `STANDARD`. C++ uses the same header and call sequence.

| Result | Check |
|---|---|
| Compiler cannot find the header | `MACHBASE_HOME/include` and the `-I` option |
| Linker cannot find `-lmachbasecli_dll` | `MACHBASE_HOME/lib` and the `-L` option |
| Shared library not found at run time | `LD_LIBRARY_PATH` in the current shell and any missing library dependencies |
| Exit code 2 | A missing environment variable or a connection string that exceeds the 1,024-byte buffer |
| Exit code 1 | Use the [second example](#quick-start) to locate the failed step and collect diagnostics before releasing the handle |

Column numbers for `SQLGetData` start at 1. The final argument, `size`, reports the length of the result column or indicates NULL.

<a id="machbase-sqlcli"></a>
<a id="odbc"></a>

Machbase SQLCLI is a Call-Level Interface for C/C++ applications. The ODBC driver serves
standard ODBC applications. Both interfaces share an execution flow based on environment,
connection, and statement handles. SQLCLI adds extension functions for high-speed Append.

## How to choose {#how-to-choose}

| Requirement | Interface |
|----------|------------|
| Develop C/C++ applications with the Machbase installation package | SQLCLI |
| Use generic ODBC tools or a driver manager | ODBC |
| Bulk ingestion through Append extensions | SQLCLI |
| Execute standard SQL and retrieve results | SQLCLI or ODBC |

## Headers and libraries {#headers-and-libraries}

Check the following files in the installation directory.

```bash
test -f "$MACHBASE_HOME/include/machbase_sqlcli.h"
test -f "$MACHBASE_HOME/lib/libmachbasecli_dll.so"
```

Both `test` commands succeed without printing anything if the files exist. If you saved the [first connection example](#first-query) as `check_server.c`, use the commands in that section. If you saved the [second example](#quick-start) as `cli_quickstart.c`, run the following commands.

```bash
gcc cli_quickstart.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o cli_quickstart
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./cli_quickstart
```

Base production builds on the installation package's `install/machbase_env.mk` and
platform-specific linker settings.

## Connection strings {#connection-strings}

The basic SQLCLI connection string uses these keys.

```text
SERVER=127.0.0.1;PORT_NO=5656;UID=APP_USER;PWD=secret;CONNTYPE=1
```

For ODBC, register the Machbase driver and a data source name (DSN) with the driver manager on the application host. The name `MACHBASE` below is the registered DSN. It is independent of the database name and server host, so replace it with your own DSN.

```text
DSN=MACHBASE;UID=APP_USER;PWD=secret
```

Drivers that support an initial database for multi-database operation accept `DATABASE`
or `DBNAME`. Check support in the deployed driver, then run `SELECT CURRENT_DATABASE()`
after connecting to verify the selection.

## Quick start {#quick-start}

Save the following code as `cli_quickstart.c` and follow the [build and run instructions](#headers-and-libraries). This example returns a distinct exit code for each failing step. In production, record the SQLSTATE and native error number as well.

```c
#include <stdio.h>
#include <stdlib.h>
#include <machbase_sqlcli.h>

int main(void)
{
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    char conn[512];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *password = getenv("MACHBASE_PASSWORD");
    SQLCHAR count[64] = {0};
    SQLLEN length = 0;
    if (!host || !port || !user || !password) {
        fputs("Missing connection settings\n", stderr);
        return 2;
    }
    int n = snprintf(conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1",
        host, port, user, password);
    if (n < 0 || n >= (int)sizeof(conn)) return 2;

    if (SQLAllocEnv(&env) != SQL_SUCCESS) {
        return 3;
    }
    if (SQLAllocConnect(env, &dbc) != SQL_SUCCESS) {
        SQLFreeEnv(env);
        return 4;
    }
    if (SQLDriverConnect(
            dbc, NULL, (SQLCHAR *)conn, SQL_NTS,
            NULL, 0, NULL, SQL_DRIVER_NOPROMPT) != SQL_SUCCESS) {
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 5;
    }
    if (SQLAllocStmt(dbc, &stmt) != SQL_SUCCESS) {
        SQLDisconnect(dbc);
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 6;
    }
    if (!SQL_SUCCEEDED(SQLExecDirect(
            stmt, (SQLCHAR *)"SELECT COUNT(*) FROM V$TABLES", SQL_NTS)) ||
        !SQL_SUCCEEDED(SQLFetch(stmt)) ||
        !SQL_SUCCEEDED(SQLGetData(stmt, 1, SQL_C_CHAR,
            count, sizeof(count), &length)) || length == SQL_NULL_DATA) {
        SQLCHAR state[6] = {0}, message[512] = {0};
        SQLINTEGER code = 0;
        SQLSMALLINT used = 0;
        if (SQL_SUCCEEDED(SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1, state,
                &code, message, sizeof(message), &used))) {
            fprintf(stderr, "%s %d %s\n", (char *)state, (int)code, (char *)message);
        }
        SQLFreeStmt(stmt, SQL_DROP);
        SQLDisconnect(dbc);
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 7;
    }

    printf("query succeeded: %s\n", (char *)count);
    SQLFreeStmt(stmt, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return 0;
}
```

On success, the program prints `query succeeded: ` followed by the current row count in `V$TABLES`. Exit code 2 indicates a configuration problem, 3 an environment allocation failure, 4 a connection handle allocation failure, 5 an authentication or connection failure, 6 a statement handle allocation failure, and 7 an error executing SQL or receiving results. Request diagnostics using `SQL_HANDLE_DBC` and `dbc` for connection failures, or `SQL_HANDLE_STMT` and `stmt` for execution failures.

To report failures, read SQLSTATE, the native error code, and the message using
`SQLGetDiagRec()` or `SQLError()` in existing code.

## Standard execution flow {#standard-execution-flow}

1. Allocate environment and connection handles.
2. Connect with `SQLDriverConnect()` or `SQLConnect()`.
3. Allocate a statement handle.
4. Execute SQL with `SQLPrepare()` and `SQLExecute()`, or `SQLExecDirect()`.
5. Bind the result columns with `SQLBindCol()` and call `SQLFetch()`, or fetch a row with `SQLFetch()` first and read its columns with `SQLGetData()`.
6. Release statement, connection, and environment resources in that order.

Bind input with `SQLBindParameter()` instead of concatenating strings. Check nullability
with the last argument of `SQLDescribeCol()` or with
`SQLColAttribute(..., SQL_DESC_NULLABLE, ...)`.

## Named bind parameter {#named-bind-parameter}

If the server and driver support named parameters, use `:name` placeholders and
`SQLBindParameterByName()`. A repeated name binds one value to all matching positions. See
[Named Bind Parameter](/dbms/sql/syntax/named-bind-parameter-syntax/) for common
constraints and examples.

When support is unverified, use standard `?` placeholders and `SQLBindParameter()`.

## ROWID from an INSERT {#rowid-from-an-insert}

After a successful single `INSERT ... VALUES` in Standard Edition, the way to retrieve the generated ROWID depends on the interface.

- The SQLCLI extension provides `SQLGetGeneratedRowID()`.
- Standard ODBC has no dedicated API for the generated ROWID.

Do not assume the same return behavior for batches, Append, `INSERT ... SELECT`, or UPSERT.
See [ROWID and INSERT Result IDs](/dbms/sql/rowid/) for the exact scope.

## Append extension APIs {#append-extension-apis}

High-speed ingestion uses an Append flow separate from ordinary statements.

| Step | Main functions |
|------|-----------|
| Open | Use `SQLAppendOpen()` for all columns. For selected columns use `SQLAppendOpenColumns()` or `SQLAppendOpenColumnsW()`. |
| Send a row | `SQLAppendDataV2()` or an Append function supported by the version |
| Send a batch | `SQLAppendBatch()` |
| Flush to the server | `SQLAppendFlush()` |
| Error callback | `SQLAppendSetErrorCallback()` |
| Close | `SQLAppendClose()` |

Append column order and types must match the target schema exactly. Represent strings,
binary data, IP addresses, DATETIME, and NULL according to `SQL_APPEND_PARAM` in the
installed `machbase_sqlcli.h`. Record failed rows and server errors in the callback,
without logging passwords or raw sensitive data.

Do not share a connection with an active Append handle with ordinary queries. Check
success and failure counts returned by close.

## Threads and resource management {#threads-and-resource-management}

- Use separate connections and statements per thread.
- Do not use a statement or Append handle concurrently from multiple threads.
- Provide cleanup routines that release handles in reverse order on every error path.
- Before retrying, ensure the previous connection and Append state are fully closed.
- Record both success and failure counts for bulk ingestion.

## Check API details {#check-api-details}

For function prototypes, constants, and structures, use the installed `$MACHBASE_HOME/include/machbase_sqlcli.h` that matches your library. Build the samples with headers from that version. Include compilation, linking, and a connection test on the configured port in your deployment pipeline.

## DECIMAL Append {#decimal-append}

For `DECIMAL` or `NUMERIC` input through `SQLAppendDataV2()` and `SQLAppendBatch()`, use
the 32-byte opaque `SQL_APPEND_NUMERIC` type and its public constructors. Do not create
or modify its internal bytes in application code.

| Input | Function |
|---|---|
| UTF-8 numeric string | `SQLAppendNumericFromString()` |
| Signed/unsigned integer | `SQLAppendNumericFromInt64()`, `SQLAppendNumericFromUInt64()` |
| `SQL_NUMERIC_STRUCT` | `SQLAppendNumericFromSQLNumeric()` |
| NULL | `SQLAppendNumericSetNull()` |

Prefer strings or `SQL_NUMERIC_STRUCT` to preserve exact values. Specify
`SQL_APPEND_TYPE_NUMERIC` or `SQL_APPEND_TYPE_DECIMAL` in the type array. Check overflow
and rounding against the target column precision and scale.

## ARRAY and selected-column Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 supports typed ARRAY retrieval and binding with
`SQL_MACHBASE_ARRAY_DESC`, and sparse input with `SQL_MACHBASE_SPARSE_ARRAY_DESC`.
Standard Open can also pass a sparse descriptor to an ARRAY column.

```c
SQLAppendOpen(statement, (SQLCHAR *)"ARRAY_APPEND_FULL_EXAMPLE", 0);
row[0].mLong = 1;
row[1].mVar.mData = &sparse;
row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
SQLAppendDataV3(statement, row, 2);
SQLAppendClose(statement, &success, &failure);
```

This code follows the input order of a table with `ID LONG, A INT32[4]`. Start with the
[complete standard Open example](/dbms/connect/data-input-load-export/array-append/#c-full-open),
including connection, descriptor and buffer setup, and error handling. This differs
from passing descriptors to the legacy `SQLAppendData(void *[])` API.

To select specific columns or fixed ARRAY elements, use `SQLAppendOpenColumns()` or
`SQLAppendOpenColumnsW()`.

```c
SQLCHAR *targets[] = {
    (SQLCHAR *)"ID",
    (SQLCHAR *)"CHANNELS[0]",
    (SQLCHAR *)"CHANNELS[3]",
    NULL
};

SQLAppendOpenColumns(statement, (SQLCHAR *)"SENSOR_ARRAY", targets, 0);
```

ARRAY element targets and sparse descriptor positions are 0-based. The column-name
list must end with `NULL`. `SQLAppendBatch()` does not support ARRAY. See
[Sparse ARRAY and Selected-Column Append API](/dbms/connect/data-input-load-export/array-append/)
for descriptor definitions, whole-array and element NULL handling, and direct ODBC
handle restrictions.

## Bind empty values and NULL separately {#bind-empty-values-and-null-separately}

{{< dbms_since "v9.0.0" >}}

On a server and driver that support protocol 4.0.5, an explicit length indicator of 0 for variable-length input represents a non-NULL empty value. SQL_NULL_DATA denotes SQL NULL. Empty strings sent with SQL_NTS retain the existing NULL behavior. Supply a valid buffer and indicator even for a zero-length value. The SQL literal `''` represents NULL and cannot bind an empty value.

Receive binaries with SQL_C_BINARY. Do not confuse the HEX display of SQL_C_CHAR or the CLI output
with SQL's BLOB→character CAST. Distinguish a result indicator of 0 from SQL_NULL_DATA as well.
A BLOB can be reported as SQL_BINARY by SQLDescribeCol and as SQL_BLOB in the type attribute of
SQLColAttribute, and the lengths from both APIs denote the same result payload limit.

BLOB_TO_TEXT returns TEXT and TEXT_TO_BLOB returns BLOB. The declared length of a nonconstant result is 64 MiB. Constant folding can reduce it to the actual length. Check the table format before storing a value.

| Bound value | Storage and retrieval behavior |
|---|---|
| Length 0 with a valid buffer | An empty value, preserved in VARCHAR, TEXT, CLOB, BINARY, and BLOB columns of TRANSACTION tables created in 9.0 Standard |
| `SQL_NULL_DATA` | SQL NULL |
| `SQL_NTS` and an empty string | Existing NULL handling applies |

An `INSERT` fails if the table cannot store zero-length values. For tables that retain their old format after a server upgrade, follow the migration procedure in [Empty values and SQL NULL](/dbms/tables/transaction/table-structure-schema/#empty-values).

See [the character set conversion functions](/dbms/sql/functions/functions-full/#blob_to_text)
and [server and driver compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/#transmitting-genuinely-empty-values).

## Checking buffer size for a variable-length ARRAY {#checking-buffer-size-for-a-variable-length-array}

{{< dbms_since "v9.0.0" >}}

Use `SQL_C_MACHBASE_ARRAY` and `SQL_MACHBASE_ARRAY` for a typed bind in Machbase SQLCLI.
In `SQL_MACHBASE_ARRAY_DESC`, count is the actual length and capacity is the number of buffer
elements.
Use SQL_NULL_DATA in element_indicators for an element NULL. Pass a whole-value NULL through the
parameter indicator and an empty value as count=0.

SQLGetData returns the actual length in count and the payload byte count in the indicator.
When capacity is insufficient it returns SQL_SUCCESS_WITH_INFO, and you can re-fetch the same row
with a larger buffer. The column size from SQLDescribeCol is the declared bound.
SQL_DESC_OCTET_LENGTH is the payload byte bound, and SQL_DESC_TYPE_NAME is the declared type, such
as `DECIMAL(12,4)[7]`.
When the character output buffer is insufficient, 01004 is returned. On Windows, SQLColAttributeW
and SQLGetDescFieldW return UTF-16 byte counts, and you must reserve space for the terminating NUL
separately.

With a standard character bind under unixODBC, you can use
`CAST(TO_VECTOR(?,65536) AS FLOAT[65536])`. TO_VECTOR converts a NULL element to 0, so use a typed
ARRAY bind to preserve element NULLs. You can read a character result in pieces with
SQLGetData(SQL_C_CHAR).

## MachCLI {#machcli}

{{< dbms_version_status "unsupported" "v8.7.0" >}} Applications for 8.5 included `machcli.h` and called `MachCLI*()`. Migrate those calls to Machbase SQLCLI (`machbase_sqlcli.h`) or ODBC and rebuild the application.

[Migration from 8.5](/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## Types, cancellation and diagnostics {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

The mappings follow BOOLEAN, DATE, TIME and TIMESTAMP WITHOUT TIME ZONE in order.

| Task | APIs and values |
|---|---|
| Types | `SQL_BIT, SQL_TYPE_DATE, SQL_TYPE_TIME, SQL_TYPE_TIMESTAMP` |
| Read nanoseconds | `SQL_C_MACHBASE_TIME_NS, SQL_TIMESTAMP_STRUCT.fraction` |
| Parameters and NULL | `SQLDescribeParam, SQL_NULL_DATA` |
| Cancellation | `SQLCancel(hstmt)` |
| Diagnostics | `SQLGetDiagRec, SQLGetDiagField, HY008` |

[Cancellation and connection reuse](/dbms/connect/concepts-common/#cancel90) · [Error
positions](/dbms/reference/error-codes/#sqlstate)

A time-series SQL query can report a tie error during execution or while fetching rows. Check `SQLGetDiagRec` (`NativeError`, `SQLState`)
before the next request. Error 2391 identifies a tie. SQLSTATE `21000` is shared with other errors.
[Compatibility with earlier servers](/dbms/reference/error-codes/#tie-conflict)

## Read an error position in C {#read-an-error-position-in-c}

{{< dbms_since "v9.0.0" >}}

Pass a statement handle allocated on a dedicated connection. Preparing an unknown column prints
`42703 2056 8`. Read diagnostics before reusing the handle and close the test connection.

```c
#include <stdio.h>
#include <machbase_sqlcli.h>

int diagnose(SQLHSTMT stmt)
{
    SQLCHAR state[6] = {0}, message[1024];
    SQLINTEGER code = 0, position = 0;
    SQLSMALLINT length = 0;
    SQLRETURN rc;
    rc = SQLExecDirect(stmt, (SQLCHAR *)"ALTER SESSION SET DETAILED_ERRORS=ON", SQL_NTS);
    if (!SQL_SUCCEEDED(rc)) return 1;
    rc = SQLPrepare(stmt, (SQLCHAR *)"SELECT wrong_column", SQL_NTS);
    if (rc != SQL_ERROR) return 1;
    rc = SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1, state, &code, message,
                       sizeof(message), &length);
    if (!SQL_SUCCEEDED(rc)) return 1;
    rc = SQLGetDiagField(SQL_HANDLE_STMT, stmt, 1, SQL_DIAG_MACHBASE_POSITION,
                         &position, sizeof(position), &length);
    if (!SQL_SUCCEEDED(rc)) return 1;
    printf("%s %d %d\n", state, (int)code, (int)position);
    return 0;
}
```

`SQLError` and `SQLGetDiagRec` supply SQLSTATE and the number. Read `SQL_DIAG_MACHBASE_COLUMN` and `SQL_DIAG_MACHBASE_PARAMETER` as SQLINTEGER through `SQLGetDiagField`. Missing fields return SQL_NO_DATA.

## Cancel a running query {#cancel-example}

{{< dbms_since "v9.0.0" >}}

Pass a long-running query as sql on a dedicated connection. This example requests cancellation after
200 ms. Use the original call to distinguish completion from cancellation. After error 3027, run
SELECT 1 on the same connection. Use a dedicated statement handle with POSIX threads. Return code 0
indicates successful reuse.

```c
#include <stdio.h>
#include <pthread.h>
#include <unistd.h>
#include <machbase_sqlcli.h>

static void *cancel_later(void *stmt)
{
    usleep(200000);
    SQLCancel((SQLHSTMT)stmt);
    return NULL;
}

int run(SQLHSTMT stmt, SQLCHAR *sql)
{
    pthread_t worker;
    SQLINTEGER code = 0;
    SQLSMALLINT len;
    SQLCHAR state[6], message[1024];
    if (pthread_create(&worker, NULL, cancel_later, stmt)) return 1;
    SQLRETURN rc = SQLExecDirect(stmt, sql, SQL_NTS);
    pthread_join(worker, NULL);
    if (rc == SQL_ERROR) {
        if (!SQL_SUCCEEDED(SQLGetDiagRec(SQL_HANDLE_STMT, stmt, 1,
                state, &code, message, sizeof(message), &len))) return 1;
        printf("%s %d\n", state, (int)code);
        if (code != 3027) return 1;
    } else if (!SQL_SUCCEEDED(rc)) return 1;
    SQLFreeStmt(stmt, SQL_CLOSE);
    if (!SQL_SUCCEEDED(SQLExecDirect(stmt, (SQLCHAR *)"SELECT 1", SQL_NTS))) return 1;
    return !SQL_SUCCEEDED(SQLFetch(stmt));
}
```

## STAGE · PREPARE / EXECDIRECT {#stage-types}

{{< dbms_since "v9.0.0" >}} Standard Edition

| SQL | Statement type |
|---|---:|
| CREATE STAGE | 31 |
| DROP STAGE | 32 |
| ALTER STAGE SET / RENAME TO | 33 |
| GRANT ON STAGE | 34 |
| REVOKE ON STAGE | 35 |
| SHOW STAGES, DESC STAGE, ALTER STAGE … FILE / DIRECTORY | 512 (SELECT) |

Type 30 is unused. Fetch the row for [file operations](/dbms/sql/syntax/stage-syntax/#file-actions) and inspect STATUS and MESSAGE. [JDBC pagination](/dbms/stage/listing/#jdbc-pages)

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Sample ZIP and setup](/dbms/connect/stage-transfer/#run) · [c/transfer.c](/assets/dbms/stage/transfer/c/transfer.c)

Use a statement handle with no prepared SQL. ODBC uses Machbase extensions. Check the return code separately from the byte count and use SQLGetDiagRec on failure. Use SQLStagePutFileW / SQLStageGetFileW and SQLStagePutOpenW / SQLStageGetOpenW variants for UTF-16 paths.

- `SQLStagePutOpen` → `SQLStagePutData` → `SQLStagePutClose`. Use -1 for unknown size. Skip Data for empty files.
- `SQLStageGetOpen` → `SQLStageGetData` → `SQLStageGetClose`. Read until SQL_NO_DATA. To abandon a transfer use `SQLStageAbort` on that handle.

```c
SQLBIGINT sent = 0, received = 0;
SQLRETURN rc = SQLStagePutFile(stmt, (SQLCHAR *)"sensor.csv",
                              (SQLCHAR *)"@~/c.csv", &sent);
if (SQL_SUCCEEDED(rc)) {
    rc = SQLStageGetFile(stmt, (SQLCHAR *)"@~/c.csv",
                         (SQLCHAR *)"c-copy.csv", &received);
}
```

Run the complete example from the extracted folder.

```bash
gcc c/transfer.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -o stage-c
MACHBASE_CONNECTION_STRING="SERVER=$MACH_HOST;PORT_NO=$MACH_PORT;UID=$MACH_USER;PWD=$MACHBASE_PASSWORD;CONNTYPE=1" \
LD_LIBRARY_PATH="$MACHBASE_HOME/lib" ./stage-c
```

[Transfer errors and recovery](/dbms/stage/transfer-errors/)
