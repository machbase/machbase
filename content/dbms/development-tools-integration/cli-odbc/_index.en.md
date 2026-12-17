---
type: docs
title: '15.4 Machbase SQLCLI and ODBC'
weight: 40
toc: true
aliases:
  - /dbms/reference/sdk-api/cli-odbc/
  - /dbms-9.0/development-tools-integration/cli-odbc/
  - /dbms-9.0/reference/sdk-api/cli-odbc/
---

{{< dbms_since >}}

<a id="machbase-sqlcli"></a>
<a id="odbc"></a>

Machbase SQLCLI is a Call-Level Interface for C/C++ applications. The ODBC driver serves
standard ODBC applications. Both interfaces share an execution flow based on environment,
connection, and statement handles. SQLCLI adds extension functions for high-speed Append.

## Choose an Interface

| Requirement | Interface |
|----------|------------|
| Develop C/C++ applications with the Machbase installation package | SQLCLI |
| Use generic ODBC tools or a driver manager | ODBC |
| Bulk ingestion through Append extensions | SQLCLI |
| Execute standard SQL and retrieve results | SQLCLI or ODBC |

## Headers and Libraries

Check the following files in the installation directory:

```bash
test -f "$MACHBASE_HOME/include/machbase_sqlcli.h"
test -f "$MACHBASE_HOME/lib/libmachbasecli_dll.so"
```

Example dynamic linking on Linux:

```bash
gcc cli_quickstart.c   -I"$MACHBASE_HOME/include"   -L"$MACHBASE_HOME/lib"   -lmachbasecli_dll   -o cli_quickstart

LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"   MACHBASE_PASSWORD='your-password' ./cli_quickstart
```

Base production builds on the installation package's `install/machbase_env.mk` and
platform-specific linker settings.

## Connection Strings

The basic SQLCLI connection string uses these keys:

```text
SERVER=127.0.0.1;PORT_NO=5656;UID=APP_USER;PWD=secret;CONNTYPE=1
```

For an ODBC data source, specify the DSN, user, and password.

```text
DSN=MACHBASE;UID=APP_USER;PWD=secret
```

Drivers that support an initial database for multi-database operation accept `DATABASE`
or `DBNAME`. Check support in the deployed driver, then run `SELECT CURRENT_DATABASE()`
after connecting to verify the selection.

## Quick Start

