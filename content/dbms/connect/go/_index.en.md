---
type: dbms
title: Go database/sql driver
weight: 90
toc: true
description: Test a Go connection, keep related operations in one session, and handle results from queries, inserts, transactions, and the Appender.
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/go/
  - /dbms/reference/sdk-api/go/
  - /dbms-9.0/development-tools-integration/go/
  - /dbms-9.0/reference/sdk-api/go/
---

{{< dbms_since >}}

`database/sql` is Go’s standard package for accessing databases through a common interface.
The Machbase driver turns those calls into server requests, and your program reads the returned
columns into Go variables.

`sql.DB` manages several connections. Start with `QueryContext` to display query results. [Reserve a connection](#session) if a request changes the database or reads diagnostics from a previous insert. For bulk ingestion, check the result when the [Appender](#appender) closes.

## Test the connection without changing data {#first-query}

Set the [shared connection variables](/dbms/connect/#common-connection-information) `MACH_HOST`, `MACH_PORT`, `MACH_USER`, and `MACHBASE_PASSWORD` in the shell you will run the program from. This is a **standalone connection test** using `database/sql`. Save the sample file in an empty directory and prepare the module with the following two commands.

```bash
go mod init example.com/checkserver
go get github.com/machbase/neo-client@v1.8.5
```

If an existing project already uses a v2 driver compatible with a 9.0 server, change the driver import below to `github.com/machbase/neo-client/v2`. Register only one of the two drivers in a program.

**check_server.go**

```go
package main

import (
    "context"
    "database/sql"
    "fmt"
    "log"
    "net"
    "net/url"
    "os"
    "time"

    _ "github.com/machbase/neo-client"
)

func check() error {
    endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    db, err := sql.Open("machbase", endpoint.String())
    if err != nil {
        return err
    }
    defer db.Close()
    ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
    defer cancel()
    var edition string
    if err := db.QueryRowContext(ctx, "SELECT EDITION FROM V$VERSION").Scan(&edition); err != nil {
        return err
    }
    fmt.Println(edition)
    return nil
}

func main() {
    if err := check(); err != nil {
        log.Fatal(err)
    }
}
```

```bash
go run check_server.go
```

A Standard server prints `STANDARD` on one line. `sql.Open` prepares the connection pool. A successful `QueryRowContext` followed by a successful `Scan` verifies the connection and the query result.

| Symptom | Where to look first |
|---|---|
| `unknown driver "machbase"` | Check that `main` imports the driver. |
| `sql: Register called twice` | Check that the program and its dependencies have not imported both v1 and v2. |
| `driver: bad connection` | [Check connectivity](/dbms/operations/install/validation-checklist/) with the same host, port, and account. Compare the module version actually built into the app with the versions supported by your server. |
| `sql: no rows in result set` | Check the query conditions and current database. An empty result is distinct from a connection failure. |

The rest of this page covers the **v2 driver**. The extension APIs differ between v1 and v2.

## neo-client overview {#neo-client-overview}

`neo-client` is a Go module that connects to the native ports of Machbase DBMS and Machbase Neo. Version 2 centers on the standard `database/sql` driver. The native `machgo` package from v1 is no longer included. Because v1 code is incompatible with v2, use the examples below to migrate code that calls `machgo.Config` or `mdb.Connect()` to `database/sql`.

`neo-client` provides these packages.

- `client` is the module root. Import `github.com/machbase/neo-client/v2` for the standard `database/sql` driver, `Appender`, struct scanning, and named parameter helpers.
- `api` defines Machbase-specific data types and options.
- `machnet` implements the low-level protocol and transport used internally by `client`. Applications rarely need to import it directly.

### Prerequisites {#prerequisites}

- Start a **Machbase server** (DBMS or Neo) with a reachable native port. The default port is `5656`.
- **Go 1.22 or later**
- Use a **valid Machbase account**, such as `sys` / `manager` for local development.

## Getting started {#getting-started}

### Installation {#installation}

Start in a project separate from the v1 connection test. The commands below create a new module. Skip initialization in an existing project. If the server distribution specifies a particular v2 release, append `@` and that version to the module path in `go get`.

```sh
go mod init example.com/sensorapp
go get github.com/machbase/neo-client/v2
go list -m github.com/machbase/neo-client/v2
```

Check the version printed by the final command. Both the server and client must support each advanced feature you use. To check which dependencies were built into a program, pass the executable path to a command such as `go version -m ./sensorapp`.

### Import {#import}

Import the driver package with the blank identifier. It registers automatically as
`machbase`. No explicit `sql.Register()` call is needed.

```go
import (
    "context"
    "database/sql"
    "fmt"

    _ "github.com/machbase/neo-client/v2"
)
```

## Connections {#connections}

### DSN formats {#dsn-formats}

`neo-client` supports these DSN formats.

- For a server address alone, use `host` or `host:port`.
- A URL can include connection options, as in `tcp://user:password@host:port/database?as=proxy&fetch_rows=100`.
- Separate `key=value` pairs with semicolons, as in `key=value;key=value;...`. For example, use `user=sys;password=manager;server=127.0.0.1:5656`.

Apply the following rules to `key=value` DSNs.

- Values may be quoted with `"..."` or `'...'`.
- A semicolon (`;`) inside a quoted value is a literal character.
- In quoted values, escape a double quote with `\"` inside double quotes and a single quote with `\'` inside single quotes. Use `\\` for a literal backslash.
- Unclosed or mismatched quotes cause a parse error.

**Example**

```text
user="sys as demo";password="12;34";server=127.0.0.1:5656;
password="a\"b";server=127.0.0.1:5656;
```

**Supported DSN keys**

| Key | Description |
|----|------|
| `server` | Server URL such as `tcp://user:password@127.0.0.1:5656` |
| `host`, `port` | Specify the server host and port separately. The default port is `5656`. |
| `user`, `uid` | Login user |
| `password`, `pwd` | Login password |
| `database`, `db` | Initial database |
| `auth_mode` | Choose `password` or `challenge` authentication. |
| `auth_key_file`, `auth_key_pem` | Private key file path or inline PEM for `auth_mode=challenge` |
| `auth_sig_scheme` | Challenge authentication signature scheme |
| `fetch_rows`, `fetchrows` | Maximum rows per fetch (default `1000`) |
| `statement_cache`, `statementcache` | Set the statement cache to `auto` (default), `on`, or `off`. |
| `io_metrics`, `iometrics` | Set to `true` to enable I/O metrics or `false` to disable them. |
| `alternative_servers` | Comma-separated alternatives such as `127.0.0.2:5656,backup.example.com:5657` |

If `auth_key_file` or `auth_key_pem` is set without `auth_mode`, challenge authentication
is selected. URL query parameters use the same option names.

```text
tcp://sys:manager@127.0.0.1:5656/DATABASE_A?statement_cache=on&io_metrics=true
```

Unknown keys cause errors in `key=value` DSNs but are ignored in URL query strings. The
URL path also selects the initial database
(`tcp://sys:manager@127.0.0.1:5656/DATABASE_A`). Every physical connection selects the
configured database. If application code executes `USE`, the connection is restored
to that database before pool reuse.

## Run related operations on one connection {#session}

Successive calls to `db.QueryContext` can run on different physical connections. Reserve one with `db.Conn(ctx)` and pass the same `conn` to every operation. The function below takes `ctx` and `db` from the opening example and checks the current database name.

```go
func currentDatabase(ctx context.Context, db *sql.DB) (string, error) {
    conn, err := db.Conn(ctx)
    if err != nil {
        return "", err
    }
    defer conn.Close()

    var name string
    if err := conn.QueryRowContext(ctx, "SELECT CURRENT_DATABASE()").Scan(&name); err != nil {
        return "", err
    }
    return name, nil
}
```

To handle [file validation and ingestion diagnostics](/dbms/files/read/clients/#validate-client) in a single request, use the same `conn` within the function. Read the preceding `rows`, check `rows.Err()` and `rows.Close()`, and then query the diagnostics. `conn.Close()` returns the connection to the pool.

## Query example {#query-example}

This example queries the `M$SYS_TABLES` system table with the standard `database/sql` package. Each line shows a table name, ID, and type number. After `Next()` finishes, check `rows.Err()` for errors while receiving data. Run this example and the next one in separate files.

```go
package main

import (
	"context"
	"database/sql"
	"fmt"
	"net"
	"net/url"
	"os"

	_ "github.com/machbase/neo-client/v2"
)

func main() {
	endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    db, err := sql.Open("machbase", endpoint.String())
	if err != nil {
		panic(err)
	}
	defer db.Close()

	ctx := context.Background()
	rows, err := db.QueryContext(ctx, `SELECT NAME, ID, TYPE FROM M$SYS_TABLES ORDER BY NAME`)
	if err != nil {
		panic(err)
	}
	defer rows.Close()

	for rows.Next() {
		var (
			name string
			id   int64
			typ  int
		)
		if err := rows.Scan(&name, &id, &typ); err != nil {
			panic(err)
		}
		fmt.Println(name, id, typ)
	}

	if err := rows.Err(); err != nil {
		panic(err)
	}
}
```

## Create a table and insert data {#create-a-table-and-insert-data}

Insert ten readings for tag `example-client` with timestamps one second apart. The SQL below shows the table that the Go program creates. You can skip running it manually. Because `IF NOT EXISTS` reuses an existing table, start with a practice database that has no `EXAMPLE` table.

```sql
CREATE TAG TABLE IF NOT EXISTS example (
    name VARCHAR(100) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE
);
```

```go
package main

import (
	"context"
	"database/sql"
	"fmt"
	"net"
	"net/url"
	"os"
	"time"

	_ "github.com/machbase/neo-client/v2"
)

func main() {
	endpoint := url.URL{
        Scheme: "tcp",
        Host: net.JoinHostPort(os.Getenv("MACH_HOST"), os.Getenv("MACH_PORT")),
        User: url.UserPassword(os.Getenv("MACH_USER"), os.Getenv("MACHBASE_PASSWORD")),
    }
    db, err := sql.Open("machbase", endpoint.String())
	if err != nil {
		panic(err)
	}
	defer db.Close()

	ctx := context.Background()

	_, err = db.ExecContext(ctx, `CREATE TAG TABLE IF NOT EXISTS EXAMPLE (
		NAME   VARCHAR(100)  PRIMARY KEY,
		TIME   DATETIME      BASETIME,
		VALUE  DOUBLE
	)`)
	if err != nil {
		panic(err)
	}

	ts := time.Now()
	for i := 0; i < 10; i++ {
		rec := []any{
			"example-client",
			ts.Add(time.Duration(i) * time.Second),
			3.14 * float64(i),
		}
		result, err := db.ExecContext(ctx, `INSERT INTO EXAMPLE VALUES (?, ?, ?)`, rec...)
		if err != nil {
			panic(err)
		}
		affected, err := result.RowsAffected()
		if err != nil {
			panic(err)
		}
		fmt.Println("Rows affected:", affected)
	}
}
```

A successful run prints `Rows affected: 1` ten times. Each additional run inserts more rows. Keep the practice table until you finish the Appender example below, then drop it if you created it.

After a successful single `INSERT ... VALUES` on Standard Edition with ROWID support,
`Result.LastInsertId()` returns the inserted row's ROWID. Its type is `int64`. Convert
to `uint64` to preserve the ROWID's 64-bit value. Batches, Appender, `INSERT ... SELECT`,
and UPSERT do not return ROWIDs. See [ROWID and INSERT Result IDs](/dbms/sql/rowid/)
for detailed conditions.

## Transaction {#transaction}

Use transactions with TRANSACTION tables on Standard Edition. In DBMS 9.0 this is the default table type for `CREATE TABLE`. LOG and TAG writes cannot be included in the same commit. Unsupported writes reported as `MACHCLI-ERR-2362` in earlier combinations may return error 2387 for LOG or 2388 for TAG and other table types in 9.0. Check the [transaction scope](/dbms/tables/transaction/transaction/).

This example assumes that `EXAMPLE_TX` is a TRANSACTION table with name, time, and value columns. It is separate from the TAG table `EXAMPLE` above. Start a transaction with `db.BeginTx` and execute operations through the same `tx`.

```go
tx, err := db.BeginTx(ctx, nil)
if err != nil {
	panic(err)
}
if _, err := tx.ExecContext(ctx, `INSERT INTO EXAMPLE_TX VALUES (?, ?, ?)`, name, ts, value); err != nil {
	tx.Rollback()
	panic(err)
}
if err := tx.Commit(); err != nil {
	panic(err)
}
```

Use the `client.Tx`/`client.TxConn` closure helpers to reduce setup code. A `nil` return
commits. An error rolls back and is returned unchanged. A panic rolls back and then
panics again.

```go
import client "github.com/machbase/neo-client/v2"

err := client.Tx(ctx, db, func(tx *sql.Tx) error {
	if _, err := tx.ExecContext(ctx, `INSERT INTO EXAMPLE_TX VALUES (?, ?, ?)`, name, ts, value); err != nil {
		return err // Automatic ROLLBACK
	}
	return nil // Automatic COMMIT
})

// TxConn runs a transaction on a specific connection obtained with db.Conn(ctx).
if err != nil {
    panic(err)
}
conn, err := db.Conn(ctx)
if err != nil {
    panic(err)
}
defer conn.Close()
err = client.TxConn(ctx, conn, func(tx *sql.Tx) error {
    // Put the SQL to run on the same connection here.
    return nil
})
if err != nil {
    panic(err)
}
```

Errors returned by the closure remain unchanged, so `errors.Is`/`errors.As` still work.
Returning a sentinel error is the idiomatic way to force rollback. Machbase does not
support transaction options (isolation level or read-only), so the driver rejects them.

## Insert multiple rows in one session with Appender {#appender}

`client.Appender` collects records in a client buffer and transmits them over a dedicated channel. Sending a reading and receiving the final success count from the server happen at different times. Check errors from `Append` and the success and failure counts returned by `Close` separately. Set `dsn` to `endpoint.String()` from the example above and prepare the rows in `records` in name, time, and value order.

```go
import client "github.com/machbase/neo-client/v2"

appender := &client.Appender{}
// Select columns: Append() sends these three values; remaining columns receive NULL.
if err := appender.Connect(ctx, dsn, "EXAMPLE", "NAME", "TIME", "VALUE"); err != nil {
	panic(err)
}
defer func() {
	successCount, failCount, err := appender.Close() // Flush remaining buffers
	if err != nil {
		panic(err)
	}
	fmt.Println("Append finished. Success:", successCount, "Fail:", failCount)
}()

for _, rec := range records {
	// Pass individual values in the column order supplied to Connect.
	if err := appender.Append(rec.Name, rec.Time, rec.Value); err != nil {
		panic(err)
	}
}
```

**Key points**

- **Select columns** by passing their names to `Connect` or `WithInputColumns`. Supply exactly those columns in that order on each `Append` call. Unlisted columns receive NULL.
- **Omitting the column list** (for example, `appender.Connect(ctx, dsn, "EXAMPLE")`)
  targets **all** table columns. Each `Append` must supply every value, including
  `nil`. Otherwise, a value-count error occurs.
- `Append` buffers rows. Call `Flush()` to send immediately. `Close()` flushes and
  returns session success/failure counts.
- Configure buffering with `WithBatchMaxRows`, `WithBatchMaxBytes`, and `WithBatchMaxDelay`.
  - `WithBatchMaxRows(rows)` defaults to `512` rows and accepts a minimum of `1`.
  - `WithBatchMaxBytes(bytes)` defaults to `512KB` and accepts a minimum of `4KB`.
  - `WithBatchMaxDelay(duration)` defaults to `5ms`. The minimum delay is `1ms`. Set `0` to disable the time threshold.
- The appender works with TAG, LOG, and TRANSACTION tables, but bypasses SQL, so append
  is never part of a transaction.

```go
appender := &client.Appender{}
if err := appender.Connect(ctx, dsn, "EXAMPLE", "NAME", "TIME", "VALUE"); err != nil {
	panic(err)
}
defer appender.Close()

appender.
	WithBatchMaxBytes(1024 * 1024).           // 1 MB threshold
	WithBatchMaxRows(2000).                   // Row-count threshold
	WithBatchMaxDelay(500 * time.Millisecond) // Maximum delay threshold
```

{{< callout type="warning" >}}
Do not run ordinary queries on a connection with an active appender.
Use a separate connection for append workloads.
{{< /callout >}}

### ARRAY and selected-column Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Omit column arguments from standard `appender.Connect(ctx, dsn, table)` and pass an
object created by `api.NewSparseArray()` as the ARRAY column value. This differs from
selecting fixed elements.

```go
if err := appender.Connect(ctx, dsn, "ARRAY_APPEND_FULL_EXAMPLE"); err != nil {
    return err
}
```

See the [standard Connect example](/dbms/connect/data-input-load-export/array-append/#go-full-open)
for the input order of `ID LONG, A INT32[4]`, sparse values, Close on errors, and query checks.

```go
func appendSelected(ctx context.Context, dsn string) error {
    appender := &client.Appender{}
    if err := appender.Connect(
        ctx,
        dsn,
        "ARRAY_APPEND_EXAMPLE",
        "ID",
        "A[0]",
        "A[3]",
    ); err != nil {
        return err
    }
    if err := appender.Append(int64(1), int32(10), int32(40)); err != nil {
        _, _, _ = appender.Close()
        return err
    }
    success, failed, err := appender.Close()
    if err != nil {
        return err
    }
    if failed != 0 {
        return fmt.Errorf(
            "append result: success=%d failed=%d",
            success,
            failed,
        )
    }
    return nil
}
```

This example assumes imports of `context`, `fmt`, and
`client "github.com/machbase/neo-client/v2"`.

Use `api.NewSparseArray()` when positions vary by row. `Array.Set()`, `Get()`,
`Entries()`, and element-position Append targets use 0-based positions. See
[Sparse ARRAY and Selected-Column Append API](/dbms/connect/data-input-load-export/array-append/)
for APIs and version restrictions.

## Scan results into structs {#scan-results-into-structs}

Map columns to struct fields with `db` tags instead of listing destinations in column
order. Helpers accept an existing `*sql.Rows`, so they work with standard `database/sql` APIs.

```go
import client "github.com/machbase/neo-client/v2"

type TagRecord struct {
	Name  string    `db:"NAME"`
	Time  time.Time `db:"TIME"`
	Value float64   `db:"VALUE"`

	cached string // Unexported or untagged fields are ignored
}

records, err := client.Select[TagRecord](ctx, db,
	`SELECT NAME, TIME, VALUE FROM EXAMPLE WHERE NAME = ? ORDER BY TIME LIMIT 100`, "sensor-1")
```

**Available helpers**

| Function | Purpose |
| --- | --- |
| `Select[T](ctx, q, query, args...)` | Executes a query and scans all rows into `[]T` |
| `Get[T](ctx, q, query, args...)` | Executes a query and scans the first row. An empty result returns `sql.ErrNoRows`. |
| `ScanAll[T](rows)` / `ScanOne[T](rows)` | Equivalent operations on rows opened by the caller |
| `ScanEach[T](rows, fn)` | Streams one row at a time with constant memory |
| `NewCursor[T](rows)` | Explicit `Next`/`Value`/`Err` iterator |
| `ScanStruct(rows, &dest)` | Scans the current row without calling `rows.Next()` |
| `ScanRow(rows, &dest)` / `ScanRows(rows, &slice)` | Non-generic variants |

`T` can be a struct, pointer to a struct, scalar for a single-column query, or `map[string]any`.

**Mapping rules**

- The tag key is `db`, with `json` as a fallback for existing DTOs.
- Column names match case-insensitively. `db:"id"` matches `ID`.
- A `db:"-"` tag excludes the field. **Untagged fields are also excluded**. To map untagged fields by name, call `WithNameMapper(client.NameMapperIdentity())`.
- Embedded structs are flattened. Named nested structs use `parent.child`.
- NULL columns can be scanned into `*T` fields that become `nil`, or into `sql.Null[T]`.

The default mapping is strict. A column without a matching field or a field without a matching column raises an error. This keeps changes to `SELECT *` results from silently dropping values. Use `WithLaxColumns()` or `WithLaxFields()` to relax the rules for an individual call.

When scanning DATETIME into `string`, `int64`, or `time.Time` fields, additional `db`
tag options use the same names as the machbase-neo HTTP API `timeformat`/`tz` query parameters.

```go
type Row struct {
	Time  string    `db:"TIME,timeformat=2006-01-02 15:04:05,tz=Local"` // Custom layout and display time zone
	Epoch int64     `db:"TIME,timeformat=ms"`                           // Epoch milliseconds
	At    time.Time `db:"TIME,tz=UTC"`                                  // Per-field time zone override
}
```

- `timeformat=<Go time layout>` specifies a Go time layout for `string` and `*string` fields. Use `ns`, `us`, `ms`, or `s` for an epoch represented as a numeric string.
- `timeformat=ns|us|ms|s` sets the epoch unit for `int64` and `*int64` fields.
- `tz=<IANA name>|Local|UTC` sets the time zone of `string` and `time.Time` fields and their pointer variants.

These options also apply without tags. Fields of type `string`, `int64`, or `time.Time`
matching DATETIME columns use `WithDateTime(timeformat, tz)` as the default. Without
`WithDateTime`, defaults are `timeformat="2006-01-02 15:04:05.999"` and `tz="Local"`.
Field tags always override `WithDateTime`.

`Select`, `ScanAll`, and `ScanRows` load all results into memory and stop with
`ErrScanTooManyRows` if `WithMaxRows` (default 1000) is exceeded. Raise it with
`WithMaxRows(n)` or remove it with `WithMaxRows(0)`. Alternatively, stream with unlimited
`ScanEach` or `NewCursor`.

```go
rows, err := db.QueryContext(ctx, `SELECT NAME, TIME, VALUE FROM EXAMPLE`)
if err != nil {
	panic(err)
}
defer rows.Close() // Helpers do not close supplied rows

var total float64
err = client.ScanEach(rows, func(rec TagRecord) error {
	total += rec.Value
	return nil
})
```

## Named parameters {#named-parameters}

`NamedArgs` converts a struct or `map[string]any` into `sql.Named` arguments using the
same `db` tags. It does not inspect or rewrite SQL text. The server parses `:name` placeholders.

```go
type condition struct {
	Name string    `db:"name"`
	From time.Time `db:"from"`
	To   time.Time `db:"to"`
}

args, err := client.NamedArgs(condition{Name: "sensor-1", From: begin, To: end})
if err != nil {
	panic(err)
}

records, err := client.Select[TagRecord](ctx, db, `
	SELECT NAME, TIME, VALUE FROM EXAMPLE
	 WHERE NAME = :name AND TIME BETWEEN :from AND :to`, args...)
```

Named parameters require a server that reports parameter-name metadata (Machbase
v8.7.0 or later). Check `client.SupportsNamedParameters(ctx, db)`. Unsupported queries
fail with `client.ErrNamedParamsUnsupported`. Use positional `?` placeholders instead.
See [Named Bind Parameter Syntax](/dbms/sql/syntax/named-bind-parameter-syntax/)
for shared SQL behavior and SDK differences.


## DECIMAL and named parameters in Machbase 8.7 {#decimal-and-named-parameters-in-machbase-8-7}

Machbase 8.7 provides exact DECIMAL values, column nullability metadata, and named parameters.

```go
import "database/sql"
import client "github.com/machbase/neo-client/v2"

amount, err := client.ParseDecimal("1234567890.125", 30, 3)
if err != nil {
	panic(err)
}
result, err := conn.ExecContext(ctx,
	"INSERT INTO payments(id, amount) VALUES (:id, :amount)",
	sql.Named("id", int32(1)),
	sql.Named("amount", amount),
)
if err != nil {
	panic(err)
}
```

The `database/sql` driver accepts `sql.Named` and returns DECIMAL values as exact
strings. Parameter names match case-insensitively. One supplied value binds all repeated
occurrences. Do not mix named and positional arguments. `client.NamedArgs` creates
`sql.Named` lists from structs or maps.

When connecting to Machbase 8.5 series, use positional `?` parameters with table and data
types supported by that server. Named parameters and Machbase 8.7 data types are
unavailable. Column nullability may be unknown (`ColumnType.Nullable()` returns `ok=false`).

### Prepared statements and statement cache {#prepared-statements-and-statement-cache}

You can reuse statements created with `db.PrepareContext`.
The driver caches statements per connection. Set the `statement_cache=auto|on|off` key in the DSN to configure the cache.
Reprepare the statement after dropping and recreating a table or changing a result column type so the cache has current metadata. After switching the session database with `USE`, prepare new statements and open new cursors for the other database.

## Run the included examples {#run-the-included-examples}

The neo-client source project includes runnable examples under `_example/`. The commands below are for a separate local practice environment. Review the source before running the insert examples and keep production passwords out of command arguments and shell history.

```sh
go run ./_example/query.go -s 127.0.0.1:5656 -u sys -p manager
go run ./_example/append.go -s 127.0.0.1:5656 -u sys -p manager
go run ./_example/insert.go -s 127.0.0.1:5656 -u sys -p manager
go run ./_example/scanbytag.go -s 127.0.0.1:5656 -u sys -p manager
```

## Notes and limitations {#notes-and-limitations}

- Both positional and named placeholders are supported, but cannot be mixed in one
  statement. Use `sql.Named()` for named input. See
  [Named Bind Parameter Syntax](/dbms/sql/syntax/named-bind-parameter-syntax/)
  for shared SQL behavior and SDK differences.
- The `database/sql` connection pool follows the standard `sql.DB` model. If the DSN specifies `database` or `db`, each physical connection selects that database. When the application issues `USE`, the session returns to the configured database before it goes back to the pool.
- On Standard Edition with ROWID support, call `Result.LastInsertId()` after a single
  INSERT. Convert the returned `int64` to `uint64` to preserve its bit pattern. See
  [ROWID and INSERT Result IDs](/dbms/sql/rowid/).
- Always close `Rows`, `Stmt`, `sql.Conn`, and `sql.DB` after use. Struct scanning
  helpers do not close caller-supplied rows.
- `Appender.Close()` returns append session success/failure counts.
- Parameter types depend on the driver. This v2 `database/sql` driver accepts common SQL types, `time.Time`, `[]byte`, `net.IP`, and `api.Decimal`. It rejects Go `bool` arguments during bind value checks. Distinguish the SQL [BOOLEAN type](/dbms/sql/types/boolean/) from the Go types the driver accepts.

## VECTOR values and binding {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

Native binding of a VECTOR requires a DBMS 9.0 Standard server and an SDK that supports CMI 4.0.5.
SQL ARRAY and VECTOR are separate types. The same numeric array does not imply the same transport
format. Do not assume an older server supports native VECTOR.

Bind the VECTOR values of the `database/sql` example with the neo-client/v2 SDK that supports
DBMS 9.0. Update the server and the SDK together and confirm that the actual target column is a
VECTOR. Even when using the JSON conversion path, the server must have the VECTOR SQL features.
Distinguish sending a numeric array as an existing ARRAY argument from sending it as a VECTOR
argument.

On a client without native VECTOR support, you can use the explicit path of converting numeric
JSON with `TO_VECTOR(?,n)` and reading it back with `VECTOR_TO_JSON(V)`. That approach also
requires a server that supports VECTOR.

See also [the runnable examples per language](/dbms/ai-search/application-integration/)
and [the VECTOR type](/dbms/sql/types/vector/).

## Cancel execution {#cancel-execution}

{{< dbms_since "v9.0.0" >}}

With machnet, check `conn.SupportsCancel()` before calling `stmt.Cancel(ctx)` or `conn.Cancel(ctx)`.
Context cancellation can close the connection on older servers.

[Connection reuse](/dbms/connect/concepts-common/#cancel90)

## Cancel a running query {#cancel-example}

{{< dbms_since "v9.0.0" >}}

Pass a long-running query as sql on a dedicated connection. This example requests cancellation after
200 ms. Use the original call to distinguish completion from cancellation. After error 3027, run
SELECT 1 on the same connection. Use a machnet connection c. If the query finishes first, the
function returns its result.

```go
package example

import (
	"context"
	"fmt"
	"github.com/machbase/neo-client/v2/machnet"
	"time"
)

func run(c *machnet.ConnHandle, sql string) error {
	if !c.SupportsCancel() {
		return machnet.ErrCancelNotSupported
	}
	s, err := c.AllocStmt()
	if err != nil {
		return err
	}
	defer s.Free()
	ctx, stop := context.WithTimeout(context.Background(), 5*time.Second)
	defer stop()
	done := make(chan error, 1)
	go func() { done <- s.ExecDirect(ctx, sql) }()
	select {
	case err := <-done:
		return err
	case <-time.After(200 * time.Millisecond):
		cancelErr := s.Cancel(ctx)
		err = <-done
		if cancelErr != nil {
			return cancelErr
		}
	}
	code, _ := s.Error()
	if err != nil && code != 3027 {
		return err
	}
	if err = s.ExecDirect(ctx, "SELECT 1"); err != nil {
		return err
	}
	row, err := s.Fetch(ctx)
	fmt.Println(code, row)
	return err
}
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Sample ZIP and setup](/dbms/connect/stage-transfer/#run) · [go/main.go](/assets/dbms/stage/transfer/go/main.go)

Import `github.com/machbase/neo-client/v2` as client. Pin a *sql.Conn from an open *sql.DB using machnet in an error-returning function. Pass an io.Reader and io.Writer and cancel via context. Set NEO_CLIENT to the absolute source path of a transfer-capable module.

```go
conn, err := db.Conn(ctx)
if err != nil { return err }
defer conn.Close()
if _, err = client.PutFile(ctx, conn, "sensor.csv", "@~/go.csv"); err != nil {
    return err
}
if _, err = client.GetFile(ctx, conn, "@~/go.csv", "go-copy.csv"); err != nil {
    return err
}
if _, err = client.PutStream(ctx, conn, input, "@~/go.bin"); err != nil {
    return err
}
_, err = client.GetStream(ctx, conn, "@~/go.bin", output)
return err
```

Run the complete example from the extracted folder.

```bash
(cd go && go mod init stage.demo &&
 go mod edit -replace "github.com/machbase/neo-client/v2=$NEO_CLIENT" &&
 go get github.com/machbase/neo-client/v2 && go build -o stage-go .)
./go/stage-go
```

[Transfer errors and recovery](/dbms/stage/transfer-errors/)
