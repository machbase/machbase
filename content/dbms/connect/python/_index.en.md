---
type: dbms
title: Python DB-API and the machbase compatibility API
weight: 60
toc: true
description: Check the edition from Python, read and write measurements repeatedly, and finish transactions and Append sessions safely.
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/python/
  - /dbms/reference/sdk-api/python/
  - /dbms-9.0/development-tools-integration/python/
  - /dbms-9.0/reference/sdk-api/python/
---

{{< dbms_since >}}

The **Python DB-API** defines common conventions for connecting to databases and executing SQL.
A connection maintains a server session. A cursor executes statements and reads their results.
Programs that use the existing `machbase` class can use the corresponding compatibility methods.

Start an analytics app with `connect()` and a cursor. If you are new to Python, follow the [tutorial on aggregating readings by tag](/dbms/getting-started/first-python/). If you set `MB_HOST`, `MB_PORT`, and `MB_USER` in the sensor tutorial, copy those settings to the [shared environment variables](/dbms/connect/#common-connection-information) used below. This example also reads the password from an environment variable.

| Task | Feature to use |
|---|---|
| Check the installed package | [Installation and version check](#installation) |
| Repeat a calculation with different inputs | [Reuse a prepared statement](#bind90) |
| Apply two changes together | [Explicit transactions](#transaction) |
| Send several rows from a collector | [Types and missing values in Append](#append) |
| Query timeout | [Cancel and check the original call's outcome](#cancel-a-long-query) |

## Test the connection without changing data {#first-query}

Set the [shared connection variables](/dbms/connect/#common-connection-information) `MACH_HOST`, `MACH_PORT`, `MACH_USER`, and `MACHBASE_PASSWORD` in the shell where you run the program. [Install the Python package](#installation) that provides DB-API and save the following code. Set `dictionary=False` to read the first column as `row[0]`.

**check_server.py**

```python
from contextlib import closing
import os
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn:
    with closing(conn.cursor(dictionary=False)) as cur:
        cur.execute("SELECT EDITION FROM V$VERSION")
        row = cur.fetchone()
        if row is None:
            raise RuntimeError("V$VERSION returned no rows.")
        print(row[0])
```

```bash
python3 check_server.py
```

A Standard server displays `STANDARD` in one row. If you see `ModuleNotFoundError`, check that the Python environment running the script is the one where you installed the package. Distinguish a `None` result from `fetchone()` from a failed connection.

## Overview {#overview}

Install the package with `python3 -m pip install machbaseapi`. In code, use the case-sensitive import `from machbaseAPI import connect`. The package is written in pure Python and requires no separate native library (`.so`, `.dll`, or `.dylib`). Existing applications can keep using the connection, query, and input APIs of the `machbase` class.

- In 2.5, use `begin()`, `commit()`, and `rollback()` to control explicit transactions.
- Since 2.4, `cursor(prepared=True)` reuses server statements across calls.
- `append*` can accept an `on_ack` callback to observe ACKs.
- `append()`, `appendByTime()`, `appendData()`, and `appendDataByTime()` work without a type list. Types are inferred from server metadata.
- Since 2.3, omitted trailing append columns are stored as `NULL` through append null bits.
- TAG input must include values through the `value` column. Omitted subsequent data and metadata columns can be stored as `NULL`.
- Connection pool options (`pool_name`, `pool_size`, `pool_reset_session`) are unsupported.

## Multiple databases {#multiple-databases}

Select the initial database with `connect(database=...)`. The connection has no dedicated property to read or set the database, so check it with `SELECT CURRENT_DATABASE()` and change it with `USE`. Run this example only if `FACTORY_A` and `FACTORY_B` exist and your account, such as `APP_A`, can access both.

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
    database="FACTORY_A",
)) as conn, closing(conn.cursor(dictionary=False)) as cur:
    cur.execute("SELECT CURRENT_DATABASE()")
    print(cur.fetchone()[0])
    cur.execute("USE FACTORY_B")
    cur.execute("SELECT CURRENT_DATABASE()")
    print(cur.fetchone()[0])
```

The output is `FACTORY_A` followed by `FACTORY_B`. Before switching databases, read any pending results and close statements prepared in the previous database.

The compatibility API `machbase.open()` has no database argument. Use `connect()` in applications that work with multiple databases. For connection pooling and statement binding rules, see [Manage multiple databases](/dbms/operations/admin/multi-database/#94-python).

## Installation {#installation}

### Requirements {#requirements}

- Python 3.6 or later with `pip`
- A reachable Machbase server and credentials (default `SYS/MANAGER`, port `5656`)

### Install from PyPI {#install-from-pypi}

```bash
python3 -m pip install machbaseapi
```

If `pip3` uses the same Python interpreter, you can also run `pip3 install machbaseapi`.

### Offline installation from the distribution package {#offline-installation-from-the-distribution-package}

For offline installation, use the wheel included in the Machbase distribution. If you copied the wheel to the application host, set `pkg` below to the destination directory.

```bash
pkg="$MACHBASE_HOME/3rd-party/python3-module"
ls "$pkg"
python3 -m pip install --no-index "$pkg/machbaseapi-2.5-py3-none-any.whl"
```

For the earlier 2.4 package, use the filename `machbaseapi-2.4-py3-none-any.whl`. The same directory contains `machbaseapi-2.4.tar.gz`, the source distribution. Installing from source can require build tools.

### Verify the module {#verify-the-module}

```bash
python3 -m pip show machbaseapi
python3 - <<'PY'
import machbaseAPI
from machbaseAPI import machbase, connect
print(machbaseAPI.__file__)
print(bool(machbase), callable(connect))
PY
```

Check the version and the actual module path. The last line should read `True True` when both APIs are available. Return to the [first connection test](#first-query) and connect with the same Python interpreter.

## Quick start {#quick-start}

After the first query, use your practice account to create a LOG table and insert a row. If `py_sample` already exists, the example stops at `CREATE`. It drops the table after the query only when it created the table itself.

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn, closing(conn.cursor(dictionary=False)) as cur:
    cur.execute(
        "CREATE LOG TABLE py_sample "
        "(ts DATETIME, device VARCHAR(40), value DOUBLE)"
    )
    try:
        cur.execute(
            "INSERT INTO py_sample VALUES ("
            "TO_DATE('2026-01-01','YYYY-MM-DD'), 'sensor-1', 20.5)"
        )
        cur.execute("SELECT device, value FROM py_sample")
        print(cur.fetchall())
    finally:
        cur.execute("DROP TABLE py_sample")
```

The result is `[('sensor-1', 20.5)]`. Each row is a tuple because `dictionary=False`. For multiple rows, read batches with `fetchmany(size)` or check the row count before calling `fetchall()`.

## Explicit transactions {#transaction}

To commit two changes together in 2.5, call `begin()` and execute both on the same connection. `connect(autocommit=False)` is unsupported. Leave the connection option at its default.

```python
def apply_changes(conn, sql_and_params):
    conn.begin()
    try:
        with closing(conn.cursor()) as cur:
            for sql, params in sql_and_params:
                cur.execute(sql, params)
    except Exception:
        conn.rollback()
        raise
    else:
        conn.commit()
```

The previous example imports `closing` with `from contextlib import closing`. In `sql_and_params`, list SQL statements that change TRANSACTION tables and their bound values as ordered pairs. Discard the connection if both execution and `rollback()` fail. If the connection is lost during commit, check the stored rows before rerunning the operation because the outcome is uncertain.

Version 2.4 does not implement `commit()` or `rollback()`. If the server supports explicit transactions, issue `BEGIN`, `COMMIT`, and `ROLLBACK` directly from a cursor on the same connection. For rules on DDL and LOG or TAG writes, see [Transaction behavior](/dbms/tables/transaction/transaction/).

## Handle results {#handle-results}

DB-API cursors provide `execute()`, `fetchone()`, and `fetchall()`. Close the cursor and
connection when finished, and remove sample objects from production databases.

### ROWID from an INSERT {#rowid-from-an-insert}

After a single `INSERT ... VALUES` through a DB-API cursor in Standard Edition, read
the inserted row's ROWID from `cursor.lastrowid`.

```python
cursor.execute(
    "INSERT INTO orders(item) VALUES(%s)",
    ("pump",),
)
row_id = cursor.lastrowid
```

The value is an arbitrary-precision Python `int`, preserving unsigned 64-bit ROWIDs as
positive integers. Executions without a ROWID return `None`. `executemany()`, Append,
`INSERT ... SELECT`, and UPSERT do not return ROWIDs. Do not reuse a previous value after
an execution failure. See [ROWID and INSERT Result IDs](/dbms/sql/rowid/) for
detailed conditions.

### Nullable metadata in DB-API results {#nullable-metadata-in-db-api-results}

For DB-API cursors, `null_ok` at `cursor.description[i][6]` reports SELECT result column nullability.

```python
cursor.execute(sql)

for column in cursor.description:
    name = column[0]
    null_ok = column[6]
    print(name, null_ok)
```

| `null_ok` | Meaning |
|-----------|------|
| `False` | Cannot be NULL |
| `True` | Can be NULL |
| `None` | Unknown |

`None` does not mean `NOT NULL`. Handle it as potentially nullable. See
[Nullable Metadata Support](/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)
for SQL result rules.

In Machbase SQL, `''` is SQL `NULL`, so `null_ok` is `True`. For legacy compatibility,
the Python connector may return string SQL `NULL` as the Python empty string `""`.
`null_ok` describes column nullability, not whether an individual row is NULL. To distinguish
individual rows, also query an SQL `IS NULL` predicate or a CASE expression based on it.

### PRIMARY KEY metadata in SELECT results {#primary-key-metadata-in-select-results}

With a Machbase 8.7.0 server and matching SDK, `is_primary_key` in
`cursor.column_metadata` reports whether a direct SELECT result column is a PRIMARY KEY.

```python
cursor.execute("SELECT ID, VALUE, ID + 1 AS ID_EXPR FROM T_PK")
for column in cursor.column_metadata:
    print(column.name, column.is_primary_key)
```

The standard seventh DB-API field in `cursor.description` (`null_ok`) still reports only
nullability. Expressions, aggregates, and columns on the NULL-supplying side of outer
joins are not primary keys, so `is_primary_key` is `False`. Older servers or SDKs may
not provide the primary key flag.

### Named bind parameter {#named-bind-parameter}

Assume `SENSOR_DATA` has columns `ID`, `NAME`, `VALUE`, and `PARENT_ID`, with `PARENT_ID` optional. Use a practice table to avoid duplicating existing keys.

The Python DB-API module sets `paramstyle` to `"named"`. Passing a mapping to `cursor.execute()` or `cursor.executemany()` executes SQL containing `:name` through server-side preparation and binding.

```python
import os
from decimal import Decimal
from machbaseAPI import connect

conn = connect(host=os.getenv("MACH_HOST", "127.0.0.1"),
               port=int(os.getenv("MACH_PORT", "5656")),
               user=os.environ["MACH_USER"], password=os.environ["MACHBASE_PASSWORD"])
cur = conn.cursor(dictionary=False)

cur.execute(
    """INSERT INTO SENSOR_DATA (ID, NAME, VALUE)
       VALUES (:id, :name, :value)""",
    {
        "id": 600,
        "name": "python-client",
        "value": Decimal("52.125000"),
    },
)

cur.execute(
    """SELECT ID, NAME FROM SENSOR_DATA
       WHERE ID = :id OR PARENT_ID = :id""",
    {"id": 600},
)
print(cur.fetchall())
```

Pass each row as a mapping to `executemany()`.

```python
cur.executemany(
    "INSERT INTO SENSOR_DATA (ID, NAME, VALUE) "
    "VALUES (:id, :name, :value)",
    [
        {"id": 601, "name": "batch-a", "value": Decimal("1.5")},
        {"id": 602, "name": "batch-b", "value": None},
    ],
)
```

Use the same cursor for both snippets. After the last call, run `cur.close()` followed by `conn.close()`.

Server Prepared Statement lifetime depends on the cursor type and call.

| Cursor | Call | Server statement reuse |
|--------|------|----------------------------|
| Regular cursor | `execute(sql, params)` | This call only |
| Regular cursor | `executemany(sql, rows)` | Within this call |
| Prepared cursor | `execute()` / `executemany()` | Subsequent calls using identical original SQL |

A regular cursor uses server prepare/bind for `:name` with a mapping, but closes the
statement when the call ends. Use `cursor(prepared=True)` to reuse a statement across calls.

Mapping keys omit the leading colon and are case-sensitive. A repeated name applies one
value to every matching position. Missing names, extra keys, and mixed named/positional
binding raise `ProgrammingError`. Named APIs on older servers raise `NotSupportedError`
with SQLSTATE `0A000`.

For compatibility, `%s` and `%(name)s` remain supported. On regular cursors, these use
the legacy client-side SQL literal rendering path. Prepared cursors convert `%s` to `?`
and `%(name)s` to `:name`, then use server prepare/bind.

See [Named Bind Parameter Syntax](/dbms/sql/syntax/named-bind-parameter-syntax/)
for shared name syntax.

## Prepared cursor (2.4) {#prepared-cursor-24}

`connection.cursor(prepared=True)` retains one server Prepared Statement and reuses it
when executing the same SQL repeatedly. Use it for repeated INSERTs, parameterized
queries, and batches of the same SQL.

```python
import os
from machbaseAPI import connect

conn = connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)
cur = conn.cursor(dictionary=False, raw=False, prepared=True)

sql = "INSERT INTO SENSOR_DATA (ID, NAME, VALUE) VALUES (%s, %s, %s)"
cur.execute(sql, (700, "sensor-a", 21.5))
cur.execute(sql, (701, "sensor-b", 22.1))
cur.executemany(
    sql,
    [
        (702, "sensor-c", 23.0),
        (703, "sensor-d", None),
    ],
)

cur.close()
conn.close()
```

The following `cursor()` arguments control the cursor type and the result format.

- `dictionary=True` returns dictionaries keyed by column name.
- `dictionary=False` returns tuples.
- `raw=True` preserves the existing raw result format.
- `prepared=True` returns a `MachbasePreparedCursor`, the public prepared cursor type.
- The default, `prepared=False`, returns a regular cursor.

### Parameter marker {#parameter-marker}

Prepared cursors support both Python DB-API and native Machbase formats.

| Public placeholder | Server placeholder | Parameter form |
|---------------|-------------|----------------|
| `%s` | `?` | Sequence, such as tuple or list |
| `?` | `?` | Sequence, such as tuple or list |
| `%(name)s` | `:name` | Mapping, such as dictionary |
| `:name` | `:name` | Mapping, such as dictionary |

Placeholder-like text in string literals, quoted identifiers, `--` comments, and
`/* ... */` comments is not converted. Do not mix positional and named placeholders in
one SQL statement. Names start with a letter, `_`, or `$`. Subsequent characters may
include digits. Named placeholders require a Machbase 8.7.0 server and matching SDK.

```python
sql = (
    "SELECT ID, NAME FROM SENSOR_DATA "
    "WHERE ID = %(target)s OR PARENT_ID = %(target)s"
)
cur.execute(sql, {"target": 700})
rows = cur.fetchall()
```

### Statement reuse {#statement-reuse}

A prepared cursor reuses its cached server statement only when the original SQL string
exactly matches the previous call. Any difference, including whitespace or comments,
releases the old statement and prepares a new one.

```python
insert_cur = conn.cursor(prepared=True)
select_cur = conn.cursor(prepared=True)
```

One cursor retains one server statement. To keep multiple SQL statements reusable,
create a prepared cursor per SQL statement as above. The statement remains after
`executemany()` and is reused by subsequent `execute()` or `executemany()` with the same
SQL. An empty parameter list returns `0` without preparing or executing a statement.

### Handle errors and close the connection {#handle-errors-and-close-the-connection}

The following inputs raise `ProgrammingError`.

- Placeholders with no parameters supplied
- A mapping for positional placeholders or a sequence for named placeholders
- Mixed positional and named placeholders
- Missing or extra named parameter keys
- Nonempty parameters for SQL without placeholders

For SQL without placeholders, pass `None`, an empty sequence, or an empty mapping to
indicate no parameters. An empty mapping is normalized to `None` internally, preserving
the same meaning across protocol versions.

Parameter errors preserve the cached statement, so the same SQL can run again with
valid parameters. On older servers, named parameters raise `NotSupportedError` with
SQLSTATE `0A000` before server PREPARE. This error does not release or replace the
cached statement. Use positional placeholders on older servers.

`cursor.close()` releases the cached server statement. Closing a cursor twice is safe.
If the connection is already closed, only local state is cleaned up, without a network
request. Calling `execute()`, `executemany()`, or fetch APIs on a closed prepared cursor
raises `InterfaceError`.

Prepared cursors do not change allowed SQL operations or Python API auto-commit behavior.
See [Support Scope and Constraints](/dbms/reference/support-scope-constraints/) for
DML support by table type.

## Supported API matrix {#supported-api-matrix}

| Class | API | Description | Return value |
| -- | -- | -- | -- |
| `machbase` | `open(host, user, password, port)` | Connects to the Machbase server using the specified credentials and port. | `1` on success, `0` on failure |
| `machbase` | `openEx(host, user, password, port, conn_str)` | Connects with additional connection-string properties. | `1` or `0` |
| `machbase` | `close()` | Closes the current session. | `1` or `0` |
| `machbase` | `isOpened()` | Checks whether the handle is open. | `1` or `0` |
| `machbase` | `isConnected()` | Checks the server connection state. | `1` or `0` |
| `machbase` | `execute(sql)` | Executes SQL directly. It routes `SELECT`, `WITH`, `DESC`, `DESCRIBE`, and `SHOW` to `select()`. Other SQL uses `exec_direct()`. | `1` or `0` |
| `machbase` | `schema(sql)` | Executes schema commands. | `1` or `0` |
| `machbase` | `tables()` | Retrieves metadata for all tables. | `1` or `0` |
| `machbase` | `columns(table_name)` | Retrieves column metadata for a table. | `1` or `0` |
| `machbase` | `column(table_name)` | Retrieves column layout through a low-level catalog call. | `1` or `0` |
| `machbase` | `statistics(table_name, user='SYS')` | Requests table statistics through CLI. | `1` or `0` |
| `machbase` | `select(sql)` | Executes a streaming `SELECT` or `DESC`. | `1` or `0` |
| `machbase` | `fetch()` | Fetches the next row after `select()`. | `(rc, json_str)` |
| `machbase` | `selectClose()` | Closes the open result cursor. | `1` or `0` |
| `machbase` | `result()` | Returns the latest JSON payload. | JSON string |
| `machbase` | `appendOpen(table_name, types=None)` | Starts Append with column type codes. When these are omitted, it uses server metadata. | `1` or `0` |
| `machbase` | `appendOpenColumns(table_name, columns, types=None)` | Starts Append for selected columns or ARRAY elements in Machbase DBMS 8.7.0. | `1` or `0` |
| `machbase` | `appendData(table_name, rows_or_types, values=None, format='YYYY-MM-DD HH24:MI:SS', on_ack=None)` | Adds rows to an active Append session. Pass rows as the second argument to omit types. Sends data packets immediately. | `1` or `0` |
| `machbase` | `appendDataByTime(table_name, rows_or_types, values=None, format='YYYY-MM-DD HH24:MI:SS', aTimes=None, on_ack=None)` | Adds rows with explicit timestamps. Pass rows as the second argument to omit types and supply timestamps through `aTimes`. Sends data packets immediately. | `1` or `0` |
| `machbase` | `appendFlush()` | Synchronizes pending server responses for already transmitted Append data. It does not flush a deferred transmission buffer. | `1` or `0` |
| `machbase` | `appendClose()` | Closes the Append session. | `1` or `0` |
| `machbase` | `append(table_name, rows_or_types, aValues=None, format='YYYY-MM-DD HH24:MI:SS')` | Opens, appends, and closes in one call. Pass rows as the second argument to omit types. | `1` or `0` |
| `machbase` | `appendByTime(table_name, rows_or_types, aValues=None, format='YYYY-MM-DD HH24:MI:SS', aTimes=None)` | Convenience function for timestamp-aware Append. Pass rows as the second argument to omit types and supply timestamps through `aTimes`. | `1` or `0` |

## DB-API style APIs (2.4) {#db-api-style-apis-2-4}

| API | Description | Return value |
| -- | -- | -- |
| `connect(**kwargs)` | Creates a DB-API connection. Pass `host`, `port`, `user`, `password`, and other properties as keyword arguments. | `MachbaseConnection` |
| `cursor(dictionary=True, raw=False, prepared=False)` | Creates a regular or prepared cursor | `MachbaseCursor` or `MachbasePreparedCursor` |
| `cursor.execute(sql, params=None)` | Executes SQL | `cursor` |
| `cursor.executemany(sql, seq_of_params)` | Executes the same SQL with multiple mappings or sequences | Execution count |
| `cursor.fetchone()` | Fetch one row | `tuple \| dict \| None` |
| `cursor.fetchmany(size)` | Fetches up to `size` rows | `list` |
| `cursor.fetchall()` | Fetches all rows | `list` |
| `cursor.description` | Result column metadata. The seventh field is `null_ok`. | `tuple \| None` |
| `cursor.lastrowid` | ROWID from a successful single INSERT. Returns `None` after a failure or for an input method that does not provide a ROWID. | `int \| None` |
| `cursor.close()` | Closes the cursor | `None` |
| `cursor.rowcount` | Affected-row count | `int` |
| `connection.append(table, rows, *, types=None, times=None, date_format=..., strict=False, columns=None)` | Appends rows. Use `columns` to select columns or ARRAY element positions. | Number of input rows |

## Omit types and trailing columns in Append since 2.3 {#append}

Run these input examples in a practice database where you have write access. Each example leaves its table in place for inspection. If a name already exists, choose another name. Afterward, drop only the tables you created. `CREATE LOG TABLE` creates a LOG table for Append regardless of the [default table type](/dbms/sql/syntax/ddl-syntax/).

Call `append()` and `appendByTime()` without a type list. Pass rows directly as the
second argument to use server metadata. Since 2.3, omitted trailing input columns are
stored as `NULL` through append null bits.

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_auto(ts datetime, tag varchar(16), reading double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        db.result()

        rows = [
            ['2024-01-01 10:00:00', 'node-1', 30.0],
            ['2024-01-01 10:01:00', 'node-1', 30.5],
        ]
        if db.append('PY_APPEND_AUTO', rows) == 0:
            raise SystemExit(db.result())
        print('append without types result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### DB-API Append with trailing NULLs {#db-api-append-with-trailing-nulls}

`connect().append()` uses the same trailing `NULL` padding rules. Positional input
cannot skip intermediate columns. Explicitly place `None` at a position to store an
intermediate value as `NULL`.

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn, closing(conn.cursor()) as cur:
    cur.execute('create log table py_append_null(ts datetime, name varchar(20), value double, note varchar(40))')

    conn.append('PY_APPEND_NULL', [
        ['2024-01-01 10:00:00', 'sensor-1', 12.3],
        ['2024-01-01 10:00:01', 'sensor-2', None, 'manual null'],
    ])

    cur.execute('select ts, name, value, note from py_append_null order by ts')
    print(cur.fetchall())
```

The first row omits `note`, so it is stored as `NULL`. The second row explicitly passes
`None` at the `value` position, so `value` is stored as `NULL`.

### TAG Append and NULL metadata {#tag-append-and-null-metadata}

TAG rows must supply values through the `name`, `time`, and `value` columns. Additional
data or metadata columns defined after `value` can be omitted and are stored as `NULL`.

```python
import os
from contextlib import closing
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)) as conn, closing(conn.cursor()) as cur:
    cur.execute('''
        create tag table py_tag_append_null (
            name varchar(40) primary key,
            time datetime basetime,
            value double summarized,
            status varchar(20)
        ) metadata (
            site varchar(20),
            line integer
        )
    ''')

    conn.append('PY_TAG_APPEND_NULL', [
        ['tag-1', '2024-01-01 10:00:00', 12.3],
    ])

    cur.execute('select name, time, value, status, site, line from py_tag_append_null')
    print(cur.fetchall())
```

In this example, `status`, `site`, and `line` are all stored as `NULL`. A TAG append
that omits `value` fails.

## Compatible `machbase` class API {#compatible-machbase-class-api}

The `machbase` class is retained for compatibility with existing applications. Prefer
the DB-API `connect()` approach above for new code. APIs such as `getSessionId()`,
`count()`, and `checkBit()` existed in the old native package but are not provided by
the current pure-Python implementation. Use the 2.4 DB-API examples where needed.

Adjust host, port, and credentials in each script to your environment. All examples
run independently with `python3 script.py`.

### Connection management {#connection-management}

#### machbase.open(), machbase.isOpened(), machbase.isConnected(), machbase.close() {#machbaseopen-machbaseisopened-machbaseisconnected-machbaseclose}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    print('isOpened before open:', db.isOpened())
    print('isConnected before open:', db.isConnected())

    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    print('isOpened after open:', db.isOpened())
    print('isConnected after open:', db.isConnected())

    if db.close() == 0:
        raise SystemExit(db.result())

    print('isOpened after close:', db.isOpened())
    print('isConnected after close:', db.isConnected())

if __name__ == '__main__':
    main()
```

#### machbase.openEx() {#machbaseopenex}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    conn_str = 'APP_NAME=python-demo'
    if db.openEx(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
                 os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656')), conn_str) == 0:
        raise SystemExit(db.result())
    print('connected with openEx:', db.isConnected())
    if db.close() == 0:
        raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### DML and result buffers {#dml-and-result-buffers}

#### machbase.execute(), machbase.result() {#machbaseexecute-machbaseresult}

```python
#!/usr/bin/env python3
import json
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_exec_demo(id integer, note varchar(32))'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        print('create table result:', db.result())

        for idx in range(2):
            sql = f"insert into py_exec_demo values ({idx}, 'row-{idx}')"
            if db.execute(sql) == 0:
                raise SystemExit(db.result())
            print('insert result:', db.result())

        if db.execute('select * from py_exec_demo order by id') == 0:
            raise SystemExit(db.result())
        payload = db.result()
        print('select payload:', payload)
        rows = json.loads(payload)
        print('decoded rows:', rows)
        print('row count:', len(rows))
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### Streaming SELECT helpers {#streaming-select-helpers}

#### machbase.select(), machbase.fetch(), machbase.selectClose() {#machbaseselect-machbasefetch-machbaseselectclose}

```python
#!/usr/bin/env python3
import json
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_select_demo(id integer, value double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        print('create table result:', db.result())

        for idx in range(5):
            sql = f"insert into py_select_demo values ({idx}, {idx * 1.5})"
            if db.execute(sql) == 0:
                raise SystemExit(db.result())
            print('insert result:', db.result())

        if db.select('select id, value from py_select_demo order by id') == 0:
            raise SystemExit(db.result())

        fetched = 0
        while True:
            rc, payload = db.fetch()
            if rc == 0:
                break
            print('fetched row:', json.loads(payload))
            fetched += 1
        print('fetched rows:', fetched)

        db.selectClose()
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### Schema helpers {#schema-helpers}

#### machbase.schema() {#machbaseschema}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_schema_demo(name varchar(20), created datetime)'
        if db.schema(ddl) == 0:
            raise SystemExit(db.result())
        print('schema create result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### Metadata and statistics {#metadata-and-statistics}

This example uses `PY_EXEC_DEMO` from the `execute()` example above.

#### machbase.tables(), machbase.columns(), machbase.column(), machbase.statistics() {#machbasetables-machbasecolumns-machbasecolumn-machbasestatistics}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        if db.tables() == 0:
            raise SystemExit(db.result())
        print('tables metadata:', db.result())

        if db.columns('PY_EXEC_DEMO') == 0:
            raise SystemExit(db.result())
        print('columns metadata:', db.result())

        if db.column('PY_EXEC_DEMO') == 0:
            raise SystemExit(db.result())
        print('column metadata:', db.result())

        if db.statistics('PY_EXEC_DEMO', os.environ['MACH_USER']) == 0:
            raise SystemExit(db.result())
        print('statistics output:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### Append protocol basics {#append-protocol-basics}

Combine `appendOpen()`, `appendData()`, `appendFlush()`, and `appendClose()` to stream
rows efficiently. Since 2.1, `appendOpen()` can omit types. `appendData()` and
`appendDataByTime()` send data packets immediately. `appendFlush()` is a synchronization
point that checks pending server responses for already transmitted append data.

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_demo(ts datetime, device varchar(32), value double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        print('create table result:', db.result())

        if db.appendOpen('PY_APPEND_DEMO') == 0:
            raise SystemExit(db.result())

        rows = [
            ['2024-01-01 09:00:00', 'sensor-a', 21.5],
            ['2024-01-01 09:05:00', 'sensor-b', 22.1],
        ]
        if db.appendData('PY_APPEND_DEMO', rows) == 0:
            raise SystemExit(db.result())
        print('appendData result:', db.result())

        if db.appendFlush() == 0:
            raise SystemExit(db.result())
        print('appendFlush result:', db.result())

        if db.appendClose() == 0:
            raise SystemExit(db.result())
        print('appendClose result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

### Append convenience functions {#append-convenience-functions}

#### machbase.append() {#machbaseappend}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_simple(ts datetime, tag varchar(16), reading double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        db.result()

        values = [
            ['2024-01-01 10:00:00', 'node-1', 30.0],
            ['2024-01-01 10:01:00', 'node-1', 30.5],
        ]
        if db.append('PY_APPEND_SIMPLE', values) == 0:
            raise SystemExit(db.result())
        print('append() result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

#### machbase.appendDataByTime(), machbase.appendByTime() {#machbaseappenddatabytime-machbaseappendbytime}

```python
#!/usr/bin/env python3
import os
from machbaseAPI.machbaseAPI import machbase

def main():
    db = machbase()
    if db.open(os.getenv('MACH_HOST', '127.0.0.1'), os.environ['MACH_USER'],
               os.environ['MACHBASE_PASSWORD'], int(os.getenv('MACH_PORT', '5656'))) == 0:
        raise SystemExit(db.result())

    try:
        ddl = 'create log table py_append_time(ts datetime, tag varchar(16), reading double)'
        if db.execute(ddl) == 0:
            raise SystemExit(db.result())
        db.result()

        rows = [
            ['2024-01-01 11:00:00', 'node-2', 40.1],
            ['2024-01-01 11:01:00', 'node-2', 40.7],
        ]
        epoch_times = [
            1704106800 * 1_000_000_000,
            1704106860 * 1_000_000_000,
        ]

        if db.appendOpen('PY_APPEND_TIME') == 0:
            raise SystemExit(db.result())
        if db.appendDataByTime('PY_APPEND_TIME', rows, aTimes=epoch_times) == 0:
            raise SystemExit(db.result())
        print('appendDataByTime result:', db.result())
        db.appendClose()

        if db.appendByTime('PY_APPEND_TIME', rows, aTimes=epoch_times) == 0:
            raise SystemExit(db.result())
        print('appendByTime result:', db.result())
    finally:
        if db.close() == 0:
            raise SystemExit(db.result())

if __name__ == '__main__':
    main()
```

`aTimes` is a sequence of epoch nanoseconds in the same order as the rows. Do not pass
Unix timestamps in seconds unchanged.

### Clean up the sample tables {#clean-up-the-sample-tables}

Here `db` is the practice connection opened with `open()` in the compatibility API examples. Check the table list and run only the statements for objects you created. Keep `PY_EXEC_DEMO` until you finish the metadata example.

```python
rc = db.execute('drop table py_exec_demo')
print('drop table rc:', rc)
print('drop table result:', db.result())
```

You can check `PY_SCHEMA_DEMO`, created with `schema()`, in the same way.

```python
rc = db.schema('drop table py_schema_demo')
print('schema drop rc:', rc)
print('schema drop result:', db.result())
```

For the remaining examples, substitute the table you actually created from `PY_SELECT_DEMO`, `PY_APPEND_DEMO`, `PY_APPEND_AUTO`, `PY_APPEND_SIMPLE`, `PY_APPEND_TIME`, `PY_APPEND_NULL`, or `PY_TAG_APPEND_NULL`. Call `db.close()` when cleanup is complete.

## ARRAY and selected-column Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 returns ARRAY values as Python `list`. Prepared input accepts
`list` or `tuple`. An element NULL is `None` within the collection. Whole-array NULL
is `None` for the column value itself.

You can also pass `SparseArray` to `connection.append(table, rows)` without a column list.

```python
from machbaseAPI import SparseArray

sparse = SparseArray(4).set(1, 200).set(3, 400)
connection.append("ARRAY_APPEND_FULL_EXAMPLE", [[2, sparse]])
```

This code assumes a table with `ID LONG, A INT32[4]` and an open connection. See the
[standard input example](/dbms/connect/data-input-load-export/array-append/#python-full-open) for
whole NULL, empty sparse arrays, and result checks. The legacy wrapper has an
[`appendOpen(table)` example](/dbms/connect/data-input-load-export/array-append/#python-legacy-full-open).

Specify selected targets with `connection.append(..., columns=...)`. Use `SparseArray`
for positions that vary by row. Element targets and positions in `SparseArray.set()`
are 0-based.

```python
import os
from machbaseAPI import SparseArray, connect

connection = connect(
    host=os.getenv("MACH_HOST", "127.0.0.1"),
    port=int(os.getenv("MACH_PORT", "5656")),
    user=os.environ["MACH_USER"],
    password=os.environ["MACHBASE_PASSWORD"],
)
try:
    connection.append(
        "ARRAY_APPEND_EXAMPLE",
        [[1, 10, 40]],
        columns=["ID", "A[0]", "A[3]"],
    )

    sparse = SparseArray(4).set(1, 200).set(3, 400)
    connection.append(
        "ARRAY_APPEND_EXAMPLE",
        [[2, sparse]],
        columns=["ID", "A"],
    )
finally:
    connection.close()
```

`SparseArray.clear()` resets all elements to NULL while preserving the element count.
See [Sparse ARRAY and Selected-Column Append API](/dbms/connect/data-input-load-export/array-append/)
for NULL distinctions, validation, and legacy API examples.

## VECTOR values and binding {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

Native binding of a VECTOR requires a DBMS 9.0 Standard server and an SDK that supports CMI 4.0.5.
SQL ARRAY and VECTOR are separate types. The same numeric array does not imply the same transport
format. Do not assume an older server supports native VECTOR.

| Item | Contract |
|---|---|
| Input | A list, tuple, SparseArray, or numeric JSON text for a VECTOR target |
| Query result | Each vector is a separate Python list. SQL NULL becomes None. |
| Short input for a fixed dimension | The missing elements are filled with 0 |
| A None input element | Corrected to 0. Distinguished from a whole-column None, which is SQL NULL |
| Value validation | Supply finite FLOAT32 values matching the target dimension |

Binding on a `cursor(prepared=True)` and APPEND also use the VECTOR metadata of the target column.
Do not change the protocol's internal constants yourself.

On a client without native VECTOR support, you can use the explicit path of converting numeric
JSON with `TO_VECTOR(?,n)` and reading it back with `VECTOR_TO_JSON(V)`. That approach also
requires a server that supports VECTOR.

See also [the runnable examples per language](/dbms/ai-search/application-integration/)
and [the VECTOR type](/dbms/sql/types/vector/).

## Stream DFQ results {#stream-dfq-results}

{{< dbms_since "v9.0.0" >}}

With `cursor(stream=True)` or `cursor(stream=True,prepared=True)` you can consume the result of a
large file query sequentially. Process it with fetchmany and close the cursor and the connection in a
finally block.
Distinguish the rowcount=-1 before EOF from the number of rows consumed after EOF. fetchall receives
all the remaining results. See [the runnable examples](/dbms/files/read/clients/).

## Reading numeric ARRAYs of differing lengths {#reading-numeric-arrays-of-differing-lengths}

{{< dbms_since "v9.0.0" >}}

An ordinary fetch returns an ARRAY as a Python list. The `ArrayValue` of `fetchone_typed()` provides
`actual_length`, `declared_max_elements`, `element_type`, `dtype`, `shape`, and `max_value_bytes`.
`values` is a tuple usable even after the cursor is closed.
A True in `null_mask` marks a NULL element. With NumPy installed, `to_numpy()` makes a copy as a
masked array, and DECIMAL keeps its Decimal objects.

A `None` bind is a wholly NULL array, and an empty list bind is an empty array. Under `stream=True`,
`arraysize` is the upper bound on FETCH rows. It is at most 1,000 rows, and the request is reduced to
roughly 8 MiB or less according to the sum of the declared payload bounds of the projected ARRAYs.
When a single row's bound exceeds that, rows are received one at a time.
`fetchmany(size)` goes on performing the FETCHes it needs.

Download [python-array.py](/assets/dbms-9.0/array-read/python-array.py) and run the following command
in its directory. This script reads variables beginning with `M89_`. The command passes the four
connection settings you already defined for this process only.

First check that `M89_ARRAY_PY` does not exist in your practice database. The script creates
that LOG table and drops it after the test.

```bash
M89_HOST="$MACH_HOST" M89_PORT="$MACH_PORT" \
M89_USER="$MACH_USER" M89_PASSWORD="$MACHBASE_PASSWORD" \
python3 python-array.py
```

After checking SQL NULL and arrays with 0, 1, 1,024, 1,025, and 65,536 elements, expect
`PASS: NULL and all five ARRAY lengths`.

## Reuse a prepared statement {#bind90}

{{< dbms_since "v9.0.0" >}}

Use an open Machbase connection `conn`. Results are `30`, `3.5`, `2024-03-01` and `None` in order.

```python
from contextlib import closing
from datetime import date
import machbaseAPI as db

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    sql = "SELECT ? + ? AS result_value"
    for pair in [(10, 20), (1.5, 2), (date(2024, 2, 29), 1)]:
        cur.execute(sql, pair)
        print(cur.fetchone()[0])
    cur.execute("SELECT ?", (db.TypedNull("DATE"),))
    print(cur.fetchone()[0])
```

## Types, cancellation and diagnostics {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

The mappings follow BOOLEAN, DATE, TIME and TIMESTAMP WITHOUT TIME ZONE in order.

| Task | APIs and values |
|---|---|
| Types | `bool, datetime.date, NanoTime, machbaseAPI.LocalTimestamp` |
| Read nanoseconds | `t.isoformat_ns()` |
| Parameters and NULL | `cur.describe_parameters(sql), db.TypedNull("DATE")` |
| Cancellation | `cursor.cancel(), conn.cancel()` |
| Diagnostics | `e.sqlstate, e.errno, e.position, e.column_number, e.parameter_number` |

[Cancellation and connection reuse](/dbms/connect/concepts-common/#cancel90) · [Error
positions](/dbms/reference/error-codes/#sqlstate)

A time-series SQL query can report a tie error during execution or while fetching rows. Check `errno`, `sqlstate` before the next request.
Error 2391 identifies a tie. SQLSTATE `21000` is shared with other errors.
[Compatibility with earlier servers](/dbms/reference/error-codes/#tie-conflict)

## Cancel a long query {#cancel-a-long-query}

{{< dbms_since "v9.0.0" >}}

Use an open `cursor` and a query string `sql`. Request cancellation if the query is still running
after 0.2 seconds. Once the original call reports 3027, query 1 on the same cursor.

```python
from concurrent.futures import ThreadPoolExecutor, wait
from machbaseAPI.errors import DatabaseError

with ThreadPoolExecutor(max_workers=1) as pool:
    task = pool.submit(cursor.execute, sql)
    _, pending = wait([task], timeout=0.2)
    if pending:
        cursor.cancel()
    try:
        task.result()
    except DatabaseError as exc:
        if exc.errno != 3027:
            raise
        print(cursor.execute("SELECT 1").fetchone())
```

## Bind intervals and page sizes {#paging90}

Pass integer page sizes. Floating-point binds `2.5` and `1.5` both round to 2. [Rounding and range errors](/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[Prepare sample data](/dbms/connect/concepts-common/#paging90)

Run on an open connection conn. The first result contains 2 and 3.

```python
import datetime as dt
from contextlib import closing

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    page = "SELECT id FROM MB90_Q45S ORDER BY id OFFSET ? ROWS FETCH NEXT ? ROWS ONLY"
    for args in [(1, 2), (3, None), (None, 1)]:
        cur.execute(page, args)
        print(cur.fetchall())

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    for value in [dt.time(23, 15), dt.time(10, 0)]:
        cur.execute("SELECT ? + INTERVAL '1 hour'", (value,))
        print(cur.fetchone()[0])
```

Remaining results · `(4, 5), (1), 00:15:00, 11:00:00`

### TIME in nanoseconds {#nano90}

Run this after setting up the [work schedule](/dbms/sql/types/time/#work-plan). Python's datetime.time displays up to six fractional digits. Use NanoTime's isoformat_ns() or nanoseconds to read all nine.

```python
from contextlib import closing

with closing(conn.cursor(dictionary=False)) as cur:
    cur.execute("SELECT work_day, starts_at FROM MB90_work_plan WHERE employee_id = 102")
    day, clock = cur.fetchone()
    print(day.isoformat(), clock.isoformat_ns())
    # 2024-03-01 08:30:00.123457000
```

### Inspect time range parameters {#inspect-time-range-parameters}

```sql
CREATE TAG TABLE MB90_bind_sample (
    name VARCHAR(32) PRIMARY KEY,
    tm DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
INSERT INTO MB90_bind_sample VALUES ('sensor-A', TO_DATE('2024-02-29T12:34:50Z'), 21.5);
INSERT INTO MB90_bind_sample VALUES ('sensor-A', TO_DATE('2024-02-29T12:34:51Z'), 22.0);
INSERT INTO MB90_bind_sample VALUES ('sensor-A', TO_DATE('2024-02-29T12:34:52Z'), 22.5);
EXEC TABLE_FLUSH(MB90_bind_sample);
```

```python
from contextlib import closing
from datetime import datetime, timezone
from machbaseAPI import constants as types

sql = ("SELECT COUNT(*) AS samples FROM MB90_bind_sample "
       "WHERE name = ? AND tm BETWEEN ? AND ?")

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    params = cur.describe_parameters(sql)
    assert [p.machbase_type for p in params] == [
        types.CMD_VARCHAR_TYPE, types.CMD_DATETIME_TYPE, types.CMD_DATETIME_TYPE
    ]

    start = datetime(2024, 2, 29, 12, 34, 50, tzinfo=timezone.utc)
    end = datetime(2024, 2, 29, 12, 34, 51, tzinfo=timezone.utc)
    cur.execute(sql, ("sensor-A", start, end))
    print(cur.fetchone()[0])  # 2
```

BETWEEN includes both endpoints, so the result is 2. Clean up after the exercise.

```sql
DROP TABLE MB90_bind_sample;
```

### Change a time range in minutes {#change-a-time-range-in-minutes}

Run immediately after setup. Multiply by an integer for fixed units. If the caller supplies units,
bind text such as `6 hours` to `CAST(? AS INTERVAL)`. The question mark inside `INTERVAL '?'` is
literal text.

```sql
CREATE LOG TABLE MB90_hours (tm DATETIME);
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '1 hour');
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '2 hours');
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '3 hours');
INSERT INTO MB90_hours VALUES (NOW() - INTERVAL '36 hours');
EXEC TABLE_FLUSH(MB90_hours);
```

```python
from contextlib import closing

with closing(conn.cursor(prepared=True, dictionary=False)) as cur:
    sql = ("SELECT COUNT(*) FROM MB90_hours "
           "WHERE tm > NOW() - ? * INTERVAL '1 minute'")
    for minutes in (90, 210):
        cur.execute(sql, (minutes,))
        print(cur.fetchone()[0])
```

The 90-minute interval returns one row and the 210-minute interval returns three. Drop the practice table when finished.

```sql
DROP TABLE MB90_hours;
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Sample ZIP and setup](/dbms/connect/stage-transfer/#run) · [python/transfer.py](/assets/dbms/stage/transfer/python/transfer.py)

This uses the machbaseAPI DB-API. The legacy machbase class takes the same arguments with `putFile`, `getFile`, `putStream` and `getStream`. To cancel a DB-API transfer call `conn.cancel()`.

```python
from io import BytesIO

sent = conn.put_file("sensor.csv", "@~/python.csv")
received = conn.get_file("@~/python.csv", "python-copy.csv")
assert sent == received
with BytesIO(b"abc\x00def") as src, BytesIO() as dst:
    sent = conn.put_stream(src, "@~/python.bin")
    received = conn.get_stream("@~/python.bin", dst)
    assert sent == received == 7
    assert dst.getvalue() == b"abc\x00def"
```

Run the complete example from the extracted folder.

```bash
python3 python/transfer.py
python3 python/transfer.py legacy
```

[Transfer errors and recovery](/dbms/stage/transfer-errors/)