This program connects to port 5656, queries a system table, and releases all handles.
The password is supplied through an environment variable.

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
    const char *password = getenv("MACHBASE_PASSWORD");

    if (password == NULL) {
        fputs("MACHBASE_PASSWORD is required\n", stderr);
        return 2;
    }

    snprintf(conn, sizeof(conn),
        "SERVER=127.0.0.1;PORT_NO=5656;"
        "UID=SYS;PWD=%s;CONNTYPE=1", password);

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
    if (SQLExecDirect(
            stmt, (SQLCHAR *)"SELECT COUNT(*) FROM V$TABLES",
            SQL_NTS) != SQL_SUCCESS) {
        SQLFreeStmt(stmt, SQL_DROP);
        SQLDisconnect(dbc);
        SQLFreeConnect(dbc);
        SQLFreeEnv(env);
        return 7;
    }

    puts("query succeeded");
    SQLFreeStmt(stmt, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return 0;
}
```

To report failures, read SQLSTATE, the native error code, and the message using
`SQLGetDiagRec()` or `SQLError()` in existing code.

## Standard Execution Flow

1. Allocate environment and connection handles.
2. Connect with `SQLDriverConnect()` or `SQLConnect()`.
3. Allocate a statement handle.
4. Execute SQL with `SQLPrepare()` and `SQLExecute()`, or `SQLExecDirect()`.
5. Read SELECT results with `SQLBindCol()` and `SQLFetch()`.
6. Release statement, connection, and environment resources in that order.

Bind input with `SQLBindParameter()` instead of concatenating strings. Check nullability
with the last argument of `SQLDescribeCol()` or with
`SQLColAttribute(..., SQL_DESC_NULLABLE, ...)`.

## Named Bind Parameter

If the server and driver support named parameters, use `:name` placeholders and
`SQLBindParameterByName()`. A repeated name binds one value to all matching positions. See
[Named Bind Parameter](/dbms/reference/sql/syntax/named-bind-parameter-syntax/) for common
constraints and examples.

When support is unverified, use standard `?` placeholders and `SQLBindParameter()`.

## ROWID from INSERT

To obtain the generated ROWID after a successful single `INSERT ... VALUES` in Standard
Edition, use the following:

- SQLCLI extension: `SQLGetGeneratedRowID()`
- Standard ODBC: no standard API dedicated to generated ROWID

Do not assume the same return behavior for batches, Append, `INSERT ... SELECT`, or UPSERT.
See [ROWID and INSERT Result IDs](/dbms/reference/sql/rowid/) for the exact scope.

## Append Extensions

High-speed ingestion uses an Append flow separate from ordinary statements.

| Step | Main functions |
|------|-----------|
| Open | `SQLAppendOpen()`; `SQLAppendOpenColumns()`/`W()` for selected columns |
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

## Threads and Resource Management

- Use separate connections and statements per thread.
- Do not use a statement or Append handle concurrently from multiple threads.
- Provide cleanup routines that release handles in reverse order on every error path.
- Before retrying, ensure the previous connection and Append state are fully closed.
- Record both success and failure counts for bulk ingestion.

## Check API Details

The installed `$MACHBASE_HOME/include/machbase_sqlcli.h` is the reference for function
prototypes, constants, and structures matching the library. Do not mix examples with
headers from another version. Include compilation, linking, and a port 5656 connection
test in the deployment pipeline.

## DECIMAL Append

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

## ARRAY and Selected-Column Append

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
[complete standard Open example](../data-input-load-export/array-append/#c-full-open),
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
[Sparse ARRAY and Selected-Column Append API](../data-input-load-export/array-append/)
for descriptor definitions, whole-array and element NULL handling, and direct ODBC
handle restrictions.

<a id="genuinely-empty-and-null-binding"></a>

## Genuinely Empty and NULL Binding

{{< dbms_since "v9.0.0" >}}

On a server and driver that support protocol 4.0.5, an explicit length indicator of 0 for a
variable-length input is a genuinely empty value, not NULL. SQL_NULL_DATA is SQL NULL, and the
existing NULL policy for an empty string sent with SQL_NTS is kept. Use a valid value buffer and
indicator even when sending a zero-length value.
The SQL literal `''` is not a way to produce a genuinely empty bind.

Receive binaries with SQL_C_BINARY. Do not confuse the HEX display of SQL_C_CHAR or the CLI output
with SQL's BLOB→character CAST. Distinguish a result indicator of 0 from SQL_NULL_DATA as well.
A BLOB can be reported as SQL_BINARY by SQLDescribeCol and as SQL_BLOB in the type attribute of
SQLColAttribute, and the lengths from both APIs denote the same result payload limit.

The result of BLOB_TO_TEXT is TEXT and the result of TEXT_TO_BLOB is BLOB. The declared length of
a non-constant result is 64 MiB, while a constant-folded result can shrink to the actual length.
INSERTing into a storage carrier that cannot preserve a genuinely empty value raises an error and
is not substituted with NULL.

See [the character set conversion functions](/dbms/reference/sql/functions/functions-full/#blob_to_text)
and [server and driver compatibility](/dbms/reference/support-scope-constraints/compatibility-xma-protocol/#transmitting-genuinely-empty-values).

## Checking Buffer Size for a Variable-Length ARRAY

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

## MachCLI

{{< dbms_version_status "unsupported" "v8.7.0" >}} In 8.5, applications included `machcli.h` and called `MachCLI*()`. Port these calls to Machbase SQLCLI (`machbase_sqlcli.h`) or ODBC and rebuild. The MachEngine `Mach*()` API remains available.

[Migration from 8.5](../../reference/support-scope-constraints/compatibility-version/#removed-features-870)

## Types, cancellation and diagnostics

{{< dbms_since "v9.0.0" >}}

The mappings follow BOOLEAN, DATE, TIME and TIMESTAMP WITHOUT TIME ZONE in order.

| Task | APIs and values |
|---|---|
| Types | `SQL_BIT, SQL_TYPE_DATE, SQL_TYPE_TIME, SQL_TYPE_TIMESTAMP` |
| Read nanoseconds | `SQL_C_MACHBASE_TIME_NS, SQL_TIMESTAMP_STRUCT.fraction` |
| Parameters and NULL | `SQLDescribeParam, SQL_NULL_DATA` |
| Cancellation | `SQLCancel(hstmt)` |
| Diagnostics | `SQLGetDiagRec, SQLGetDiagField, HY008` |

[Cancellation and connection reuse](../concepts-common/#cancel90) · [Error
positions](../../reference/error-codes/#sqlstate)

A tie may surface during execution or fetching. Check `SQLGetDiagRec` (`NativeError`, `SQLState`)
before the next request. Error 2391 identifies a tie. SQLSTATE `21000` is shared with other errors.
[Compatibility with earlier servers](../../reference/error-codes/#tie-conflict)

## Read an error position in C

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
