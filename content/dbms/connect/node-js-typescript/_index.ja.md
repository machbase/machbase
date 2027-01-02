---
type: dbms
title: Node.js と TypeScript のクライアント
weight: 70
toc: true
description: Node.js サーバーで最初のクエリと TypeScript のプリペアドステートメントを実行し、バッチ入力やトランザクションの成否を確認します。
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/node-js-typescript/
  - /dbms/reference/sdk-api/node-js-typescript/
  - /dbms-9.0/development-tools-integration/node-js-typescript/
  - /dbms-9.0/reference/sdk-api/node-js-typescript/
---

{{< dbms_since >}}

**Node.js クライアント**は JavaScript や TypeScript から非同期で要求を送ります。照会中もほかの作業を進め、コールバックや `Promise` で結果を受け取ります。TypeScript では呼び出しと結果処理の型も実行前に確認できます。

センサー収集サーバーで `@machbase/ts-client` を使うと、別のネイティブモジュールを用意せずに Machbase Standard Edition に接続できます。検索アプリでは下の接続確認を終えてから[プリペアドステートメントで条件を変えて繰り返し検索](#prepare-reuse)します。収集アプリでは[一括送信](#append-log)と[セッションを開いたまま送信する方法](#append-tag)を比較してください。

## データを変更せずに接続を確認する {#first-query}

プログラムを実行するシェルで[共通の接続設定](/ja/dbms/connect/#common-connection-information)の `MACH_HOST`、`MACH_PORT`、`MACH_USER`、`MACHBASE_PASSWORD` を設定します。[パッケージのインストール](#installation)後に、そのまま Node.js で実行できる CommonJS の例です。DB 接続情報やこのコードはブラウザーに配布しないでください。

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

Standard サーバーでは `STANDARD` が 1 行表示されます。`MODULE_NOT_FOUND` の場合はプロジェクトのパッケージのインストール先を調べてください。`ECONNREFUSED` の場合はアプリ実行ホストから見たサーバーのアドレスとポートを確認します。

## 概要 {#overview}

| 操作 | 使用する呼び出し | 確認する値 |
|---|---|---|
| 現在の接続で検索 | `conn.query(sql)` | 分割代入で受け取る `[rows, fields]` |
| 値だけを変えて検索 | `conn.prepare(sql)` → `stmt.execute(values)` | 結果を読み取って `stmt.close()` |
| 1 バッチを入力 | `conn.appendBatch()` | 追加件数と失敗件数 |
| 連続入力 | `conn.appendOpen()` → `stream.append()` | `stream.close()` の応答と実際に保存された行 |
| 複数の変更をまとめて確定 | [トランザクション](#transaction) | 確定または取り消しの結果を確認してから接続を返す |

## マルチデータベース {#multiple-databases}

設定オブジェクトまたは URL の `database` に初期データベース名を指定します。最初の例の `createConnection` 設定に `database: 'FACTORY_A'` を追加し、`try` ブロックの中身を次のコードに置き換えてください。両方のデータベースにアクセスできるアカウントが必要です。

```typescript
const [before] = await conn.query('SELECT CURRENT_DATABASE()');
console.table(before);
await conn.execute('USE FACTORY_B');
const [after] = await conn.query('SELECT CURRENT_DATABASE()');
console.table(after);
```

結果には `FACTORY_A`、`FACTORY_B` の順に表示されます。現在のデータベースを調べる専用のプロパティがないため、作業中も `CURRENT_DATABASE()` で対象を確認します。

Appender とプリペアドステートメントは、open/prepare 時点のデータベースに固定されます。詳細は
[マルチデータベース運用ガイド](/ja/dbms/operations/admin/multi-database/#95-nodejs)を参照してください。

## インストール {#installation}

### 要件 {#requirements}

- Node.js 18 以降（LTS を推奨）
- 接続可能な Machbase サーバー（Standard Edition）

### npm からインストール {#install-from-npm}

プロジェクトディレクトリでパッケージマネージャーを 1 つ選んでインストールします。

```bash
npm install @machbase/ts-client
```

Yarn の場合は `yarn add @machbase/ts-client`、pnpm の場合は `pnpm add @machbase/ts-client` を実行します。

### オフラインインストール {#offline-installation}

サーバー用パッケージをファイルで受け取った場合は、コピーしたディレクトリで次のコマンドを実行します。ファイル名は 1.2.0 の例です。パッケージに含まれていない依存パッケージはオフラインキャッシュに準備します。

```bash
npm install --offline ./machbase-ts-client-1.2.0.tgz
```

### インストールの確認 {#verify-installation}

```bash
npm ls @machbase/ts-client
node -e "const { createConnection } = require('@machbase/ts-client'); console.log(typeof createConnection)"
```

最終行が `function` ならモジュールが見つかっています。[最初の接続例](#first-query)に戻り、サーバーまで接続できることを確認してください。Node.js サーバーから TCP で接続するため、ブラウザーの WebSocket クライアントとしては使えません。

以前の 1.0.1 では同じバージョン表記でも、名前付きバインド、NULL 許容性、主キー、ROWID、TRANSACTION に関する機能が配布物ごとに異なります。旧アプリを移行する場合は、使用中の配布物が必要な動作に対応するかを確認してください。以下のトランザクションメソッドは 1.2.0 を基準に説明します。

## クイックスタート {#quick-start}

TypeScript プロジェクトで次のファイルをコンパイルして実行します。環境変数は[最初の接続例](#first-query)と同じです。既存アプリ用に `MACH_PASS` を予備の変数として読み取れるようにしています。新しいコードで別名を使う必要はありません。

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

`?` に `5` をバインドしてテーブル名を最大 5 件取得します。テーブルがなければ空の結果で正常です。接続だけを調べるには[最初の例](#first-query)を使います。以下の API のコード例にある `await` は、この例と同様に接続を開く `async` 関数内で呼び出します。

## よくある問題 {#common-problems}

- **ECONNREFUSED** – サーバーの状態（`machadmin -e`）、ホストとポート、ファイアウォールでのリスナーポートの許可を確認します。デフォルトの SQL 接続ポートは 5656 です。
- **Authentication failed** – ユーザー・パスワードとアカウントの接続権限を確認してください。

## API リファレンス {#api-reference}

### 接続管理 {#connection-management}

#### createConnection(config) {#createconnectionconfig}

Machbase リスナーに接続し、データベースセッションを作成します。

| パラメーター | 型 | デフォルト値 | 説明 |
|-----------|------|---------|-------------|
| `host` | 文字列 | `127.0.0.1` | Machbase サーバーの IP またはホスト名 |
| `port` | number | `5656` | リスナーポート |
| `user` | 文字列 | – | データベースユーザー（デフォルト `SYS`） |
| `password` | 文字列 | – | パスワード（デフォルト `MANAGER`） |
| `database` | 文字列 | `data` | データベース名 |
| `clientId` | 文字列 | `NPM` | サーバーログに表示するクライアント ID |
| `showHiddenColumns` | boolean | `false` | メタデータに非表示列を含めるか |
| `timezone` | 文字列 | 空 | 任意のタイムゾーン識別子 |
| `connectTimeout` | number | 5000 | ソケット接続タイムアウト（ms） |
| `queryTimeout` | number | 60000 | コマンドごとのタイムアウト（ms） |

```javascript
const conn = createConnection({
  host: process.env.MACH_HOST,
  port: Number(process.env.MACH_PORT),
  user: process.env.MACH_USER,
  password: process.env.MACHBASE_PASSWORD,
});
await conn.connect();
```

ソケット接続失敗、認証エラー、ハンドシェイク応答の異常時は Promise が reject されます。

#### connect() {#connect}

サーバーとの接続を開きます。

```javascript
await conn.connect();
```

#### end() {#end}

ソケット接続を終了します。`end()` の後に追加操作を試みるとエラーになります。

```javascript
await conn.end();
```

### SQL の実行 {#execute-sql}

#### execute(sql, values?) {#executesql-values}

結果セットを返さない場合もあるコマンドを実行します。DDL（`CREATE`、`ALTER`、`DROP`）や
DML（`INSERT`、`UPDATE`、`DELETE`）に使用してください。

```javascript
const [create] = await conn.execute('CREATE TRANSACTION TABLE demo (ID INTEGER, NAME VARCHAR(32))');
console.log('Rows affected:', create.affectedRows); // -> 0 for DDL

await conn.execute('BEGIN');
const [insert] = await conn.execute("INSERT INTO demo VALUES (1, 'alpha')");
console.log('Rows affected:', insert.affectedRows); // -> 1
await conn.execute('COMMIT');
```

Standard Edition で単一の `INSERT ... VALUES` が成功すると、実行結果の `rowId` に ROWID が含まれます。
64 ビット精度を保持するため、`number` ではなく `bigint` で処理します。

```javascript
const [result] = await conn.execute(
  'INSERT INTO sensor_log(message) VALUES(?)',
  ['started']
);

if (result.rowId !== undefined) {
  const rowId = result.rowId; // bigint
}
```

ROWID がない実行では `rowId` は `undefined` です。バッチ、Append、`INSERT ... SELECT`、UPSERT の違いは[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

#### query(sql, values?) {#querysql-values}

行を返すクエリを実行します。戻り値は `[rows, fields]` 形式の 2 要素タプルです。

```javascript
const [rows, fields] = await conn.query('SELECT ID, NAME FROM demo ORDER BY ID');
console.table(rows);
```

#### Named Bind Parameter {#named-bind-parameter}

`execute()`、`query()`、プリペアドステートメントの `execute()` では、配列が位置指定入力、通常のオブジェクトが名前付き入力です。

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

プリペアドステートメントでもオブジェクトを渡します。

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

オブジェクトのキーは先頭のコロンなしで指定し、大文字・小文字を区別します。同名の繰り返しには同じ値が適用されます。オブジェクト入力と `?` の併用、必須キーの欠落、SQL にないキーの指定はエラーになります。

| エラーコード | 状況 |
|---|---|
| `ERR_MACHBASE_BIND_MISSING` | 必須の名前が欠けている |
| `ERR_MACHBASE_BIND_EXTRA` | SQL にない名前を指定した |
| `ERR_MACHBASE_BIND_MIXED` | 名前付きと匿名プレースホルダーを混用した |
| `ERR_MACHBASE_NAMED_BIND_UNSUPPORTED` | サーバーが名前付きバインディングをサポートしない |

`fields` の各 `ColumnMeta` オブジェクトは `nullable` プロパティを提供します。

```typescript
import { ColumnNullable } from '@machbase/ts-client';

const [rows, fields] = await conn.query(
  'SELECT ID, NAME, ID + 1 AS EXPR_VALUE FROM demo ORDER BY ID'
);

for (const field of fields) {
  if (field.nullable === ColumnNullable.NoNulls) {
    console.log(field.name, 'NO_NULLS');
  } else {
    console.log(field.name, 'NULLの処理が必要です');
  }
}
```

| 列挙値 | 数値 | 意味 |
|--------|:------:|------|
| `ColumnNullable.NoNulls` | `0` | NULL にならない |
| `ColumnNullable.Nullable` | `1` | NULL になり得る |
| `ColumnNullable.Unknown` | `2` | 判定不能 |

`ColumnNullable.Unknown` は `NOT NULL` を意味しません。NULL が発生し得るものとして処理します。
SQL 結果の判定規則は
[NULL 許容性メタデータのサポート範囲](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)を参照してください。

Machbase SQL では `''` は SQL `NULL` なので、`field.nullable` は `ColumnNullable.Nullable` で、結果行の値は JavaScript の `null` です。一方、`''''` は一重引用符 1 文字なので、`ColumnNullable.NoNulls` と文字列値 `'` を返します。

### SELECT 結果の PRIMARY KEY メタデータ {#primary-key-metadata-in-select-results}

Machbase 8.7.0 サーバーと対応 SDK を使用すると、`query()` または `execute()` が返す `fields` 配列の
`isPrimaryKey` で、直接の列が PRIMARY KEY か確認できます。

```ts
const [rows, fields] = await conn.query(
  'SELECT ID, VALUE, ID + 1 AS ID_EXPR FROM T_PK'
);
for (const field of fields) {
  console.log(field.name, field.isPrimaryKey);
}
```

式・集計式・外部結合の NULL 補完側の列は `false` です。旧バージョンのサーバーまたは SDK では PK フラグが提供されない場合があります。

### プリペアドステートメントの使用 {#use-prepared-statements}

#### prepare(sql) {#preparesql}

サーバーにプリペアドステートメントを作成します。

```javascript
const stmt = await conn.prepare('SELECT NAME FROM demo WHERE ID = ?');
try {
  const [rows] = await stmt.execute([1]);
  console.log(rows); // -> [ { NAME: 'alpha' } ]
} finally {
  await stmt.close();
}
```

返されたオブジェクトは次のメソッドを提供します。

- `execute(parameters?)` – 文を実行し、`[rowsOrPacket, fields]` を返します。
- `getColumns()` – 列メタデータのキャッシュを返します。
- `getLastMessage()` – 最新のサーバーメッセージを確認します。
- `getStatementId()` – 内部の Statement ID を取得します。
- `close()` – サーバーリソースを解放します。複数回呼び出しても安全です。

`getColumns()` が返す `ColumnMeta` にも同じ `nullable` 値が含まれます。

```typescript
const stmt = await conn.prepare('SELECT ID, NAME FROM demo WHERE ID = ?');
for (const column of stmt.getColumns()) {
  console.log(column.name, ColumnNullable[column.nullable]);
}
```

#### Prepared Statement Examples {#prepared-statement-examples}

**Prepared SELECT の再利用**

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

**型指定引数と NULL 処理**

```javascript
await update.execute([
  { value: null, type: 'varchar' },
  { value: new Date(), type: 'varchar' },
  { value: 'sensor-200', type: 'varchar' },
]);
```

クライアント 1.2.0 のソースプロジェクトでは、`npm run build` の後に TypeScript の例を `dist/examples-ts/` で確認できます。以前の配布物では `dist/examples/` を使うものもあります。サンプルのヘルパーは `MACHBASE_EXAMPLE_*`、`MACHBASE_SMOKE_*`、ローカルの既定接続情報（`SYS/MANAGER@127.0.0.1`）の順に値を探します。実際のアプリの接続設定と区別してください。

### Append API {#append-api}

#### appendBatch(table, columns, rows, options?) {#appendbatchtable-columns-rows-options}

`appendBatch()` で**LOG テーブル**に複数行を追加します。ユーザーに見える列だけを渡せます。
LOG テーブルには `_arrival_time` と `_rid` が自動的に含まれます。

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

サポートする列の型は `int32`、`int64`、`float64`、`varchar` です。

- `rows` は値配列、または `{ values, arrivalTime }` オブジェクトの配列を受け取れます。
  `null` は Machbase のセンチネル値に自動エンコードされます。
- `options` は `arrivalTime`（デフォルト 1 つ）または `arrivalTimes`（行別の配列）を指定できます。
- エポックナノ秒を直接計算する際は、先に `bigint` へ変換します。`number` の乗算は安全な整数範囲を超えます。

戻り値は `{ table, rowsAppended, rowsFailed, message }` 形式です。

> **ヒント** 「column count does not match」というエラーが出たら、対象が LOG テーブルか、列の順序がスキーマと一致しているかを確認してください。TAG テーブルには `appendOpen()` を使います。

#### appendOpen(table, columns, options?) {#appendopentable-columns-options}

軽量な Append セッションを開きます。デフォルトではネイティブの APPEND open/data/close フローを使用し、成功したネイティブ書き込みはチャンクごとの応答を返しません。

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

ネイティブ Append を無効化し、プリペアドステートメント方式に固定するには `MACHBASE_NATIVE_APPEND=0` を設定してください。サーバーが特定テーブルタイプやセッションでネイティブ Append をサポートしない場合は、ファサードが自動的にプリペアドステートメント方式へフォールバックします。

TAG テーブルの `DATETIME` 列には `Date` オブジェクトまたは `bigint` のエポック値を渡してください。

スパース ARRAY は `appendOpen()` の ARRAY 値として渡せます。現在の `@machbase/ts-client` は `columns` 引数が必須のため、行全体を入力する場合もテーブルの入力列を順番に定義します。`appendOpen(table)` や空の列リストによる自動推論はサポートしません。以下の例の `ID`、`A` がテーブルの全入力列なら全行入力です。
ARRAY 内の入力位置は各行の `SparseArray` が決めます。

接続、4 行の入力、Close、検索の一連の流れは[全列を定義する例](/ja/dbms/connect/data-input-load-export/array-append/#node-full-columns)を参照してください。

Machbase DBMS 8.7.0 の選択列 Append では、`name` に通常の列または `ARRAY_COLUMN[position]` を指定します。行ごとに異なる位置を入力する場合は、`SparseArray` を配列全体の対象に渡します。要素位置を指定した対象と `SparseArray.set()` の位置は 0 始まりです。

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

`MACHBASE_NATIVE_APPEND=0` でプリペアドステートメントによる代替処理に固定した場合も、`SparseArray` を ARRAY 互換値として処理します。全体例と NULL の区別は
[Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

#### Append ストリームの append(rows) {#appendrows-on-an-append-stream}

開いている Append ストリームへ 1 行以上を送信します。

```javascript
const frames = await stream.append([
  ['S-001', new Date(), 1.0],
  ['S-002', new Date(Date.now() + 1), 2.0],
]);
console.log('frames sent:', frames);
```

ネイティブモードではスループットを最大化するため成功応答を省略し、エラー時だけ失敗パケットを返します。

### Helper Methods {#helper-methods}

#### ping() {#ping}

`SELECT 1 FROM V$TABLES` で接続状態を確認します。

```javascript
await conn.ping();
```

#### promise() {#promise}

使い慣れた `.promise()` 形式のラッパーを提供します。

```javascript
const p = conn.promise();
await p.ping();
const [rows] = await p.query('SELECT NAME FROM V$TABLES ORDER BY NAME LIMIT ?', [5]);
```

#### escape, escapeId, format {#escape-escapeid-format}

SQL 文字列を安全に組み立てるユーティリティです。

```javascript
const safeName = conn.escapeId('table_name');
const safeValue = conn.escape('user input');
```

## テストと診断 {#testing-and-diagnosis}

### スクリプト {#scripts}

次のスクリプトは**クライアントのソースプロジェクト**に含まれます。npm パッケージを導入した通常のアプリでは、上の最初のクエリで接続を確認できます。統合テストはテーブルを作成してデータを入力するので、専用の実習サーバーでだけ実行してください。

- `npm run build` – TypeScript のコンパイル
- `npm run lint` – `src/` に ESLint を実行
- `npm run smoke` – 任意のスモークテスト（環境変数がなければ省略）
- `npm test` – 統合テストスイート（実サーバーが必要）
  1. LOG テーブルを作成
  2. サンプルデータの INSERT/SELECT
  3. 位置指定バインディングのプリペアドステートメントを実演
  4. Append 負荷テスト（デフォルト 5 バッチ x 200 行）と件数検証
  5. TRANSACTION テーブルで直接 SQL の `BEGIN`/`ROLLBACK`/`COMMIT` の動作を確認
  6. Machbase ファサードと `UPDATE` 制限の動作を検証

旧バージョンの統合テストの出力例です。作成されるテーブル名や集計結果は環境によって異なります。

```text
TRANSACTION transaction commit returned 1 row.
machbase-facade-basic callback query returned 3 rows.
machbase-facade-update-log-fails message: UPDATE is not supported for LOG tables.
append-batch progress: batch 4/5 { table: 'TS_CLIENT_IT_...', rowsAppended: 200, rowsFailed: 0 }
append-batch final count: 1004
```

## チュートリアル {#tutorials}

以下の 4 つの書き込み実習には、空の実習用 DB とテーブル作成権限が必要です。それぞれの例では自分で作成した一時名のテーブルだけを削除します。ファイルは CommonJS で実行してください。プロジェクトが `"type": "module"` の場合は拡張子を `.cjs` にします。

### クイックスタート（LOG テーブル） {#quick-start-log-table}

`ID=1`、`NAME=A`、`VALUE=0.5` の行を確認します。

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

### プリペアドステートメントの再利用 {#prepare-reuse}

一度準備したステートメントに ID を変えて渡します。順に `1 N1`、`2 N2`、`3 N3` が表示されます。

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

### LOG テーブルのバッチ Append {#append-log}

2 行をまとめて送信します。`rowsFailed` が 0 であることを確認してから、保存された行が 2 件あるか実際に数えます。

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

### TAG テーブルのストリーミング Append {#append-tag}

`T-0001` と `T-0002` の測定値を同じセッションで送ります。セッションを閉じた後に `count 2` を確認します。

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

> ネイティブモードはデフォルトで有効です。無効にするには `MACHBASE_NATIVE_APPEND=0` を設定します。有効な場合はチャンクごとの成功応答を省略し、エラーが発生した場合だけ失敗応答を返します。

### Promise ラッパーと Ping {#promise-wrapper-and-ping}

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

## 動作特性と制限 {#behavior-and-limitations}

### トランザクション {#transaction}

クライアント 1.2.0 は `beginTransaction()`、`commit()`、`rollback()` を Promise とコールバックの両方で提供します。`orders` は TRANSACTION テーブルで `order_id=1001` の注文があるとします。開いている `conn` に他の要求を挟まず、以下のコードを実行します。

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

これらのメソッドが未実装の旧バージョンでは、同じ接続で SQL を直接実行します。2 つの例のどちらか一方だけを選択してください。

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

最後に注文の `status` が `DONE` かを確認します。コミット中に接続が切れると反映されたかどうかが分かりません。新しい接続で確認してから再処理するかを決めてください。LOG と TAG の入力規則、DDL の先行コミットは[トランザクションの範囲](/ja/dbms/tables/transaction/transaction/)を参照してください。

### 結果バッファリングとページネーション {#result-buffering-and-pagination}

ラッパーの `query` は結果セット全体をバッファリングしてから返します。大きなテーブルでは
`ORDER BY … LIMIT` クエリや主キー範囲を使用して、直接ページ分割してください。

### パラメーターバインディング {#parameter-binding}

配列入力は位置指定プレースホルダー `?` に、オブジェクト入力は `:name` にバインドします。サポートする型は `int32`、`int64`、`float64`、`varchar` などの汎用スカラー型です。
`null` を渡す場合は型も明示してください。

```javascript
{ value: null, type: 'varchar' }
```

名前の規則と最大パラメーター数は
[名前付きバインドパラメーターの構文](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

### Append API {#append-api-1}

LOG テーブルには `appendBatch`、段階的な入力には `appendOpen`/`append` を使用します。特定のテーブルタイプ（例 TAG テーブル）でこの入力方式が未対応の場合は、プリペアドステートメントの繰り返し方式に自動置換されます。本番ではデータをチャンクに分け、`rowsFailed` を確認します。

### エラー処理 {#error-handling}

エラーは標準の `Error` オブジェクト（ラッパー使用時は `QueryError`）で通知されます。診断には
`error.message` または `QueryError` の `code`、`sql` フィールドを確認してください。統合テストでは、存在しないテーブルの検索と未対応の `UPDATE` を意図的に実行し、エラーメッセージが十分に説明的か確認します。

### テーブルタイプ別の SQL の注意事項 {#sql-considerations-by-table-type}

- **LOG テーブル**は `UPDATE` をサポートしません。
- **TAG テーブル**のデータ UPDATE は Standard Edition のみでサポートします。タグ選択条件と BASETIME 条件が必要で、タグ名・時間軸・メタデータ列はデータ UPDATE の SET 対象にできません。
  SET の右辺で既存行の列を参照できません。
- **VOLATILE テーブル**の UPDATE/DELETE は主キー条件を使用します。**LOOKUP テーブル**は主キー条件と一般条件式の両方をサポートし、単一行の変更には主キー条件が効率的です。

## ベストプラクティス {#best-practices}

1. **接続を必ず閉じる**ために `try...finally` を使って `conn.end()` を実行します。
2. **プリペアドステートメントを再利用**し、一度の準備で複数回実行すると処理効率が向上します。
3. 大量のデータを取り込む場合は、単一行 INSERT の繰り返しを避け、`appendBatch` や `appendOpen` で**一括入力**します。
4. **エラー処理**には `try...catch` を使い、データベース操作のエラーを適切に記録します。
5. 本番環境では**接続プールを使用**し、同時リクエストを安定して処理できるようにします。
6. **クエリをパラメーター化**し、`?` プレースホルダーに値をバインドします。これにより、文字列連結による SQL インジェクションを防げます。

## VECTOR の値とバインディング {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

VECTOR の native バインディングには、DBMS 9.0 Standard サーバーと CMI 4.0.5 をサポートする SDK が必要です。
SQL ARRAY と VECTOR は別の型であり、同じ数値配列だからといって同じ転送形式を使うわけではありません。旧来のサーバーが native VECTOR をサポートしていると想定しないでください。

| 項目 | 仕様 |
|---|---|
| 入力 | VECTOR 対象の Vector と number[]、Float32Array、Float64Array |
| 検索 | コールバック、Promise、プリペアドステートメントの各 API で Vector。SQL NULL は null |
| 配列の複製 | Vector の生成時に入力を複製し、toArray() は独立した Float32Array を返す |
| 値の検証 | 空のベクトル、NULL 要素、次元の超過、NaN/Infinity を拒否 |

固定次元で短く、空でない入力は 0 で埋めます。
`{type:'vector',value:...}` の明示的なバインディングでも、サーバーの VECTOR 対象のメタデータが必要です。
`SELECT ?` や scalar の対象はベクトルを拒否します。APPEND でも次元を検証します。
SDK が native VECTOR を自動的に JSON 変換の経路へ切り替えることはありません。

native VECTOR をサポートしないクライアントでは、数値 JSON を `TO_VECTOR(?,n)` で変換し
`VECTOR_TO_JSON(V)` で読む明示的な経路を使用できます。この方法でも VECTOR をサポートするサーバーが必要です。

[言語別の実行例](/ja/dbms/ai-search/application-integration/)と
[VECTOR 型](/ja/dbms/sql/types/vector/)を併せて参照してください。

## 型、取り消しと診断 {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

左から BOOLEAN、DATE、TIME、TIMESTAMP WITHOUT TIME ZONE の順です。

| 操作 | API と値 |
|---|---|
| 型 | `boolean, YYYY-MM-DD, HH:mm:ss.fffffffff, localTimestamp` |
| ナノ秒の取得 | `timeNanoseconds(t)` |
| 入力型と NULL | `stmt.getParameters(), {type: 'date', value: null}` |
| 取り消し | `await stmt.cancel(), await conn.cancel()` |
| 診断 | `e.sqlState, e.errno, e.position, e.columnNumber, e.parameterNumber` |

[取り消し結果と接続の再利用](/ja/dbms/connect/concepts-common/#cancel90) · [エラー位置](/ja/dbms/reference/error-codes/#sqlstate)

時系列 SQL では、実行中にも行の取得中にも同順位エラーが発生する場合があります。次の要求前に `errno`, `sqlState` を確認します。エラー番号 2391 で同順位を判別します。SQLSTATE `21000`
は他のエラーにも使われます。[旧サーバーとの互換性](/ja/dbms/reference/error-codes/#tie-conflict)

## 期間とページ件数のバインド {#paging90}

**結果受信中のエラー**にも対応します。最初の応答が成功しても以降の FETCH が失敗する場合があります。取得完了まで `await` と結果処理を `try...catch` に含めます。
たとえば 1,000 行の受信後に失敗した場合、その件数を総件数として扱わないでください。コードとメッセージを記録し、再試行前に処理済みのキーを確認して重複を防ぎます。

行数には整数を渡します。浮動小数点のバインド値 `2.5` と `1.5` はどちらも 2 になります。[丸めと範囲エラー](/ja/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[実習データの準備](/ja/dbms/connect/concepts-common/#paging90)

接続済みの conn で実行します。最初の結果は 2 と 3 です。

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

残りの結果 · `01:30:00`

## 実行中の検索の取り消し {#cancel-example}

{{< dbms_since "v9.0.0" >}}

実習専用接続で時間のかかる検索文を sql として渡します。200 ミリ秒後に取り消しを要求し、元の実行結果で完了と取り消しを区別します。3027 を確認後に同じ接続で SELECT 1 を実行します。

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

Promise とコールバックの両方が使えます。接続で現在実行中の要求には `conn.cancel()` を使います。

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[サンプル ZIP と設定](/ja/dbms/connect/stage-transfer/#run) · [node/transfer.js](/assets/dbms/stage/transfer/node/transfer.js)

`@machbase/ts-client` の接続で async 関数内から実行します。転送量は bigint です。Buffer を渡し `conn.cancel()` で中断します。[TypeScript 例](/assets/dbms/stage/transfer/node/transfer.ts)は `conn.putFile(local, remote, callback)` を使います。

```js
const db = conn.promise();
const sent = await db.putFile("sensor.csv", "@~/node.csv");
const received = await db.getFile("@~/node.csv", "node-copy.csv");
await db.putStream(input, "@~/node.bin");
await db.getStream("@~/node.bin", output);
```

展開先のフォルダーで実行します。

```bash
node node/transfer.js
npx tsc --target ES2020 --module commonjs --strict --skipLibCheck --outDir compiled node/transfer.ts
node compiled/transfer.js
```

[転送失敗と復旧](/ja/dbms/stage/transfer-errors/)
