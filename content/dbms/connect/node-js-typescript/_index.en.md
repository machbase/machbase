---
type: dbms
title: Node.js and TypeScript client
weight: 70
toc: true
description: Run your first query and a prepared statement in TypeScript on a Node.js server. Verify batch ingestion and transaction outcomes.
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/node-js-typescript/
  - /dbms/reference/sdk-api/node-js-typescript/
  - /dbms-9.0/development-tools-integration/node-js-typescript/
  - /dbms-9.0/reference/sdk-api/node-js-typescript/
---

{{< dbms_since >}}

The **Node.js client** sends asynchronous requests from JavaScript or TypeScript. While the
server runs a query, the application can handle other work and receive rows through a callback
or a `Promise`. TypeScript also checks the types used to call the API and process results before
execution.

Use `@machbase/ts-client` on a sensor collection server to connect to Machbase Standard Edition without a separate native module. For a query application, test the connection below and [repeat a query with a prepared statement](#prepare-reuse). For an ingestion service, compare [batch submission](#append-log) and [streaming through an open session](#append-tag).

## Test the connection without changing data {#first-query}

Set the [shared connection variables](/dbms/connect/#common-connection-information) `MACH_HOST`, `MACH_PORT`, `MACH_USER`, and `MACHBASE_PASSWORD` in the shell where you run the application. After [installing the package](#installation), you can run this CommonJS example directly with Node.js. Keep the code and database credentials on the server, out of browsers.

**check-server.cjs**

```javascript
const { createConnection } = require('@machbase/ts-client');

async function check() {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  try {
    const [rows] = await conn.query('SELECT EDITION FROM V$VERSION');
    console.table(rows);
  } finally {
    await conn.end();
  }
}

check().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
```

```bash
node check-server.cjs
```

A Standard server displays `STANDARD` in one row. If you see `MODULE_NOT_FOUND`, check where you installed the package in the project. For `ECONNREFUSED`, check the host and port reachable from the application's machine.

## Overview {#overview}

| Task | Call to use | What to check |
|---|---|---|
| Query the current connection | `conn.query(sql)` | Destructure the response into `[rows, fields]` |
| Run a query with different values | `conn.prepare(sql)` → `stmt.execute(values)` | Read the result and call `stmt.close()` |
| Insert one batch | `conn.appendBatch()` | Rows added and failed |
| Continuous ingestion | `conn.appendOpen()` → `stream.append()` | Compare the response from `stream.close()` with the rows stored |
| Commit several changes together | [Transactions](#transaction) | Check the commit or rollback outcome before returning the connection |

## Multiple databases {#multiple-databases}

Set `database` in the configuration object or URL to select the initial database. Add `database: 'FACTORY_A'` to the `createConnection` settings in the first example, then replace the contents of the `try` block with the following code. Use an account that can access both databases.

```typescript
const [before] = await conn.query('SELECT CURRENT_DATABASE()');
console.table(before);
await conn.execute('USE FACTORY_B');
const [after] = await conn.query('SELECT CURRENT_DATABASE()');
console.table(after);
```

You should see `FACTORY_A` and then `FACTORY_B`. The client has no dedicated property for the current database. Use `CURRENT_DATABASE()` whenever you need to check it.

Appenders and prepared statements remain bound to the database selected at open/prepare
time. See the
[Multi-Database Operations Guide](/dbms/operations/admin/multi-database/#95-nodejs)
for details.

## Installation {#installation}

### Requirements {#requirements}

- Node.js 18 or later (LTS recommended)
- A reachable Machbase server (Standard Edition)

### Install from npm {#install-from-npm}

In the project directory, install with one of the following package managers.

```bash
npm install @machbase/ts-client
```

For Yarn, use `yarn add @machbase/ts-client`. For pnpm, use `pnpm add @machbase/ts-client`.

### Offline installation {#offline-installation}

If you received the server package as a file, run this command in the directory where you copied it. The filename below is for 1.2.0. Prepare any dependencies missing from the package in your offline cache.

```bash
npm install --offline ./machbase-ts-client-1.2.0.tgz
```

### Verify installation {#verify-installation}

```bash
npm ls @machbase/ts-client
node -e "const { createConnection } = require('@machbase/ts-client'); console.log(typeof createConnection)"
```

If the last line reads `function`, Node found the module. Return to the [first connection test](#first-query) and check connectivity to the server. The client uses TCP from a Node.js server and cannot act as a WebSocket client in a browser.

Distributions labeled 1.0.1 varied in support for named binding, nullability, primary keys, ROWID, and TRANSACTION features. When migrating an older application, check the feature list and behavior of the installed distribution. The transaction methods below refer to 1.2.0.

## Quick start {#quick-start}

In a TypeScript project, compile and run this file with the environment variables from the [first connection example](#first-query). The example accepts `MACH_PASS` as a fallback for older applications. New code only needs the primary variable.

```typescript
// src/example.ts
import { createConnection } from '@machbase/ts-client';

async function listTables() {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD ?? process.env.MACH_PASS,
  });
  await conn.connect();
  try {
    const [rows] = await conn.query('SELECT NAME FROM V$TABLES ORDER BY NAME LIMIT ?', [5]);
    console.table(rows);
  } finally {
    await conn.end();
  }
}

listTables().catch(err => {
  console.error(err.message);
  process.exitCode = 1;
});
```

Binding `5` to `?` reads up to five table names. An empty result is normal if no tables exist. For an independent connection check, use the [first example](#first-query). In the API snippets that follow, use `await` in the `async` function that opens the connection, as shown here.

## Common problems {#common-problems}

- **ECONNREFUSED** – Check server status (`machadmin -e`), host and port, and firewall
  access to the listener. The default SQL port is 5656.
- **Authentication failed** – Check credentials and account connection privileges.

## API reference {#api-reference}

### Connection management {#connection-management}

#### createConnection(config) {#createconnectionconfig}

Connects to the Machbase listener and creates a database session.

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `host` | string | `127.0.0.1` | Server IP address or host name |
| `port` | number | `5656` | Listener port |
| `user` | string | – | Database user (default `SYS`) |
| `password` | string | – | Password (default `MANAGER`) |
| `database` | string | `data` | Database name |
| `clientId` | string | `NPM` | Client ID shown in server logs |
| `showHiddenColumns` | boolean | `false` | Include hidden columns in metadata |
| `timezone` | string | Empty | Optional time zone identifier |
| `connectTimeout` | number | 5000 | Socket connection timeout (ms) |
| `queryTimeout` | number | 60000 | Per-command timeout (ms) |

```javascript
const conn = createConnection({
  host: process.env.MACH_HOST,
  port: Number(process.env.MACH_PORT),
  user: process.env.MACH_USER,
  password: process.env.MACHBASE_PASSWORD,
});
await conn.connect();
```

The promise rejects on socket connection failure, authentication error, or invalid
handshake response.

#### connect() {#connect}

Opens the server connection.

```javascript
await conn.connect();
```

#### end() {#end}

Closes the socket connection. Further operations after `end()` raise an error.

```javascript
await conn.end();
```

### Execute SQL {#execute-sql}

#### execute(sql, values?) {#executesql-values}

Executes commands that may not return a result set. Use for DDL (`CREATE`, `ALTER`,
`DROP`) or DML (`INSERT`, `UPDATE`, `DELETE`).

```javascript
const [create] = await conn.execute('CREATE TRANSACTION TABLE demo (ID INTEGER, NAME VARCHAR(32))');
console.log('Rows affected:', create.affectedRows); // -> 0 for DDL

await conn.execute('BEGIN');
const [insert] = await conn.execute("INSERT INTO demo VALUES (1, 'alpha')");
console.log('Rows affected:', insert.affectedRows); // -> 1
await conn.execute('COMMIT');
```

After a successful single `INSERT ... VALUES` in Standard Edition, the execution result
includes the ROWID in `rowId`. Use `bigint`, not `number`, to preserve 64-bit precision.

```javascript
const [result] = await conn.execute(
  'INSERT INTO sensor_log(message) VALUES(?)',
  ['started']
);

if (result.rowId !== undefined) {
  const rowId = result.rowId; // bigint
}
```

Executions without a ROWID have `rowId` set to `undefined`. See
[ROWID and INSERT Result IDs](/dbms/sql/rowid/) for batches, Append,
`INSERT ... SELECT`, and UPSERT.

#### query(sql, values?) {#querysql-values}

Run a query that returns rows. The result is a two-element tuple, `[rows, fields]`.

```javascript
const [rows, fields] = await conn.query('SELECT ID, NAME FROM demo ORDER BY ID');
console.table(rows);
```

#### Named bind parameter {#named-bind-parameter}

For `execute()`, `query()`, and Prepared Statement `execute()`, arrays provide positional
input and plain objects provide named input.

```typescript
export type MachbaseNamedBindInput =
  Record<string, MachbaseBindInput>;
export type MachbaseExecuteInput =
  MachbaseBindInput[] | MachbaseNamedBindInput;
```

```javascript
await conn.execute(
  'INSERT INTO demo (ID, NAME) VALUES (:id, :name)',
  { id: 1, name: 'node-client' },
);

const [rows] = await conn.query(
  'SELECT ID, NAME FROM demo WHERE ID = :id OR PARENT_ID = :id',
  { id: 1 },
);
```

Pass an object to Prepared Statements as well.

```javascript
const stmt = await conn.prepare(
  'SELECT ID, NAME FROM demo WHERE ID = :id'
);
try {
  const [rows] = await stmt.execute({ id: 1 });
} finally {
  await stmt.close();
}
```

Object keys omit the leading colon and are case-sensitive. Repeated names receive the
same value. Object input with `?` placeholders, missing required keys, or keys absent
from SQL raises an error.

| Error code | Condition |
|---|---|
| `ERR_MACHBASE_BIND_MISSING` | Required name missing |
| `ERR_MACHBASE_BIND_EXTRA` | Name absent from SQL supplied |
| `ERR_MACHBASE_BIND_MIXED` | Mixed named and anonymous placeholders |
| `ERR_MACHBASE_NAMED_BIND_UNSUPPORTED` | Server does not support named binding |

Each `ColumnMeta` object in `fields` provides a `nullable` property.

```typescript
import { ColumnNullable } from '@machbase/ts-client';

const [rows, fields] = await conn.query(
  'SELECT ID, NAME, ID + 1 AS EXPR_VALUE FROM demo ORDER BY ID'
);

for (const field of fields) {
  if (field.nullable === ColumnNullable.NoNulls) {
    console.log(field.name, 'NO_NULLS');
  } else {
    console.log(field.name, 'Handle NULL values');
  }
}
```

| Enum | Numeric value | Meaning |
|--------|:------:|------|
| `ColumnNullable.NoNulls` | `0` | Cannot be NULL |
| `ColumnNullable.Nullable` | `1` | Can be NULL |
| `ColumnNullable.Unknown` | `2` | Unknown |

`ColumnNullable.Unknown` does not mean `NOT NULL`. Handle it as potentially nullable.
See
[Nullable Metadata Support](/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)
for SQL result rules.

Machbase SQL treats `''` as SQL `NULL`, so `field.nullable` is `ColumnNullable.Nullable` and the row value is JavaScript `null`. The literal `''''` represents one single quote. Its metadata reports `ColumnNullable.NoNulls` and its string value is `'`.

### PRIMARY KEY metadata in SELECT results {#primary-key-metadata-in-select-results}

With a Machbase 8.7.0 server and matching SDK, `isPrimaryKey` in the `fields` array
returned by `query()` or `execute()` reports primary key membership for direct columns.

```ts
const [rows, fields] = await conn.query(
  'SELECT ID, VALUE, ID + 1 AS ID_EXPR FROM T_PK'
);
for (const field of fields) {
  console.log(field.name, field.isPrimaryKey);
}
```

Expressions, aggregates, and columns on the NULL-supplying side of outer joins report
`false`. Older servers or SDKs may not provide the primary key flag.

### Use prepared statements {#use-prepared-statements}

#### prepare(sql) {#preparesql}

Creates a Prepared Statement on the server.

```javascript
const stmt = await conn.prepare('SELECT NAME FROM demo WHERE ID = ?');
try {
  const [rows] = await stmt.execute([1]);
  console.log(rows); // -> [ { NAME: 'alpha' } ]
} finally {
  await stmt.close();
}
```

The returned object provides these methods.

- `execute(parameters?)` – Executes the statement and returns `[rowsOrPacket, fields]`.
- `getColumns()` – Returns cached column metadata.
- `getLastMessage()` – Returns the latest server message.
- `getStatementId()` – Returns the internal Statement ID.
- `close()` – Releases server resources. Repeated calls are safe.

`ColumnMeta` returned by `getColumns()` includes the same `nullable` values.

```typescript
const stmt = await conn.prepare('SELECT ID, NAME FROM demo WHERE ID = ?');
for (const column of stmt.getColumns()) {
  console.log(column.name, ColumnNullable[column.nullable]);
}
```

#### Prepared statement examples {#prepared-statement-examples}

**Reuse a prepared SELECT**

```javascript
const select = await conn.prepare('SELECT DEVICE_ID, SENSOR_VALUE FROM sensors WHERE DEVICE_ID = ?');
for (const { id } of samples) {
  const [rows] = await select.execute([id]);
  console.log(`selected ${id}:`, rows);
}
await select.close();
```

**Prepared Upsert:**

```javascript
const upsert = await conn.prepare(
  'INSERT INTO devices (DEVICE_ID, SENSOR_VALUE) VALUES (?, ?) ' +
  'ON DUPLICATE KEY UPDATE SET SENSOR_VALUE = ?',
);
const [result] = await upsert.execute([deviceId, firstValue, firstValue]);
console.log('Affected rows:', result.affectedRows);
await upsert.close();
```

**Typed arguments and NULL handling**

```javascript
await update.execute([
  { value: null, type: 'varchar' },
  { value: new Date(), type: 'varchar' },
  { value: 'sensor-200', type: 'varchar' },
]);
```

In the 1.2.0 client source project, run `npm run build` to generate the TypeScript examples in `dist/examples-ts/`. Earlier distributions may use `dist/examples/`. The example helper looks for `MACHBASE_EXAMPLE_*` first, then `MACHBASE_SMOKE_*`, then the local defaults (`SYS/MANAGER@127.0.0.1`). Your application's connection settings are separate.

### Append API {#append-api}

#### appendBatch(table, columns, rows, options?) {#appendbatchtable-columns-rows-options}

Use `appendBatch()` to add multiple rows to a **LOG table**. Supply only user-visible
columns. LOG tables automatically include `_arrival_time` and `_rid`.

```javascript
const appendResult = await conn.appendBatch(
  'sensor_log',
  [
    { name: 'ID', type: 'int32' },
    { name: 'NAME', type: 'varchar' },
    { name: 'VALUE', type: 'float64' },
  ],
  [
    [1, 'alpha', 0.5],
    { values: [2, 'bravo', 1.25], arrivalTime: BigInt(Date.now()) * 1_000_000n },
  ],
);
console.log('Appended rows:', appendResult.rowsAppended);
```

The supported column types are `int32`, `int64`, `float64`, and `varchar`.

- `rows` accepts arrays of values or `{ values, arrivalTime }` objects. `null` is
  automatically encoded as a Machbase sentinel.
- In `options`, set `arrivalTime` for one default timestamp or `arrivalTimes` for an array of per-row timestamps.
- Convert to `bigint` before calculating epoch nanoseconds. Multiplication with `number`
  exceeds the safe integer range.

Returns `{ table, rowsAppended, rowsFailed, message }`.

> **Tip** If you see “column count does not match,” check that the target is a LOG table and that the column order matches its schema. Use `appendOpen()` for TAG tables.

#### appendOpen(table, columns, options?) {#appendopentable-columns-options}

Opens a lightweight Append session. By default, it uses native APPEND open/data/close.
Successful native writes do not return per-chunk responses.

```javascript
const stream = await conn.appendOpen('sensor_log', [
  { name: 'ID', type: 'int32' },
  { name: 'NAME', type: 'varchar' },
  { name: 'VALUE', type: 'float64' },
]);

await stream.append([
  [1, 'alpha', 0.5],
  [2, 'bravo', 1.25],
]);

await stream.append({ values: [3, 'charlie', 2.5] });
await stream.close();
```

Set `MACHBASE_NATIVE_APPEND=0` to disable native Append and force Prepared Statements.
If the server does not support native Append for a table type or session, the facade
automatically falls back to Prepared Statements.

Pass `Date` objects or `bigint` epoch values to `DATETIME` columns in TAG tables.

Pass sparse ARRAY values through `appendOpen()`. The current `@machbase/ts-client`
requires `columns`, so define all input columns in order even for full-row input.
Automatic inference from `appendOpen(table)` or an empty column list is unsupported.
If `ID` and `A` below are all the table input columns, this is full-row input. Each
row's `SparseArray` chooses positions within the ARRAY.

See the [all-column definition example](/dbms/connect/data-input-load-export/array-append/#node-full-columns)
for connection, four-row ingestion, Close, and queries.

For selected-column Append in Machbase DBMS 8.7.0, set `name` to an ordinary column or
`ARRAY_COLUMN[position]`. To vary positions by row, pass `SparseArray` to a whole-array
target. Element targets and `SparseArray.set()` positions are 0-based.

```javascript
const { SparseArray } = require('@machbase/ts-client');

const stream = await conn.appendOpen('array_append_example', [
  { name: 'ID', type: 'int64' },
  { name: 'A', type: 'int32-array' },
]);
const sparse = new SparseArray(4).set(1, 200).set(3, 400);
await stream.append([[2n, sparse]]);
await stream.close();
```

Even when `MACHBASE_NATIVE_APPEND=0` forces the prepared fallback, `SparseArray` is
treated as an ARRAY-compatible value. See
[Sparse ARRAY and Selected-Column Append API](/dbms/connect/data-input-load-export/array-append/)
for complete examples and NULL distinctions.

#### append(rows) on an append stream {#appendrows-on-an-append-stream}

Sends one or more rows to an open Append stream.

```javascript
const frames = await stream.append([
  ['S-001', new Date(), 1.0],
  ['S-002', new Date(Date.now() + 1), 2.0],
]);
console.log('frames sent:', frames);
```

Native mode omits success responses to maximize throughput. It sends failure packets only when errors occur.

### Helper methods {#helper-methods}

#### ping() {#ping}

Checks the connection with `SELECT 1 FROM V$TABLES`.

```javascript
await conn.ping();
```

#### promise() {#promise}

Provides a familiar `.promise()`-style wrapper.

```javascript
const p = conn.promise();
await p.ping();
const [rows] = await p.query('SELECT NAME FROM V$TABLES ORDER BY NAME LIMIT ?', [5]);
```

#### escape, escapeId, format {#escape-escapeid-format}

Utilities for constructing SQL strings safely.

```javascript
const safeName = conn.escapeId('table_name');
const safeValue = conn.escape('user input');
```

## Testing and diagnosis {#testing-and-diagnosis}

### Scripts {#scripts}

These scripts are part of the **client source project**. In an application that uses the npm package, use the first query above to test connectivity. Integration tests create tables and insert data, so run them only on a dedicated test server.

- `npm run build` – Compiles TypeScript
- `npm run lint` – Runs ESLint on `src/`
- `npm run smoke` – Optional smoke tests (skipped without environment variables)
- `npm test` – Integration suite (requires a live server)
  1. Creates a LOG table
  2. Inserts and queries sample data
  3. Demonstrates prepared positional binding
  4. Tests Append under load and verifies row counts (5 batches of 200 rows by default)
  5. Checks direct SQL `BEGIN`/`ROLLBACK`/`COMMIT` on TRANSACTION tables
  6. Verifies the Machbase facade and `UPDATE` restrictions

Sample output from an earlier integration test follows. Generated table names and counts vary by environment.

```text
TRANSACTION transaction commit returned 1 row.
machbase-facade-basic callback query returned 3 rows.
machbase-facade-update-log-fails message: UPDATE is not supported for LOG tables.
append-batch progress: batch 4/5 { table: 'TS_CLIENT_IT_...', rowsAppended: 200, rowsFailed: 0 }
append-batch final count: 1004
```

## Tutorials {#tutorials}

The next four write exercises require an empty practice database and permission to create tables. Each example removes only the temporary table it creates. Run each file as CommonJS. In a project with `"type": "module"`, use the `.cjs` extension.

### Quick start (LOG table) {#quick-start-log-table}

Verify that the row has `ID=1`, `NAME=A`, and `VALUE=0.5`.

```javascript
// quickstart-log.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_LOG_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE LOG TABLE "${table}" (ID INTEGER, NAME VARCHAR(64), VALUE DOUBLE)`);
    try {
      await conn.execute(`INSERT INTO "${table}" VALUES (1, 'A', 0.5)`);
      const [rows] = await conn.query(`SELECT * FROM "${table}" ORDER BY ID`);
      console.table(rows);
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

### Reuse prepared statements {#prepare-reuse}

Pass different IDs to the same prepared statement. The expected output is `1 N1`, `2 N2`, and `3 N3` in order.

```javascript
// prepared-reuse.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_VOL_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE VOLATILE TABLE "${table}" (ID INTEGER PRIMARY KEY, NAME VARCHAR(64))`);
    try {
      for (let i = 1; i <= 3; i++) await conn.execute(`INSERT INTO "${table}" VALUES (${i}, 'N${i}')`);
      const stmt = await conn.prepare(`SELECT NAME FROM "${table}" WHERE ID = ?`);
      try {
        for (const id of [1, 2, 3]) {
          const [rows] = await stmt.execute([id]);
          console.log(id, rows[0]?.NAME);
        }
      } finally {
        await stmt.close();
      }
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

### Batch Append to a LOG table {#append-log}

Send two rows together. Verify that `rowsFailed` is 0, then count the two stored rows directly.

```javascript
// append-batch.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_LOGAPP_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE LOG TABLE "${table}" (ID INTEGER, NAME VARCHAR(64), VALUE DOUBLE)`);
    try {
      const result = await conn.appendBatch(
        table,
        [
          { name: 'ID', type: 'int32' },
          { name: 'NAME', type: 'varchar' },
          { name: 'VALUE', type: 'float64' },
        ],
        [[1, 'X', 0.5], [2, 'Y', 1.25]],
      );
      console.log(result);
      const [rows] = await conn.query(`SELECT COUNT(*) AS CNT FROM "${table}"`);
      console.log('count', rows[0]?.CNT);
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

### Streaming Append to a TAG table {#append-tag}

Send readings for `T-0001` and `T-0002` in one session. After closing it, check for `count 2`.

```javascript
// append-tag-stream.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  const table = 'JS_TAG_' + Math.random().toString(36).slice(2, 7).toUpperCase();
  try {
    await conn.execute(`CREATE TAG TABLE "${table}" (name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED)`);
    try {
      const stream = await conn.appendOpen(table, [
        { name: 'NAME', type: 'varchar' },
        { name: 'TIME', type: 'int64' },
        { name: 'VALUE', type: 'float64' },
      ]);
      const now = Date.now();
      try {
        await stream.append([
          ['T-0001', new Date(now), 1.0],
          ['T-0002', new Date(now + 1), 2.0],
        ]);
      } finally {
        await stream.close();
      }
      const [rows] = await conn.query(`SELECT COUNT(*) AS CNT FROM "${table}"`);
      console.log('count', rows[0]?.CNT);
    } finally {
      await conn.execute(`DROP TABLE "${table}"`);
    }
  } finally {
    await conn.end();
  }
})();
```

> Native mode is enabled by default. Set `MACHBASE_NATIVE_APPEND=0` to disable it. In native mode the server skips per-chunk success responses and sends failure responses only for errors.

### Promise wrapper and ping {#promise-wrapper-and-ping}

```javascript
// promise-and-ping.js
const { createConnection } = require('@machbase/ts-client');

(async () => {
  const conn = createConnection({
    host: process.env.MACH_HOST ?? '127.0.0.1',
    port: Number(process.env.MACH_PORT ?? 5656),
    user: process.env.MACH_USER,
    password: process.env.MACHBASE_PASSWORD,
  });
  await conn.connect();
  try {
    const p = conn.promise();
    await p.ping(); // SELECT 1 FROM V$TABLES
    const [rows] = await p.query('SELECT NAME FROM V$TABLES ORDER BY NAME LIMIT ?', [5]);
    console.log(rows.map(r => r.NAME));
  } finally {
    await conn.end();
  }
})();
```

## Behavior and limitations {#behavior-and-limitations}

### Transaction {#transaction}

Client 1.2.0 provides both Promise and callback forms of `beginTransaction()`, `commit()`, and `rollback()`. Assume `orders` is a TRANSACTION table containing an order with `order_id=1001`. Run the block below on an open `conn` without interleaving other requests.

```javascript
await conn.beginTransaction();
try {
  await conn.execute('UPDATE orders SET status = ? WHERE order_id = ?', ['DONE', 1001]);
} catch (err) {
  await conn.rollback();
  throw err;
}
await conn.commit();
```

On an earlier distribution that lacks these methods, run SQL directly on the same connection. Choose just one of the two examples.

```javascript
await conn.execute('BEGIN');
try {
  await conn.execute('UPDATE orders SET status = ? WHERE order_id = ?', ['DONE', 1001]);
} catch (err) {
  await conn.execute('ROLLBACK');
  throw err;
}
await conn.execute('COMMIT');
```

Finally, check that the order's `status` is `DONE`. If the connection drops during commit, the outcome is uncertain. Query it on a new connection before deciding whether to retry. See [Transaction scope](/dbms/tables/transaction/transaction/) for LOG and TAG write rules and implicit commit before DDL.

### Result buffering and pagination {#result-buffering-and-pagination}

The wrapper `query` method buffers the entire result set before returning it. For large
tables, paginate explicitly with `ORDER BY … LIMIT` or primary key ranges.

### Parameter binding {#parameter-binding}

Arrays bind to positional `?` placeholders. Objects bind to `:name` placeholders.
Supported types include common scalar types such as `int32`, `int64`, `float64`, and
`varchar`. Supply an explicit type when passing `null`.

```javascript
{ value: null, type: 'varchar' }
```

See [Named Bind Parameter Syntax](/dbms/sql/syntax/named-bind-parameter-syntax/)
for name rules and the maximum parameter count.

### Append API {#append-api-1}

Use `appendBatch` for LOG tables and `appendOpen`/`append` for incremental input. If
a table type, such as TAG, does not support the ingestion path, it automatically falls
back to repeated prepared execution. In production, split data into chunks and check `rowsFailed`.

### Error handling {#error-handling}

Errors are passed as standard `Error` objects (`QueryError` with the wrapper). Inspect
`error.message` or the `code` and `sql` fields of `QueryError` for diagnosis. Integration
tests deliberately query nonexistent tables and attempt unsupported `UPDATE` operations
to check that error messages are informative.

### SQL considerations by table type {#sql-considerations-by-table-type}

- **LOG tables** do not support `UPDATE`.
- **TAG table** data UPDATE is supported only in Standard Edition. It requires tag
  selection and BASETIME predicates. Tag names, the time axis, and metadata columns
  cannot be SET targets. SET expressions cannot reference existing-row columns.
- **VOLATILE table** UPDATE/DELETE uses primary key predicates. **LOOKUP tables** support
  both primary key predicates and general conditions. Primary key predicates are
  efficient for single-row changes.

## Best practices {#best-practices}

1. Use `try...finally` to **close the connection** with `conn.end()` even when an operation fails.
2. **Reuse prepared statements** by preparing once and executing the statement repeatedly.
3. For large loads, **insert rows in batches** with `appendBatch` or `appendOpen` to avoid individual INSERT calls.
4. **Handle errors** by wrapping database operations in `try...catch` and recording relevant log messages.
5. **Use connection pools** in production to handle concurrent requests reliably.
6. **Parameterize queries** with `?` placeholders and bind values to avoid SQL injection through string concatenation.

## VECTOR values and binding {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

Native binding of a VECTOR requires a DBMS 9.0 Standard server and an SDK that supports CMI 4.0.5.
SQL ARRAY and VECTOR are separate types. The same numeric array does not imply the same transport
format. Do not assume an older server supports native VECTOR.

| Item | Contract |
|---|---|
| Input | A Vector, number[], Float32Array, or Float64Array for a VECTOR target |
| Query result | The callback, Promise, and prepared APIs return a Vector. SQL NULL becomes null. |
| Array copying | Constructing a Vector copies the input, and toArray() returns an independent Float32Array |
| Value validation | An empty vector, a NULL element, exceeding the dimension, and NaN or Infinity are rejected |

For a fixed dimension, a short nonempty input is padded with zeros. Explicit binding with `{type:'vector',value:...}` still requires VECTOR target metadata from the server. `SELECT ?` and scalar targets reject vectors. APPEND also validates dimensions. The SDK does not silently switch from native VECTOR binding to JSON conversion.

On a client without native VECTOR support, you can use the explicit path of converting numeric
JSON with `TO_VECTOR(?,n)` and reading it back with `VECTOR_TO_JSON(V)`. That approach also
requires a server that supports VECTOR.

See also [the runnable examples per language](/dbms/ai-search/application-integration/)
and [the VECTOR type](/dbms/sql/types/vector/).

## Types, cancellation and diagnostics {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

The mappings follow BOOLEAN, DATE, TIME and TIMESTAMP WITHOUT TIME ZONE in order.

| Task | APIs and values |
|---|---|
| Types | `boolean, YYYY-MM-DD, HH:mm:ss.fffffffff, localTimestamp` |
| Read nanoseconds | `timeNanoseconds(t)` |
| Parameters and NULL | `stmt.getParameters(), {type: 'date', value: null}` |
| Cancellation | `await stmt.cancel(), await conn.cancel()` |
| Diagnostics | `e.sqlState, e.errno, e.position, e.columnNumber, e.parameterNumber` |

[Cancellation and connection reuse](/dbms/connect/concepts-common/#cancel90) · [Error
positions](/dbms/reference/error-codes/#sqlstate)

A time-series SQL query can report a tie error during execution or while fetching rows. Check `errno`, `sqlState` before the next request.
Error 2391 identifies a tie. SQLSTATE `21000` is shared with other errors.
[Compatibility with earlier servers](/dbms/reference/error-codes/#tie-conflict)

## Bind intervals and page sizes {#paging90}

**Handle errors during retrieval.** A later FETCH can fail after a successful initial response. Keep `await` and result processing inside `try...catch` until the query completes.
If retrieval fails after 1,000 rows, do not report that count as the total. Record the error code and message. Check already processed keys before retrying to prevent duplicates.

Pass integer page sizes. Floating-point binds `2.5` and `1.5` both round to 2. [Rounding and range errors](/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[Prepare sample data](/dbms/connect/concepts-common/#paging90)

Run on an open connection conn. The first result contains 2 and 3.

```javascript
const page = await conn.prepare(
    "SELECT ID FROM MB90_Q45S ORDER BY ID OFFSET ? ROWS FETCH NEXT ? ROWS ONLY"
);
try {
    const [rows] = await page.execute([1, 2]);
    console.log(rows.map(row => row.ID));
} finally {
    await page.close();
}

const span = await conn.prepare("SELECT ? * INTERVAL '1 minute' AS D");
try {
    const [rows] = await span.execute([90]);
    console.log(rows[0].D);
} finally {
    await span.close();
}
```

Remaining results · `01:30:00`

## Cancel a running query {#cancel-example}

{{< dbms_since "v9.0.0" >}}

Pass a long-running query as sql on a dedicated connection. This example requests cancellation after
200 ms. Use the original call to distinguish completion from cancellation. After error 3027, run
SELECT 1 on the same connection.

```javascript
async function run(conn, sql) {
    const stmt = await conn.prepare(sql);
    try {
        const result = stmt.execute([]).then(() => null, err => err);
        await new Promise(resolve => setTimeout(resolve, 200));
        try {
            await stmt.cancel();
        } finally {
            const err = await result;
            if (err && !String(err.message).includes("3027")) throw err;
            if (err) console.log(err.message);
        }
    } finally {
        await stmt.close();
    }
    const [rows] = await conn.query("SELECT 1 AS ok");
    console.log(rows[0]);
}
```

Both promises and callbacks are supported. Use `conn.cancel()` to target the current request on a
connection.

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[Sample ZIP and setup](/dbms/connect/stage-transfer/#run) · [node/transfer.js](/assets/dbms/stage/transfer/node/transfer.js)

Run in an async function with an `@machbase/ts-client` connection. Counts are bigint. Send Buffer chunks and cancel with `conn.cancel()`. The [TypeScript example](/assets/dbms/stage/transfer/node/transfer.ts) uses `conn.putFile(local, remote, callback)`.

```js
const db = conn.promise();
const sent = await db.putFile("sensor.csv", "@~/node.csv");
const received = await db.getFile("@~/node.csv", "node-copy.csv");
await db.putStream(input, "@~/node.bin");
await db.getStream("@~/node.bin", output);
```

Run the complete example from the extracted folder.

```bash
node node/transfer.js
npx tsc --target ES2020 --module commonjs --strict --skipLibCheck --outDir compiled node/transfer.ts
node compiled/transfer.js
```

[Transfer errors and recovery](/dbms/stage/transfer-errors/)
