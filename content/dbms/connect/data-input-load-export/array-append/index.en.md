---
type: dbms
title: Sparse arrays and column selection in Append
weight: 10
toc: true
description: Send readings for a subset of four channels and distinguish missing elements from a NULL array.
nextstep: sql/types/array
aliases:
  - /dbms/development-tools-integration/data-input-load-export/array-append/
  - /dbms-9.0/development-tools-integration/data-input-load-export/array-append/
---

{{< dbms_since "v8.7.0" >}}

Suppose you store readings from four channels in one `A INT32[4]` column. Only channels 1 and 4 report values on the first sample. SQL counts array positions **from 0**, so write these values to `A[0]` and `A[3]`.

| Channels received | Positions and values to send | Array length |
|---|---|---:|
| 1 and 4 | 10 at `A[0]` and 40 at `A[3]` | 4 |
| 2 and 4 | 200 at `A[1]` and 400 at `A[3]` | 4 |
| No readings | An array with four NULL elements | 4 |
| No array | The entire array is NULL | NULL |

Writing 0 at a position stores a valid reading of zero. Omitted positions in the table above contain NULL. In the [query results](#verify-the-results), compare `ARRAY_LENGTH(A)` to distinguish an absent array from an array with no readings.

If the positions vary by row, use a **sparse ARRAY** with position and value pairs. If you always send the same two positions, **select the columns** `ID`, `A[0]`, and `A[3]` once when opening the session and send only values for each row. You can combine both approaches by selecting `ID` and `A`, then passing a different sparse object for each `A`. Node.js requires column definitions even for full rows.

## Examples by language {#examples-by-language}

Read [Prepare the exercise](#prepare-and-rerun-the-examples), select one language and one method, and [verify the four rows](#verify-the-results). Running examples consecutively against the same table creates duplicates.

| SDK | Full-row input | Selected input |
|---|---|---|
| [C SQLCLI](/dbms/connect/cli-odbc/) | [Standard Open](#c-full-open) | [Select columns or elements](#c-selected-open) |
| C++ SQLCLI | [Standard Open](#cpp-full-open) | [Select columns or elements](#cpp-selected-open) |
| Machbase ODBC extensions | [Standard Open](#odbc-full-open) | [Select columns or elements](#odbc-selected-open) |
| [JDBC](/dbms/connect/jdbc/append-api/) | [Standard Open](#jdbc-full-open) | [Select columns or elements](#jdbc-selected-open) |
| [Python DB-API](/dbms/connect/python/) | [Omit the columns argument](#python-full-open) | [Specify columns](#python-selected-open) |
| Python compatibility API | [appendOpen](#python-legacy-full-open) | [appendOpenColumns](#python-legacy-selected-open) |
| [Node.js](/dbms/connect/node-js-typescript/) | [Define all columns](#node-full-columns) | [Define selected columns](#append-with-selected-column-and-element-definitions-ref) |
| [.NET](/dbms/connect/net-connector/) | [Standard Open](#dotnet-full-open) | [Select columns or elements](#dotnet-selected-open) |
| [Go](/dbms/connect/go/) | [Omit column arguments](#go-full-open) | [Select columns or elements](#go-selected-open) |

For `ARRAY` declarations, ordinary input, queries, and SDK-specific dense ARRAY handling,
see [Numeric ARRAY Types](/dbms/sql/types/array/).

## Choose an input method {#choose-an-input-method}

| Requirement | Recommended method |
|---|---|
| Specify only populated positions in one SQL row | `ARRAY_SPARSE(position => value, ...)` |
| Populate the same positions in multiple Append rows | `A[0]`, `A[3]` targets in Append Open |
| Append full rows with standard Open and varying ARRAY positions | Pass an SDK sparse object as the ARRAY value in each full row |
| Populate selected columns with varying ARRAY positions | Select the entire `A` column and pass an SDK sparse object |
| An array is present but all elements are NULL | Empty sparse object |
| A NULL ARRAY | SQL `NULL` or the SDK's NULL value for the entire array |

Positions are 0-based in SQL and all Machbase-specific SDK APIs.

## Write values at different positions with SQL {#write-values-at-different-positions-with-sql}

Use `ARRAY_INSERT_EXAMPLE` in this section to compare SQL expressions. The two forms for ID 2 produce the same row, so run only one of them. For an SDK-only exercise, skip to [Prepare empty tables](#prepare-and-rerun-the-examples).

### ARRAY_SPARSE {#array_sparse}

In INSERT or UPDATE contexts with a target column, specify only positions and values.

```sql
CREATE LOG TABLE ARRAY_INSERT_EXAMPLE
(
    ID LONG,
    A  INT32[4]
);

INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A)
VALUES (1, ARRAY_SPARSE(0 => 10, 3 => 40));
```

Where the target type cannot be inferred, such as SELECT, specify the element type and
element count first.

```sql
SELECT ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40);
SELECT ARRAY_SPARSE(DECIMAL(12,4)[4], 1 => 1.2500);
```

- Positions must be integer literals in `0..cardinality-1`.
- Pairs can appear in any order, but positions must be unique.
- Omitted positions and `position => NULL` produce NULL elements.
- `ARRAY_SPARSE()` or `ARRAY_SPARSE(INT32[4])` produces an ARRAY with all NULL elements.
- For a NULL array, use SQL `NULL`. `ARRAY_SPARSE()` creates an array with all elements NULL.
- An invalid position or element conversion fails the entire statement.

### Specify positions and values in brackets {#direct-sparse-shorthand}

Position/value pairs can appear directly inside brackets without the `ARRAY_SPARSE` wrapper.

```sql
INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A)
VALUES (2, [0 => 10, 3 => 40]);

SELECT [1 => 12, 33 => 23];
```

If the target is an ARRAY, the expression uses its type and element count. A standalone expression infers a common numeric type as for a dense ARRAY. It calculates the element count as `highest position + 1`, so the second example produces `INT32[34]`.

A standalone sparse ARRAY with all NULL elements causes an error because its element type cannot be inferred. Use `ARRAY_SPARSE(TYPE[N], ...)` in that case. `[]` remains the empty dense array constructor. `ARRAY[0 => 1]` is unsupported.

### Specify positions in the INSERT column list {#specify-positions-in-the-insert-column-list}

When several rows use the same positions, specify the elements directly in the column list. If you already inserted ID 2 in the previous section, add only IDs 3 and 4 below.

```sql
INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A[0], A[3])
VALUES (2, 10, 40);

-- A exists, but all elements are NULL.
INSERT INTO ARRAY_INSERT_EXAMPLE (ID, A[0], A[3])
VALUES (3, NULL, NULL);

-- A itself is NULL.
INSERT INTO ARRAY_INSERT_EXAMPLE (ID)
VALUES (4);
```

You cannot specify both `A` and `A[0]` in the same target list, or specify an element twice. A scalar column or an out-of-range position as an element target causes an error.

Element-position targets are supported in `INSERT ... VALUES` and Append selection lists.
They are not supported in `INSERT ... SELECT` or `UPDATE ... SET A[0] = ...`.

After comparing the SQL expressions, drop only the `ARRAY_INSERT_EXAMPLE` table you just created. The SDK examples use a separate table named `ARRAY_APPEND_EXAMPLE`.

## Common Append rules {#common-append-rules}

### Append full rows or selected columns {#append-full-rows-or-selected-columns}

Standard Open uses the table input column order. Selected Open uses the specified target
list order. The standard Open examples below pass two values, `ID` then `A`, without an
extra `_arrival_time`. Each API in these examples handles the automatic LOG timestamp.
Use the SDK timestamp API to provide an explicit arrival time.

Node.js does not have separate standard and selected Open methods. Full-row input also
requires column definitions with `name` and `type`. These examples list `ID` and `A` in
table order. Calling only `appendOpen(table)` or passing an empty column list is unsupported.

### Prepare and rerun the examples {#prepare-and-rerun-the-examples}

In the terminal where you set the [shared connection variables](/dbms/connect/#common-connection-information), run your SDK's first read-only query. Use the same database and account for the program and SQL. Examples that construct the connection string directly assume values without semicolons.

The **standard Open examples** have `full` in their filenames and require the following empty table.

```sql
CREATE LOG TABLE ARRAY_APPEND_FULL_EXAMPLE (ID LONG, A INT32[4]);
```

The **selected-column Open examples** use the following empty table. The [C example for selected columns](#c-selected-open) creates it directly, so skip this step for that example.

```sql
CREATE LOG TABLE ARRAY_APPEND_EXAMPLE (ID LONG, A INT32[4]);
```

Stop if the name is in use. If you created that table in a previous SDK example, follow [Cleanup](#sparse-append-cleanup) and create a new empty table. If the table belongs to someone else, use a different practice database or change the name in both the code and setup SQL. Start with an empty table when testing another SDK as well.

### Common results {#common-results}

Both methods create the following four rows. The standard example uses a sparse object
for ID=1. The selected example uses fixed element targets for ID=1.

```text
ID=1  A=[10,null,null,40]       Sparse object or fixed element positions
ID=2  A=[null,200,null,400]     Sparse object for the ARRAY column
ID=3  A=[null,null,null,null]   Empty sparse object
ID=4  A=NULL                    whole NULL
```

Omitted elements in a sparse object become NULL. With `entry_count == 0` or an empty sparse object, the array keeps its declared length and all elements are NULL. A NULL array has no array value, and `ARRAY_LENGTH` returns NULL.

### Open an appender for selected columns {#open-an-appender-for-selected-columns}

These rules apply to **the target list of a selected Open**. Omitting column arguments
from standard Open is not an empty selection list.

Ordinary columns omitted from the selection list follow existing Append rules.

- Nullable columns use NULL.
- Columns with DEFAULT use their default value.
- If a required-value column is missing, Append Open or row input fails.

The target list must be nonempty and unique, ignoring case. It cannot include both a
whole ARRAY and an element of that ARRAY. After Append Open, each row must supply exactly
the number and order of values in the target list.

Close an open Append handle even when row input fails. If Append Open itself fails, the
SDK cleans up internal state and the connection can be reused.

## C SQLCLI {#c-sqlcli}

Use the following public types for ARRAY input and retrieval.

| Type or constant | Purpose |
|---|---|
| `SQL_MACHBASE_ARRAY` | Identifies the SQL ARRAY type |
| `SQL_C_MACHBASE_ARRAY` | Dense ARRAY retrieval and binding descriptor |
| `SQL_C_MACHBASE_SPARSE_ARRAY` | Prepared sparse ARRAY input |
| `SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH` | Identifies an Append sparse descriptor |

<a id="c-full-open"></a>

### Append a sparse ARRAY with Standard Open {#append-a-sparse-array-with-standard-open}

Open with `SQLAppendOpen()` and pass `ID` and `A` in a `SQL_APPEND_PARAM` array. For `A`,
set `mVar.mData` to the address of `SQL_MACHBASE_SPARSE_ARRAY_DESC` and `mVar.mLength` to
`SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH`. No columns are selected. Use
`SQLAppendDataV3(..., row, 2)` to specify the value count. This example does not pass the
descriptor directly to the legacy `SQLAppendData(void *[])` API.

Use the empty `ARRAY_APPEND_FULL_EXAMPLE` created by the setup SQL. The descriptor and
position, value, and indicator buffers must remain valid until the Append call returns.
The same open handle sends different positions in the first two rows, then an empty sparse
array and a whole NULL.

```c
/* sparse_append_full.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <machbase_sqlcli.h>

static int ok(SQLRETURN rc)
{
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

static void fail(SQLHENV env, SQLHDBC dbc, SQLHSTMT stmt, const char *where)
{
    SQLCHAR state[6] = {0};
    SQLCHAR message[1024] = {0};
    SQLINTEGER native = 0;
    SQLSMALLINT length = 0;
    SQLError(env, dbc, stmt, state, &native, message,
             (SQLSMALLINT)sizeof(message), &length);
    fprintf(stderr, "%s: %s %d %s\n", where, state, (int)native, message);
    exit(EXIT_FAILURE);
}

int main(void)
{
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT sql = SQL_NULL_HSTMT;
    SQLHSTMT append = SQL_NULL_HSTMT;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    SQL_APPEND_PARAM row[2];
    SQLUSMALLINT positions[2] = {0, 3};
    SQLINTEGER values[2] = {10, 40};
    SQLLEN indicators[2] = {0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse;
    SQLBIGINT success = 0;
    SQLBIGINT failure = 0;
    SQLINTEGER id;
    SQLLEN idInd;
    SQLLEN textInd;
    SQLCHAR text[128];

    if (!ok(SQLAllocEnv(&env)) || !ok(SQLAllocConnect(env, &dbc)) ||
        !ok(SQLDriverConnect(dbc, NULL, conn, SQL_NTS, NULL, 0, NULL,
                             SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(dbc, &sql)) || !ok(SQLAllocStmt(dbc, &append)))
        fail(env, dbc, SQL_NULL_HSTMT, "connect");

    memset(&sparse, 0, sizeof(sparse));
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions;
    sparse.values = values;
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators;

    memset(row, 0, sizeof(row));
    if (!ok(SQLAppendOpen(append,
            (SQLCHAR*)"ARRAY_APPEND_FULL_EXAMPLE", 0)))
        fail(env, dbc, append, "sparse open");

    row[0].mLong = 1;
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "first sparse row");
    }

    positions[0] = 1;
    values[0] = 200;
    values[1] = 400;
    row[0].mLong = 2;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "sparse row");
    }

    row[0].mLong = 3;
    sparse.entry_count = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "empty sparse row");
    }

    row[0].mLong = 4;
    row[1].mVar.mData = NULL;
    row[1].mVar.mLength = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "whole NULL row");
    }
    success = 0;
    failure = 0;
    if (!ok(SQLAppendClose(append, &success, &failure)) ||
        success != 4 || failure != 0)
        fail(env, dbc, append, "sparse close");

    if (!ok(SQLExecDirect(sql,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID", SQL_NTS)))
        fail(env, dbc, sql, "select");
    if (!ok(SQLBindCol(sql, 1, SQL_C_SLONG, &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(sql, 2, SQL_C_CHAR, text, sizeof(text), &textInd)))
        fail(env, dbc, sql, "bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(sql);
        if (fetch == SQL_NO_DATA)
            break;
        if (!ok(fetch))
            fail(env, dbc, sql, "fetch verify");
        printf("%d %s\n", (int)id,
               textInd == SQL_NULL_DATA ? "NULL" : (char*)text);
    }

    SQLFreeStmt(append, SQL_DROP);
    SQLFreeStmt(sql, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return EXIT_SUCCESS;
}
```

```bash
cc -I"$MACHBASE_HOME/include" sparse_append_full.c \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append_full
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_full
```

The program checks Close for 4 successes and 0 failures, then prints the retrieved IDs
and arrays. Compare them with [Verify Results](#verify-the-results). On an input error, it closes
Append before exiting. Check which rows were actually stored before retrying.

<a id="c-selected-open"></a>

### Append with selected-column Open {#append-with-selected-column-open}

`SQLAppendOpenColumns()` and its wide-character variant accept an array of column-name
pointers terminated by `NULL`. There is no separate column-count argument.

```c
SQLRETURN SQL_API SQLAppendOpenColumns(
    SQLHSTMT     aStmtHandle,
    SQLCHAR     *aTableName,
    SQLCHAR    **aColumnNames,
    SQLINTEGER   aErrorCheckCount);

SQLRETURN SQL_API SQLAppendOpenColumnsW(
    SQLHSTMT     aStmtHandle,
    SQLWCHAR    *aTableName,
    SQLWCHAR   **aColumnNames,
    SQLINTEGER   aErrorCheckCount);
```

`aColumnNames == NULL` or a `NULL` first element raises an error. C pointers do not carry
array lengths, so the caller must provide a valid array through the final `NULL`. Omitting
the terminator can cause an out-of-bounds read. Do not assume it can be diagnosed safely.

At run time `sparse_append.c` creates `ARRAY_APPEND_EXAMPLE`, appends four rows, and prints the results. It stops at the creation step if the table already exists.

```c
/* sparse_append.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <machbase_sqlcli.h>

static int ok(SQLRETURN rc)
{
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

static void fail(SQLHENV env, SQLHDBC dbc, SQLHSTMT stmt, const char *where)
{
    SQLCHAR state[6] = {0};
    SQLCHAR message[1024] = {0};
    SQLINTEGER native = 0;
    SQLSMALLINT length = 0;
    SQLError(env, dbc, stmt, state, &native, message,
             (SQLSMALLINT)sizeof(message), &length);
    fprintf(stderr, "%s: %s %d %s\n", where, state, (int)native, message);
    exit(EXIT_FAILURE);
}

int main(void)
{
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT sql = SQL_NULL_HSTMT;
    SQLHSTMT append = SQL_NULL_HSTMT;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    SQLCHAR *fixed[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A[0]",
                        (SQLCHAR*)"A[3]", NULL};
    SQLCHAR *whole[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A", NULL};
    SQL_APPEND_PARAM row[3];
    SQLUSMALLINT positions[2] = {1, 3};
    SQLINTEGER values[2] = {200, 400};
    SQLLEN indicators[2] = {0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse;
    SQLBIGINT success = 0;
    SQLBIGINT failure = 0;
    SQLINTEGER id;
    SQLLEN idInd;
    SQLLEN textInd;
    SQLCHAR text[128];

    if (!ok(SQLAllocEnv(&env)) || !ok(SQLAllocConnect(env, &dbc)) ||
        !ok(SQLDriverConnect(dbc, NULL, conn, SQL_NTS, NULL, 0, NULL,
                             SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(dbc, &sql)) || !ok(SQLAllocStmt(dbc, &append)))
        fail(env, dbc, SQL_NULL_HSTMT, "connect");

    if (!ok(SQLExecDirect(sql,
        (SQLCHAR*)"CREATE LOG TABLE ARRAY_APPEND_EXAMPLE(ID LONG,A INT32[4])",
        SQL_NTS)))
        fail(env, dbc, sql, "create");

    memset(row, 0, sizeof(row));
    row[0].mLong = 1;
    row[1].mInteger = 10;
    row[2].mInteger = 40;
    if (!ok(SQLAppendOpenColumns(append,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", fixed, 0)))
        fail(env, dbc, append, "fixed open");
    if (!ok(SQLAppendDataV3(append, row, 3))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "fixed row");
    }
    if (!ok(SQLAppendClose(append, &success, &failure)) ||
        success != 1 || failure != 0)
        fail(env, dbc, append, "fixed close");

    memset(&sparse, 0, sizeof(sparse));
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions;
    sparse.values = values;
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators;

    memset(row, 0, sizeof(row));
    if (!ok(SQLAppendOpenColumns(append,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", whole, 0)))
        fail(env, dbc, append, "sparse open");

    row[0].mLong = 2;
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "sparse row");
    }

    row[0].mLong = 3;
    sparse.entry_count = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "empty sparse row");
    }

    row[0].mLong = 4;
    row[1].mVar.mData = NULL;
    row[1].mVar.mLength = 0;
    if (!ok(SQLAppendDataV3(append, row, 2))) {
        SQLAppendClose(append, &success, &failure);
        fail(env, dbc, append, "whole NULL row");
    }
    success = 0;
    failure = 0;
    if (!ok(SQLAppendClose(append, &success, &failure)) ||
        success != 3 || failure != 0)
        fail(env, dbc, append, "sparse close");

    if (!ok(SQLExecDirect(sql,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_EXAMPLE ORDER BY ID", SQL_NTS)))
        fail(env, dbc, sql, "select");
    if (!ok(SQLBindCol(sql, 1, SQL_C_SLONG, &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(sql, 2, SQL_C_CHAR, text, sizeof(text), &textInd)))
        fail(env, dbc, sql, "bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(sql);
        if (fetch == SQL_NO_DATA)
            break;
        if (!ok(fetch))
            fail(env, dbc, sql, "fetch verify");
        printf("%d %s\n", (int)id,
               textInd == SQL_NULL_DATA ? "NULL" : (char*)text);
    }

    SQLFreeStmt(append, SQL_DROP);
    SQLFreeStmt(sql, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    return EXIT_SUCCESS;
}
```

Use the following commands to build and run the example.

```bash
cc -I"$MACHBASE_HOME/include" sparse_append.c \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append
```

Descriptor positions are 0-based. They need not be sorted, but must be unique. An entry
indicator of `SQL_NULL_DATA` makes that element NULL. `entry_count == 0` represents an empty
sparse ARRAY. For a whole NULL, set `mVar.mData = NULL` and `mVar.mLength = 0`.

## C++ SQLCLI {#c-sqlcli-1}

<a id="cpp-full-open"></a>

### Append a sparse ARRAY with Standard Open {#append-a-sparse-array-with-standard-open-2}

Use the same descriptors and `SQLAppendOpen()` as C. Keep position/value buffers in
`std::array` and close Append on both success and exception paths. Prepare the standard
example table first.

```cpp
/* sparse_append_full.cpp */
#include <array>
#include <stdio.h>
#include <stdlib.h>
#include <iostream>
#include <stdexcept>
#include <machbase_sqlcli.h>

static bool ok(SQLRETURN rc) {
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

struct Handles {
    SQLHENV env{SQL_NULL_HENV};
    SQLHDBC dbc{SQL_NULL_HDBC};
    SQLHSTMT stmt{SQL_NULL_HSTMT};
    ~Handles() {
        if (stmt != SQL_NULL_HSTMT) SQLFreeStmt(stmt, SQL_DROP);
        if (dbc != SQL_NULL_HDBC) { SQLDisconnect(dbc); SQLFreeConnect(dbc); }
        if (env != SQL_NULL_HENV) SQLFreeEnv(env);
    }
};

int main() {
    Handles h;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    if (!ok(SQLAllocEnv(&h.env)) || !ok(SQLAllocConnect(h.env, &h.dbc)) ||
        !ok(SQLDriverConnect(h.dbc, nullptr, conn, SQL_NTS, nullptr, 0,
                             nullptr, SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(h.dbc, &h.stmt)))
        throw std::runtime_error("connect");

    std::array<SQLUSMALLINT, 2> positions{0, 3};
    std::array<SQLINTEGER, 2> values{10, 40};
    std::array<SQLLEN, 2> indicators{0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse{};
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions.data();
    sparse.values = values.data();
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators.data();
    std::array<SQL_APPEND_PARAM, 2> row{};
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;

    SQLBIGINT success = 0, failure = 0;
    if (!ok(SQLAppendOpen(h.stmt, (SQLCHAR*)"ARRAY_APPEND_FULL_EXAMPLE", 0)))
        throw std::runtime_error("SQLAppendOpen");
    try {
        for (int id = 1; id <= 4; ++id) {
            row[0].mLong = id;
            if (id == 2) {
                positions[0] = 1;
                values[0] = 200;
                values[1] = 400;
            } else if (id == 3) {
                sparse.entry_count = 0;
            } else if (id == 4) {
                row[1].mVar.mData = nullptr;
                row[1].mVar.mLength = 0;
            }
            if (!ok(SQLAppendDataV3(h.stmt, row.data(), 2)))
                throw std::runtime_error("SQLAppendDataV3");
        }
    } catch (...) {
        SQLAppendClose(h.stmt, &success, &failure);
        throw;
    }
    if (!ok(SQLAppendClose(h.stmt, &success, &failure)) ||
        success != 4 || failure != 0)
        throw std::runtime_error("SQLAppendClose");

    if (!ok(SQLExecDirect(h.stmt,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID", SQL_NTS)))
        throw std::runtime_error("verify query");
    SQLINTEGER id{}; SQLLEN idInd{}, arrayInd{}; SQLCHAR value[128]{};
    if (!ok(SQLBindCol(h.stmt, 1, SQL_C_SLONG,
                       &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(h.stmt, 2, SQL_C_CHAR,
                       value, sizeof(value), &arrayInd)))
        throw std::runtime_error("bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(h.stmt);
        if (fetch == SQL_NO_DATA) break;
        if (!ok(fetch)) throw std::runtime_error("fetch verify");
        std::cout << id << ' ' <<
            (arrayInd == SQL_NULL_DATA ? "NULL" : (char*)value) << '\n';
    }
}
```

```bash
c++ -std=c++11 -I"$MACHBASE_HOME/include" sparse_append_full.cpp \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append_full_cpp
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_full_cpp
```

<a id="cpp-selected-open"></a>

### Append with selected-column Open {#append-with-selected-column-open-2}

Use SQLCLI descriptors without creating a C++-specific transport object. This example
uses an RAII wrapper to ensure close and sends descriptors while the C++ containers remain alive.

```cpp
/* sparse_append.cpp */
#include <array>
#include <stdio.h>
#include <stdlib.h>
#include <iostream>
#include <stdexcept>
#include <machbase_sqlcli.h>

static bool ok(SQLRETURN rc) {
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

struct Handles {
    SQLHENV env{SQL_NULL_HENV};
    SQLHDBC dbc{SQL_NULL_HDBC};
    SQLHSTMT stmt{SQL_NULL_HSTMT};
    ~Handles() {
        if (stmt != SQL_NULL_HSTMT) SQLFreeStmt(stmt, SQL_DROP);
        if (dbc != SQL_NULL_HDBC) { SQLDisconnect(dbc); SQLFreeConnect(dbc); }
        if (env != SQL_NULL_HENV) SQLFreeEnv(env);
    }
};

static void append(Handles& h, SQLCHAR **columns,
                   SQL_APPEND_PARAM *row, SQLINTEGER count) {
    SQLBIGINT success = 0, failure = 0;
    if (!ok(SQLAppendOpenColumns(h.stmt,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", columns, 0)))
        throw std::runtime_error("SQLAppendOpenColumns");
    try {
        if (!ok(SQLAppendDataV3(h.stmt, row, count)))
            throw std::runtime_error("SQLAppendDataV3");
    } catch (...) {
        SQLAppendClose(h.stmt, &success, &failure);
        throw;
    }
    if (!ok(SQLAppendClose(h.stmt, &success, &failure)) || failure != 0)
        throw std::runtime_error("SQLAppendClose");
}

int main() {
    Handles h;
    SQLCHAR conn[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connLength = snprintf((char *)conn, sizeof(conn),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connLength < 0 || connLength >= (int)sizeof(conn)) return 1;
    if (!ok(SQLAllocEnv(&h.env)) || !ok(SQLAllocConnect(h.env, &h.dbc)) ||
        !ok(SQLDriverConnect(h.dbc, nullptr, conn, SQL_NTS, nullptr, 0,
                             nullptr, SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(h.dbc, &h.stmt)))
        throw std::runtime_error("connect");

    SQLCHAR *fixed[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A[0]",
                        (SQLCHAR*)"A[3]", nullptr};
    std::array<SQL_APPEND_PARAM, 3> row{};
    row[0].mLong = 1; row[1].mInteger = 10; row[2].mInteger = 40;
    append(h, fixed, row.data(), 3);

    std::array<SQLUSMALLINT, 2> pos{1, 3};
    std::array<SQLINTEGER, 2> val{200, 400};
    std::array<SQLLEN, 2> ind{0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse{};
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = pos.data();
    sparse.values = val.data();
    sparse.value_stride = sizeof(val[0]);
    sparse.element_indicators = ind.data();

    SQLCHAR *whole[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A", nullptr};
    std::array<SQL_APPEND_PARAM, 2> sparseRow{};
    sparseRow[0].mLong = 2;
    sparseRow[1].mVar.mData = &sparse;
    sparseRow[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    append(h, whole, sparseRow.data(), 2);

    sparse.entry_count = 0;
    sparseRow[0].mLong = 3;
    append(h, whole, sparseRow.data(), 2);

    sparseRow[0].mLong = 4;
    sparseRow[1].mVar.mData = nullptr;
    sparseRow[1].mVar.mLength = 0;
    append(h, whole, sparseRow.data(), 2);

    if (!ok(SQLExecDirect(h.stmt,
        (SQLCHAR*)"SELECT ID,A FROM ARRAY_APPEND_EXAMPLE ORDER BY ID", SQL_NTS)))
        throw std::runtime_error("verify query");
    SQLINTEGER id{}; SQLLEN idInd{}, arrayInd{}; SQLCHAR value[128]{};
    if (!ok(SQLBindCol(h.stmt, 1, SQL_C_SLONG,
                       &id, sizeof(id), &idInd)) ||
        !ok(SQLBindCol(h.stmt, 2, SQL_C_CHAR,
                       value, sizeof(value), &arrayInd)))
        throw std::runtime_error("bind verify");
    for (;;) {
        SQLRETURN fetch = SQLFetch(h.stmt);
        if (fetch == SQL_NO_DATA) break;
        if (!ok(fetch)) throw std::runtime_error("fetch verify");
        std::cout << id << ' ' <<
            (arrayInd == SQL_NULL_DATA ? "NULL" : (char*)value) << '\n';
    }
}
```

```bash
c++ -std=c++11 -I"$MACHBASE_HOME/include" sparse_append.cpp \
  -L"$MACHBASE_HOME/lib" -lmachbasecli -lm -ldl -lrt -pthread \
  -o sparse_append_cpp
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_cpp
```

## Machbase ODBC extension {#machbase-odbc-extension}

<a id="odbc-full-open"></a>

### Append a sparse ARRAY with Standard Open {#append-a-sparse-array-with-standard-open-3}

A C program linked directly to the Machbase driver can use `sparse_append_full.c` from
the [standard C Open example](#c-full-open) unchanged. It sends sparse descriptors with
`SQLAppendDataV3()` after `SQLAppendOpen()` and does not call `OpenColumns`. Build with
matching versions of the headers and ODBC extension library.

```bash
cc -I"$MACHBASE_HOME/include" sparse_append_full.c \
  -L"$MACHBASE_HOME/lib" -lmachbasecli_dll -lm -ldl -lrt -pthread \
  -o sparse_append_full_odbc
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_append_full_odbc
```

Prepare the standard example table before running. These handles are created directly
by the Machbase driver. Do not mix them with generic ODBC Driver Manager handles.

<a id="odbc-selected-open"></a>

### Append with selected-column Open {#append-with-selected-column-open-3}

ODBC C applications linked directly to the Machbase driver library and using
`machbase_sqlcli.h` can use the same extension functions. This example inserts four rows
through the direct Machbase driver API. Create the table first using the preceding DDL.

```c
/* sparse_odbc.c */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <machbase_sqlcli.h>

static int ok(SQLRETURN rc) {
    return rc == SQL_SUCCESS || rc == SQL_SUCCESS_WITH_INFO;
}

int main(void) {
    SQLHENV env = SQL_NULL_HENV;
    SQLHDBC dbc = SQL_NULL_HDBC;
    SQLHSTMT stmt = SQL_NULL_HSTMT;
    SQLBIGINT success = 0, failure = 0;
    SQLCHAR connection[1024];
    const char *host = getenv("MACH_HOST"), *port = getenv("MACH_PORT");
    const char *user = getenv("MACH_USER"), *pwd = getenv("MACHBASE_PASSWORD");
    if (!host || !port || !user || !pwd) return 1;
    int connectionLength = snprintf((char *)connection, sizeof(connection),
        "SERVER=%s;PORT_NO=%s;UID=%s;PWD=%s;CONNTYPE=1", host, port, user, pwd);
    if (connectionLength < 0 || connectionLength >= (int)sizeof(connection)) return 1;

    if (!ok(SQLAllocEnv(&env)) ||
        !ok(SQLAllocConnect(env, &dbc)) ||
        !ok(SQLDriverConnect(dbc, NULL, connection, SQL_NTS,
                             NULL, 0, NULL, SQL_DRIVER_NOPROMPT)) ||
        !ok(SQLAllocStmt(dbc, &stmt)))
        return 1;

    SQLCHAR *fixed[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A[0]",
                        (SQLCHAR*)"A[3]", NULL};
    SQL_APPEND_PARAM row[3] = {0};
    row[0].mLong = 1; row[1].mInteger = 10; row[2].mInteger = 40;
    if (!ok(SQLAppendOpenColumns(stmt,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", fixed, 0))) return 2;
    if (!ok(SQLAppendDataV3(stmt, row, 3))) {
        SQLAppendClose(stmt, &success, &failure);
        return 2;
    }
    if (!ok(SQLAppendClose(stmt, &success, &failure)) ||
        success != 1 || failure != 0) return 2;

    SQLUSMALLINT positions[2] = {1, 3};
    SQLINTEGER values[2] = {200, 400};
    SQLLEN indicators[2] = {0, 0};
    SQL_MACHBASE_SPARSE_ARRAY_DESC sparse = {0};
    sparse.struct_size = sizeof(sparse);
    sparse.element_c_type = SQL_C_SLONG;
    sparse.cardinality = 4;
    sparse.entry_count = 2;
    sparse.positions = positions;
    sparse.values = values;
    sparse.value_stride = sizeof(values[0]);
    sparse.element_indicators = indicators;
    SQLCHAR *whole[] = {(SQLCHAR*)"ID", (SQLCHAR*)"A", NULL};
    memset(row, 0, sizeof(row));
    row[0].mLong = 2;
    row[1].mVar.mData = &sparse;
    row[1].mVar.mLength = SQL_APPEND_SPARSE_ARRAY_DESC_LENGTH;
    if (!ok(SQLAppendOpenColumns(stmt,
            (SQLCHAR*)"ARRAY_APPEND_EXAMPLE", whole, 0))) return 3;
    if (!ok(SQLAppendDataV3(stmt, row, 2))) {
        SQLAppendClose(stmt, &success, &failure);
        return 3;
    }
    sparse.entry_count = 0;
    row[0].mLong = 3;
    if (!ok(SQLAppendDataV3(stmt, row, 2))) {
        SQLAppendClose(stmt, &success, &failure);
        return 3;
    }
    row[0].mLong = 4;
    row[1].mVar.mData = NULL;
    row[1].mVar.mLength = 0;
    if (!ok(SQLAppendDataV3(stmt, row, 2))) {
        SQLAppendClose(stmt, &success, &failure);
        return 3;
    }
    success = 0;
    failure = 0;
    if (!ok(SQLAppendClose(stmt, &success, &failure)) ||
        success != 3 || failure != 0) return 3;

    SQLFreeStmt(stmt, SQL_DROP);
    SQLDisconnect(dbc);
    SQLFreeConnect(dbc);
    SQLFreeEnv(env);
    puts("ODBC sparse append OK");
    return 0;
}
```

```bash
cc sparse_odbc.c -I"$MACHBASE_HOME/include" -L"$MACHBASE_HOME/lib" \
  -lmachbasecli_dll -lm -ldl -lrt -pthread -o sparse_odbc
LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" ./sparse_odbc
```

{{< callout type="warning" >}}
A generic ODBC Driver Manager and the direct SQLCLI extension use different handle ABIs. Keep statement handles created by the Driver Manager out of calls to direct SQLCLI extensions. To select columns for Append, use the Machbase driver extension and handles obtained directly from the driver. Generic ODBC APIs cannot specify Append Open targets.
{{< /callout >}}

## JDBC {#jdbc}

<a id="jdbc-full-open"></a>

### Append a sparse ARRAY with Standard Open {#append-a-sparse-array-with-standard-open-4}

Use the `executeAppendOpen(table, errorCheckCount)` overload. Pass `ID` and
`MachSparseArray` according to the returned metadata, without manually adding the standard
example table's automatic timestamp. `null` means whole NULL. An empty `MachSparseArray`
means an array with all NULL elements.

Save as `SparseAppendFull.java` and run with a JDBC JAR that includes ARRAY support.

```java
import com.machbase.jdbc.MachConnection;
import com.machbase.jdbc.MachSparseArray;
import com.machbase.jdbc.MachStatement;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

public class SparseAppendFull {
    public static void main(String[] args) throws Exception {
        try (MachConnection con = (MachConnection)DriverManager.getConnection(
                 "jdbc:machbase://" + System.getenv("MACH_HOST") + ":" +
                 System.getenv("MACH_PORT") + "/machbasedb",
                 System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
             MachStatement st = (MachStatement)con.createStatement()) {
            Map<Integer, Object> entries = new HashMap<Integer, Object>();
            entries.put(0, 10);
            entries.put(3, 40);
            MachSparseArray sparse = con.createSparseArrayOf("INT32", 4, entries);

            try (ResultSet opened = st.executeAppendOpen("ARRAY_APPEND_FULL_EXAMPLE", 0)) {
                try {
                    ResultSetMetaData meta = opened.getMetaData();
                    for (int id = 1; id <= 4; id++) {
                        if (id == 2) sparse.clear().set(1, 200).set(3, 400);
                        if (id == 3) sparse.clear();
                        ArrayList<Object> row = new ArrayList<Object>();
                        row.add(Long.valueOf(id));
                        row.add(id == 4 ? null : sparse);
                        st.executeAppendData(meta, row);
                    }
                } finally {
                    st.executeAppendClose();
                }
            }

            try (ResultSet rs = st.executeQuery(
                     "SELECT ID,A,ARRAY_LENGTH(A) " +
                     "FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID")) {
                int count = 0;
                while (rs.next()) {
                    System.out.println(rs.getLong(1) + " " + rs.getString(2));
                    count++;
                }
                if (count != 4) throw new IllegalStateException("Expected 4 rows");
            }
        }
    }
}
```

```bash
export MACHBASE_JDBC_JAR="$MACHBASE_HOME/lib/machbase.jar"
javac -cp "$MACHBASE_JDBC_JAR" SparseAppendFull.java
java -cp ".:$MACHBASE_JDBC_JAR" SparseAppendFull
```

Set `MACHBASE_JDBC_JAR` to the actual JDBC JAR path. The classpath separator above is for
Linux. Confirm that four rows are retrieved without errors, then compare with the
[common expected results](#verify-the-results).

<a id="jdbc-selected-open"></a>

### Append with selected-column Open {#append-with-selected-column-open-4}

The existing `executeAppendOpen(String, int)` remains the full-row API. Specify selected
targets with the following overload.

```java
ResultSet executeAppendOpen(String tableName,
                            String[] inputColumns,
                            int errorCheckCount)
```

```java
import com.machbase.jdbc.MachConnection;
import com.machbase.jdbc.MachSparseArray;
import com.machbase.jdbc.MachStatement;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;

public class SparseAppend {
    static void append(MachStatement st, String[] columns, Object[][] values)
        throws Exception {
        try (ResultSet metaResult = st.executeAppendOpen(
                 "ARRAY_APPEND_EXAMPLE", columns, 0)) {
            ResultSetMetaData meta = metaResult.getMetaData();
            try {
                for (Object[] value : values) {
                    ArrayList<Object> row = new ArrayList<Object>();
                    for (Object item : value) row.add(item);
                    st.executeAppendData(meta, row);
                }
            } finally {
                st.executeAppendClose();
            }
        }
    }

    public static void main(String[] args) throws Exception {
        Class.forName("com.machbase.jdbc.MachDriver");
        MachConnection con = (MachConnection)DriverManager.getConnection(
            "jdbc:machbase://" + System.getenv("MACH_HOST") + ":" +
                 System.getenv("MACH_PORT") + "/machbasedb",
                 System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
        try {
            try (MachStatement st = (MachStatement)con.createStatement()) {
                append(st, new String[] {"ID", "A[0]", "A[3]"},
                       new Object[][] {{1L, 10, 40}});

                Map<Integer,Object> entries = new HashMap<Integer,Object>();
                entries.put(1, 200);
                entries.put(3, 400);
                MachSparseArray sparse = con.createSparseArrayOf(
                    "INT32", 4, entries);
                MachSparseArray empty = con.createSparseArrayOf(
                    "INT32", 4, new HashMap<Integer,Object>());
                append(st, new String[] {"ID", "A"}, new Object[][] {
                    {2L, sparse}, {3L, empty}, {4L, null}
                });

                try (ResultSet rs = st.executeQuery(
                    "SELECT ID,A,ARRAY_LENGTH(A) " +
                    "FROM ARRAY_APPEND_EXAMPLE ORDER BY ID")) {
                    while (rs.next())
                        System.out.println(
                            rs.getLong(1) + " " + rs.getString(2));
                }
            }
        } finally {
            con.close();
        }
    }
}
```

Save the code as `SparseAppend.java` and run it. It writes to a different table from the standard example above.

```bash
export MACHBASE_JDBC_JAR="$MACHBASE_HOME/lib/machbase.jar"
javac -cp "$MACHBASE_JDBC_JAR" SparseAppend.java
java -cp ".:$MACHBASE_JDBC_JAR" SparseAppend
```

Map keys passed to `createSparseArrayOf()` are 0-based element positions. Reuse an object
with `MachSparseArray.clear()` and `set()`. An empty map means an ARRAY with all NULL
elements. Java `null` means whole NULL.

## Python DB-API {#python-db-api}

<a id="python-full-open"></a>

### Append a sparse ARRAY without a column list {#append-a-sparse-array-without-a-column-list}

The DB-API `append()` handles Open, input, and Close internally. Omit `columns=` and pass
`ID` and `SparseArray` in each row. Prepare the standard example table first, then save
and run the following as `sparse_append_full.py`.

```python
import os
from machbaseAPI import SparseArray, connect

conn = connect(host=os.environ["MACH_HOST"], port=int(os.environ["MACH_PORT"]),
               user=os.environ["MACH_USER"], password=os.environ["MACHBASE_PASSWORD"])
try:
    first = SparseArray(4).set(0, 10).set(3, 40)
    second = SparseArray(4).set(1, 200).set(3, 400)
    empty = SparseArray(4)
    conn.append("ARRAY_APPEND_FULL_EXAMPLE", [
        [1, first], [2, second], [3, empty], [4, None],
    ])
    rows = conn.cursor(dictionary=False).execute(
        "SELECT ID,A,ARRAY_LENGTH(A) "
        "FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID"
    ).fetchall()
    expected = [
        (1, [10, None, None, 40], 4),
        (2, [None, 200, None, 400], 4),
        (3, [None, None, None, None], 4),
        (4, None, None),
    ]
    assert rows == expected, rows
    print("Python full-row sparse append OK")
finally:
    conn.close()
```

```bash
python3 sparse_append_full.py
```

If the query results match expectations, it prints `Python full-row sparse append OK`.

<a id="python-selected-open"></a>

### Append with selected columns {#append-with-selected-columns}

The existing `append(table, rows)` is unchanged. Use the `columns=` keyword for selected targets.

```python
import os
from machbaseAPI import SparseArray, connect


def main():
    conn = connect(host=os.environ["MACH_HOST"], port=int(os.environ["MACH_PORT"]),
                   user=os.environ["MACH_USER"], password=os.environ["MACHBASE_PASSWORD"],
                   database="MACHBASEDB")
    try:
        conn.append(
            "ARRAY_APPEND_EXAMPLE",
            [[1, 10, 40]],
            columns=["ID", "A[0]", "A[3]"],
        )

        sparse = SparseArray(4).set(1, 200).set(3, 400)
        empty = SparseArray(4)
        conn.append(
            "ARRAY_APPEND_EXAMPLE",
            [[2, sparse], [3, empty], [4, None]],
            columns=["ID", "A"],
        )

        rows = conn.cursor(dictionary=False).execute(
            "SELECT ID,A,ARRAY_LENGTH(A) "
            "FROM ARRAY_APPEND_EXAMPLE ORDER BY ID"
        ).fetchall()
        expected = [
            (1, [10, None, None, 40], 4),
            (2, [None, 200, None, 400], 4),
            (3, [None, None, None, None], 4),
            (4, None, None),
        ]
        assert rows == expected, rows
        print("Python sparse append OK")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
```

`SparseArray.clear()` resets all elements to NULL while preserving the element count.

### Python legacy wrapper {#python-legacy-wrapper}

<a id="python-legacy-full-open"></a>

#### Append with Standard appendOpen {#append-with-standard-appendopen}

Open with `appendOpen(table)`, then use `appendData()`. A sparse array does not require
`appendOpenColumns()`. Prepare the standard example table, then save and run as
`sparse_append_full_legacy.py`.

```python
import os
from machbaseAPI import SparseArray, machbase

db = machbase()
if db.open(os.environ["MACH_HOST"], os.environ["MACH_USER"],
           os.environ["MACHBASE_PASSWORD"], int(os.environ["MACH_PORT"])) != 1:
    raise RuntimeError(db.result())
try:
    if db.appendOpen("ARRAY_APPEND_FULL_EXAMPLE") != 1:
        raise RuntimeError(db.result())
    try:
        sparse = SparseArray(4).set(0, 10).set(3, 40)
        for row_id in range(1, 5):
            if row_id == 2:
                sparse.clear().set(1, 200).set(3, 400)
            if row_id == 3:
                sparse.clear()
            row = [row_id, None if row_id == 4 else sparse]
            if db.appendData("ARRAY_APPEND_FULL_EXAMPLE", None, row) != 1:
                raise RuntimeError(db.result())
    finally:
        if db.appendClose() != 1:
            raise RuntimeError(db.result())
    if db.select(
        "SELECT ID,A,ARRAY_LENGTH(A) "
        "FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID"
    ) != 1:
        raise RuntimeError(db.result())
    print(db.result())
finally:
    db.close()
```

```bash
python3 sparse_append_full_legacy.py
```

Compare the query output from `db.result()` with the [common expected results](#verify-the-results).

<a id="python-legacy-selected-open"></a>

#### Append with selected-column Open {#append-with-selected-column-open-5}

The existing `appendOpen(table, types=None)` remains the full-row API. Use
`appendOpenColumns(table, columns, types=None)` for selected targets.

```python
import os
from machbaseAPI import SparseArray, machbase

db = machbase()
if db.open(os.environ["MACH_HOST"], os.environ["MACH_USER"],
           os.environ["MACHBASE_PASSWORD"], int(os.environ["MACH_PORT"])) != 1:
    raise RuntimeError(db.result())
try:
    if db.appendOpenColumns(
        "ARRAY_APPEND_EXAMPLE", ["ID", "A[0]", "A[3]"]
    ) != 1:
        raise RuntimeError(db.result())
    try:
        if db.appendData(
            "ARRAY_APPEND_EXAMPLE", None, [1, 10, 40]
        ) != 1:
            raise RuntimeError(db.result())
    finally:
        if db.appendClose() != 1:
            raise RuntimeError(db.result())

    sparse = SparseArray(4).set(1, 200).set(3, 400)
    empty = SparseArray(4)
    if db.appendOpenColumns(
        "ARRAY_APPEND_EXAMPLE", ["ID", "A"]
    ) != 1:
        raise RuntimeError(db.result())
    try:
        for row in ([2, sparse], [3, empty], [4, None]):
            if db.appendData("ARRAY_APPEND_EXAMPLE", None, row) != 1:
                raise RuntimeError(db.result())
    finally:
        if db.appendClose() != 1:
            raise RuntimeError(db.result())
finally:
    db.close()
```

The value count and order in `appendData()` follow the open target list. For new code,
prefer the more concise DB-API `append(..., columns=...)`.

## Node.js {#nodejs}

<a id="node-full-columns"></a>

### Append a sparse ARRAY with all column definitions {#append-a-sparse-array-with-all-column-definitions}

Node.js also uses `appendOpen()` for sparse arrays. However, the current
`@machbase/ts-client` requires `columns` in `appendOpen(table, columns, options?)`. There
is no separate `OpenColumns` method. Full and selected input use the same method.

The example defines both input columns, `ID` then `A`, for the standard example table.
It does not specify element targets such as `A[0]` in Open. Each row's `SparseArray`
chooses the positions. Save as `sparse_append_full.js` and run in a project using a
package with ARRAY support.

```javascript
'use strict';
const { createConnection, SparseArray } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST, port: Number(process.env.MACH_PORT),
    user: process.env.MACH_USER, password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  try {
    const stream = await conn.appendOpen('ARRAY_APPEND_FULL_EXAMPLE', [
      { name: 'ID', type: 'int64' },
      { name: 'A', type: 'int32-array' },
    ]);
    try {
      await stream.append([
        [1n, new SparseArray(4).set(0, 10).set(3, 40)],
        [2n, new SparseArray(4).set(1, 200).set(3, 400)],
        [3n, new SparseArray(4)],
        [4n, null],
      ]);
    } finally {
      await stream.close();
    }
    const [rows] = await conn.query(
      'SELECT ID,A,ARRAY_LENGTH(A) LEN ' +
      'FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID',
    );
    if (rows.length !== 4) throw new Error('Expected 4 rows');
    console.log(rows);
  } finally {
    await conn.end();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
```

```bash
node sparse_append_full.js
```

Check that four rows are retrieved and compare with the [common expected results](#verify-the-results).
Calling `appendOpen(table)` without column definitions or passing `[]` for automatic
inference is not supported.

<a id="append-with-selected-column-and-element-definitions-ref"></a>

### Append with selected column and element definitions {#append-with-selected-column-and-element-definitions}

Set `AppendColumnDefinition.name` to a whole-column target or an element-position target.

```javascript
'use strict';
const { createConnection, SparseArray } = require('@machbase/ts-client');

async function appendRows(connection, columns, rows) {
  const appender = await connection.appendOpen('ARRAY_APPEND_EXAMPLE', columns);
  try {
    await appender.append(rows);
  } finally {
    await appender.close();
  }
}

(async () => {
  const connection = createConnection({
    host: process.env.MACH_HOST, port: Number(process.env.MACH_PORT),
    user: process.env.MACH_USER, password: process.env.MACHBASE_PASSWORD,
  });
  await connection.connect();
  try {
    await appendRows(connection, [
      { name: 'ID', type: 'int64' },
      { name: 'A[0]', type: 'int32' },
      { name: 'A[3]', type: 'int32' },
    ], [[1n, 10, 40]]);

    const sparse = new SparseArray(4).set(1, 200).set(3, 400);
    const empty = new SparseArray(4);
    await appendRows(connection, [
      { name: 'ID', type: 'int64' },
      { name: 'A', type: 'int32-array' },
    ], [[2n, sparse], [3n, empty], [4n, null]]);

    const [rows] = await connection.query(
      'SELECT ID,A,ARRAY_LENGTH(A) LEN ' +
      'FROM ARRAY_APPEND_EXAMPLE ORDER BY ID',
    );
    console.log(rows);
  } finally {
    await connection.end();
  }
})().catch((error) => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
```

`SparseArray` is also treated as an ARRAY-compatible value when
`MACHBASE_NATIVE_APPEND=0` selects the prepared fallback path.

## .NET full/legacy provider {#net-fulllegacy-provider}

<a id="dotnet-full-open"></a>

### Append a sparse ARRAY with Standard AppendOpen {#append-a-sparse-array-with-standard-appendopen}

Open with `AppendOpen(table)` and pass `MachSparseArray` to `AppendData()`. Prepare the
standard example table first. Use this code as `Program.cs` in a C# project referencing
a full/legacy provider with ARRAY support.

```csharp
using System;
using System.Collections.Generic;
using Mach.Data.MachClient;

public class SparseAppendFull
{
    public static void Main()
    {
        using var conn = new MachConnection(
            "SERVER=" + Environment.GetEnvironmentVariable("MACH_HOST") +
            ";PORT_NO=" + Environment.GetEnvironmentVariable("MACH_PORT") +
            ";UID=" + Environment.GetEnvironmentVariable("MACH_USER") +
            ";PWD=" + Environment.GetEnvironmentVariable("MACHBASE_PASSWORD"));
        conn.Open();
        using var command = new MachCommand(conn);
        var writer = command.AppendOpen("ARRAY_APPEND_FULL_EXAMPLE");
        try
        {
            var first = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
                .Set(0, 10).Set(3, 40);
            var second = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
                .Set(1, 200).Set(3, 400);
            var empty = new MachSparseArray(MachDBType.INT32_ARRAY, 4);
            var rows = new List<List<object>> {
                new List<object> { 1L, first },
                new List<object> { 2L, second },
                new List<object> { 3L, empty },
                new List<object> { 4L, DBNull.Value },
            };
            foreach (var row in rows) command.AppendData(writer, row);
        }
        finally
        {
            if (command.IsAppendOpened) command.AppendClose(writer);
        }
        if (writer.FailureCount != 0)
            throw new InvalidOperationException("APPEND row failure");

        using var verify = new MachCommand(
            "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID",
            conn);
        using var reader = verify.ExecuteReader();
        int count = 0;
        while (reader.Read())
        {
            Console.WriteLine(reader.IsDBNull(1)
                ? $"{reader.GetInt64(0)} NULL"
                : $"{reader.GetInt64(0)} " +
                  string.Join(",", (object[])reader.GetValue(1)));
            count++;
        }
        if (count != 4) throw new InvalidOperationException("Expected 4 rows");
    }
}
```

Save the following project file as `SparseAppendFull.csproj` beside `Program.cs`.
The example uses a .NET 8 provider.

```xml
<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <OutputType>Exe</OutputType>
    <TargetFramework>net8.0</TargetFramework>
    <EnableDefaultCompileItems>false</EnableDefaultCompileItems>
  </PropertyGroup>
  <ItemGroup>
    <Compile Include="Program.cs" />
    <Reference Include="MachbaseProvider">
      <HintPath>$(MachbaseProviderDll)</HintPath>
    </Reference>
  </ItemGroup>
</Project>
```

Replace the path below with the actual path to the .NET 8 provider DLL with ARRAY support.

```bash
dotnet build SparseAppendFull.csproj -p:MachbaseProviderDll=/absolute/path/to/provider.dll
dotnet bin/Debug/net8.0/SparseAppendFull.dll
```

Check that Close reports 0 failures and the query returns four rows, then compare with
the [common expected results](#verify-the-results).

<a id="dotnet-selected-open"></a>

### Append with selected-column Open {#append-with-selected-column-open-6}

The full API and legacy-compatible MachConnector40 provide overloads accepting selected
targets. The existing `AppendOpen(string)` and error-check overloads are unchanged.

```csharp
MachAppendWriter AppendOpen(string tableName,
                            IList<string> inputColumns);
MachAppendWriter AppendOpen(string tableName,
                            IList<string> inputColumns,
                            int errorCheckCount,
                            MachAppendOption option);
```

```csharp
using System;
using System.Collections.Generic;
using Mach.Data.MachClient;

static void Append(MachConnection connection,
                   IList<string> columns,
                   IList<List<object>> rows)
{
    using var command = new MachCommand(connection);
    var writer = command.AppendOpen("ARRAY_APPEND_EXAMPLE", columns);
    try
    {
        foreach (var row in rows)
            command.AppendData(writer, row);
    }
    finally
    {
        if (command.IsAppendOpened)
            command.AppendClose(writer);
    }
    if (writer.FailureCount != 0)
        throw new InvalidOperationException("APPEND row failure");
}

using var connection = new MachConnection(
    "SERVER=" + Environment.GetEnvironmentVariable("MACH_HOST") +
            ";PORT_NO=" + Environment.GetEnvironmentVariable("MACH_PORT") +
            ";UID=" + Environment.GetEnvironmentVariable("MACH_USER") +
            ";PWD=" + Environment.GetEnvironmentVariable("MACHBASE_PASSWORD"));
connection.Open();

Append(connection,
    new List<string> { "ID", "A[0]", "A[3]" },
    new List<List<object>> {
        new List<object> { 1L, 10, 40 }
    });

var sparse = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
    .Set(1, 200).Set(3, 400);
var empty = new MachSparseArray(MachDBType.INT32_ARRAY, 4);
Append(connection,
    new List<string> { "ID", "A" },
    new List<List<object>> {
        new List<object> { 2L, sparse },
        new List<object> { 3L, empty },
        new List<object> { 4L, DBNull.Value },
    });

using var verify = new MachCommand(
    "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_EXAMPLE ORDER BY ID",
    connection);
using var reader = verify.ExecuteReader();
while (reader.Read())
    Console.WriteLine(reader.IsDBNull(1)
        ? $"{reader.GetInt64(0)} NULL"
        : $"{reader.GetInt64(0)} " +
          string.Join(",", (object[])reader.GetValue(1)));
```

`MachSparseArray.Clear()` resets the object to a reusable state with all NULL elements.
Whole NULL is `DBNull.Value`. If metadata processing fails after Append Open succeeds,
the provider cleans up the open handle and the connection remains reusable.

## Go neo-client {#go-neo-client}

<a id="go-full-open"></a>

### Append with Connect without column arguments {#append-with-connect-without-column-arguments}

Omit column arguments from `Appender.Connect(ctx, dsn, table)` and send rows with
`Append(id, sparse)`. This LOG example does not pass `_arrival_time` explicitly. A nil
`*api.Array` means whole NULL and is distinct from an empty sparse object.

The code requires `neo-client/v2` source with ARRAY support using 0-based element
positions. Save it as `sparse_append_full.go` in a Go module linked to that source through
`go.work` or `replace`. The source must meet the same version requirements as the selected example below.

```go
package main

import (
    "context"
    "database/sql"
    "errors"
    "fmt"
    "net"
    "net/url"
    "os"

    client "github.com/machbase/neo-client/v2"
    "github.com/machbase/neo-client/v2/api"
)

func appendFull(ctx context.Context, dsn string) error {
    first, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { return err }
    if err = first.Set(0, int32(10)); err != nil { return err }
    if err = first.Set(3, int32(40)); err != nil { return err }
    second, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { return err }
    if err = second.Set(1, int32(200)); err != nil { return err }
    if err = second.Set(3, int32(400)); err != nil { return err }
    empty, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { return err }
    var wholeNull *api.Array

    appender := &client.Appender{}
    if err = appender.Connect(ctx, dsn, "ARRAY_APPEND_FULL_EXAMPLE"); err != nil {
        return err
    }
    for _, row := range [][]any{
        {int64(1), first}, {int64(2), second},
        {int64(3), empty}, {int64(4), wholeNull},
    } {
        if err = appender.Append(row...); err != nil {
            _, _, closeErr := appender.Close()
            return errors.Join(err, closeErr)
        }
    }
    success, failure, err := appender.Close()
    if err != nil { return err }
    if success != 4 || failure != 0 {
        return fmt.Errorf("success=%d failure=%d", success, failure)
    }
    return nil
}

func main() {
    ctx := context.Background()
    endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    dsn := endpoint.String()
    if err := appendFull(ctx, dsn); err != nil { panic(err) }
    db, err := sql.Open(client.DefaultDriverName, dsn)
    if err != nil { panic(err) }
    defer db.Close()
    rows, err := db.QueryContext(ctx,
        "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_FULL_EXAMPLE ORDER BY ID")
    if err != nil { panic(err) }
    defer rows.Close()
    count := 0
    for rows.Next() {
        var id int64
        var value sql.NullString
        var length sql.NullInt64
        if err = rows.Scan(&id, &value, &length); err != nil { panic(err) }
        if value.Valid { fmt.Println(id, value.String, length.Int64) } else {
            fmt.Println(id, "NULL")
        }
        count++
    }
    if err = rows.Err(); err != nil { panic(err) }
    if count != 4 { panic("Expected 4 rows") }
}
```

```bash
go run sparse_append_full.go
```

Check that Close reports 4 successes and 0 failures, and verify the query results.

<a id="go-selected-open"></a>

### Append with selected-column Connect {#append-with-selected-column-connect}

`neo-client/v2` connects directly to Machbase DBMS. Check that your module supports zero-based numeric arrays and selected-column Append. Once the module is ready, save the code below as `sparse_append.go`.

```go
package main

import (
    "context"
    "database/sql"
    "errors"
    "fmt"
    "net"
    "net/url"
    "os"

    client "github.com/machbase/neo-client/v2"
    "github.com/machbase/neo-client/v2/api"
)

func appendRows(ctx context.Context, dsn, table string,
    columns []string, rows [][]any) error {
    appender := &client.Appender{}
    if err := appender.Connect(ctx, dsn, table, columns...); err != nil {
        return err
    }
    for _, row := range rows {
        if err := appender.Append(row...); err != nil {
            _, _, closeErr := appender.Close()
            return errors.Join(err, closeErr)
        }
    }
    success, failure, err := appender.Close()
    if err != nil { return err }
    if failure != 0 {
        return fmt.Errorf("append success=%d failure=%d", success, failure)
    }
    return nil
}

func main() {
    ctx := context.Background()
    endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    dsn := endpoint.String()
    db, err := sql.Open(client.DefaultDriverName, dsn)
    if err != nil { panic(err) }
    defer db.Close()
    if err := db.PingContext(ctx); err != nil { panic(err) }

    if err := appendRows(ctx, dsn, "ARRAY_APPEND_EXAMPLE",
        []string{"ID", "A[0]", "A[3]"},
        [][]any{{int64(1), int32(10), int32(40)}}); err != nil {
        panic(err)
    }

    sparse, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { panic(err) }
    if err := sparse.Set(1, int32(200)); err != nil { panic(err) }
    if err := sparse.Set(3, int32(400)); err != nil { panic(err) }
    empty, err := api.NewSparseArray(api.SqlTypeInt32, 4)
    if err != nil { panic(err) }
    var wholeNull *api.Array
    if err := appendRows(ctx, dsn, "ARRAY_APPEND_EXAMPLE",
        []string{"ID", "A"}, [][]any{
            {int64(2), sparse}, {int64(3), empty}, {int64(4), wholeNull},
        }); err != nil {
        panic(err)
    }

    rows, err := db.QueryContext(ctx,
        "SELECT ID,A,ARRAY_LENGTH(A) FROM ARRAY_APPEND_EXAMPLE ORDER BY ID")
    if err != nil { panic(err) }
    defer rows.Close()
    for rows.Next() {
        var id int64
        var value sql.NullString
        var length sql.NullInt64
        if err := rows.Scan(&id, &value, &length); err != nil { panic(err) }
        if !value.Valid { fmt.Println(id, "NULL"); continue }
        fmt.Println(id, value.String, length.Int64)
    }
    if err := rows.Err(); err != nil { panic(err) }
}
```

The variadic arguments of `Appender.Connect(ctx, dsn, table, columns...)` specify the selected targets. To try selected input alone, run the following command separately from the standard example.

```bash
go run sparse_append.go
```

Apply `WithInputColumns(columns...)` before `Connect()`. Do not call `Append`, `Flush`, and `Close` concurrently on the same `Appender`.

## Verify the results {#verify-the-results}

After the standard example, use the following query to read individual elements. When all elements from `A[0]` through `A[3]` are NULL, also check `ARRAY_LENGTH(A)`. ID 3 has an array of length 4, while ID 4 has a NULL array.

```sql
SELECT ID, A, ARRAY_LENGTH(A), A[0], A[1], A[2], A[3]
  FROM ARRAY_APPEND_FULL_EXAMPLE
 ORDER BY ID;
```

After a selected example, use this query. Both tables have the same expected results.

```sql
SELECT ID, A, ARRAY_LENGTH(A), A[0], A[1], A[2], A[3]
  FROM ARRAY_APPEND_EXAMPLE
 ORDER BY ID;
```

| ID | A | `ARRAY_LENGTH(A)` |
|---:|---|---:|
| 1 | `[10,null,null,40]` | 4 |
| 2 | `[null,200,null,400]` | 4 |
| 3 | `[null,null,null,null]` | 4 |
| 4 | `NULL` | `NULL` |

Running SDK examples consecutively against one table creates duplicate IDs. For validation,
empty the table between examples or use different ID ranges.

<a id="sparse-append-cleanup"></a>

## Clean up the examples {#clean-up-the-examples}

After checking results, drop only the tables created for this exercise. Use both statements
if you ran both examples. Otherwise, drop only the relevant table.

```sql
DROP TABLE ARRAY_APPEND_FULL_EXAMPLE;
DROP TABLE ARRAY_APPEND_EXAMPLE;
```

Each statement deletes the table and its data. Do not run it against an existing business
table with the same name. To rerun, start with the setup SQL.

## Versions and limitations {#versions-and-limitations}

- `ARRAY` and selected-column Append were introduced in Machbase DBMS 8.7.0.
- Public ARRAY element positions are 0-based. Subtract 1 from sparse ARRAY and selected-target
  positions used by earlier development versions with 1-based positions. Do not change
  separately defined 1-based standard APIs such as JDBC parameter positions.
- For variable-length and large arrays in 9.0, use a server and SDK that support Native 4.0.5 or later.
- Existing full-row Append Open function and method signatures and semantics are unchanged.
- C API column-name lists are NULL-terminated arrays without a separate count.
- Invalid element counts, duplicate or out-of-range positions, duplicate targets, whole/element
  target conflicts, and mismatched value counts are errors.
- Check the ARRAY APIs available in the installed Go module.
- SDKs must not include failed rows in success counts.

## Append to selected positions in large arrays in 9.0 {#append-to-selected-positions-in-large-arrays-in-9-0}

{{< dbms_since "v9.0.0" >}}

On Native 4.0.5 or later, targets up to `PAYLOAD[65535]`, within the
declared bound, can be specified. Positions 0 through 1,023 are transmitted in the existing format,
and the 32-bit position format is used from position 1,024 on. The same 0-based position rules apply
to the small ARRAY examples above.
