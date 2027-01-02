---
type: dbms
title: SDK の機能別対応状況
description: サーバーとドライバーの組み合わせごとに、入力方式、結果メタデータ、トランザクション、新しいデータ型の対応条件を比較します。
nextstep: connect/data-input-load-export
weight: 30
toc: true
aliases:
  - /dbms/development-tools-integration/sdk-support-scope/
  - /dbms/development-tools-integration/support-scope-sdk/
  - /dbms/application-integration/support-scope-sdk/
  - /dbms/reference/support-scope-constraints/sdk/
  - /dbms-9.0/development-tools-integration/sdk-support-scope/
  - /dbms-9.0/development-tools-integration/support-scope-sdk/
  - /dbms-9.0/application-integration/support-scope-sdk/
  - /dbms-9.0/reference/support-scope-constraints/sdk/
---

**SDK の対応範囲**はサーバーとドライバーの組み合わせごとに利用できる機能を示します。通常の SQL が成功しても、配列のバインドや連続入力には別途対応が必要な場合があります。アプリが使う API と読み込んだドライバーを確認します。

{{< dbms_since >}}

## どの項目を確認するか {#which-columns-should-i-check}

| 必要な機能 | 参照する表 | 特に確認する点 |
|---|---|---|
| NULL 許容性と主キーの判定 | [結果列](#support-scope-sdk-nullable-metadata)、[キーとインデックス](#support-scope-sdk-primary-key-metadata) | スキーマと検索結果が異なる場合あり |
| 挿入直後に生成された ID | [単一行の ROWID](#support-scope-sdk-generated-rowid) | バッチと APPEND は別の扱い |
| 連続収集と配列入力 | [テーブル別の APPEND](#append-table-type-matrix) | SDK の種類・バージョンによって別途拡張を使用 |
| 複数の変更をまとめて確定 | [トランザクションとプリペアドステートメント](#support-scope-sdk-transaction-prepare-bind) | 同じ物理接続で実行 |
| ユーザー証明書または秘密鍵 | [AUTH KEY](#support-scope-sdk-auth-key) | サーバーへの登録とドライバーオプションの両方を確認 |

**表の見方** O は該当 API で対応、X は該当 API にその操作がないこと、△は個別の拡張や条件の確認が必要なことを示します。同じ名前の SDK でもバージョンやプロバイダーによって差があります。特に Go のネイティブ版は v1.8.4 の `machgo` API を指します。v2 の[database/sql と Appender](/ja/dbms/connect/go/)はインターフェースが異なるので別途確認します。

## 9.0 SDK の選択 {#choose-a-9-0-sdk}

{{< dbms_since "v9.0.0" >}}

サーバーと SDK の Native 4.0.5 対応を確認します。新しい型と取り消しに使う API は次のとおりです。

| SDK | TIME | NULL | 取り消し |
|---|---|---|---|
| [SQLCLI](/ja/dbms/connect/cli-odbc/) | SQL_C_MACHBASE_TIME_NS | SQL_NULL_DATA | SQLCancel |
| [JDBC](/ja/dbms/connect/jdbc/) | LocalTime | setNull | cancel |
| [Python](/ja/dbms/connect/python/) | NanoTime | TypedNull | cursor.cancel |
| [Node.js](/ja/dbms/connect/node-js-typescript/) | timeNanoseconds | type, value | stmt.cancel |
| [.NET](/ja/dbms/connect/net-connector/) | GetTimeNanoseconds | DBNull.Value | Cancel |

[Native SDK の転送 API](/ja/dbms/connect/stage-transfer/) · 対応する Standard サーバーとクライアントが必要です。CMI 4.0.5 だけでは判別できません。[ログイン時の確認とエラー](/ja/dbms/stage/transfer-errors/#support)

旧サーバーでは ODBC と JDBC は再ログインし、.NET は文を解放します。Python、Node.js、Go の明示的な取り消しは未対応エラーです。[Go](/ja/dbms/connect/go/) では
SupportsCancel を確認します。

<a id="support-scope-sdk-nullable-metadata"></a>

## NULL 許容性のメタデータ {#nullable-metadata}

Machbase は SELECT 結果列の NULL 許容性を `NO_NULLS`、`NULLABLE`、`UNKNOWN` で区別します。アプリケーションは `NULLABLE` と `UNKNOWN` の両方を NULL 処理の対象とします。

| SDK | 取得方法 |
|---|---|
| JDBC | `ResultSetMetaData.isNullable()` |
| Python | `cursor.description[i][6]` |
| Go ネイティブ | `api.Column.Nullability` |
| Go `database/sql` | `rows.ColumnTypes()` の各要素で `ColumnType.Nullable()` を呼び出す |
| Node.js | `ColumnMeta.nullable` |
| .NET | `GetSchemaTable()` の `AllowDBNull` |
| SQLCLI・ODBC | ディスクリプターの nullable 属性 |

式、集計、VIEW、JOIN の結果は `UNKNOWN` になる場合があります。直接の列のスキーマ制約と検索結果メタデータを同一と考えないでください。

<a id="support-scope-sdk-primary-key-metadata"></a>

## PRIMARY KEY メタデータ {#primary-key-metadata}

| SDK | 結果列 | テーブルカタログ |
|---|:---:|:---:|
| JDBC | O | `DatabaseMetaData.getPrimaryKeys()` |
| Python | O | カタログ SQL |
| Go ネイティブ | O | カタログ SQL |
| Go `database/sql` | 標準 API なし | カタログ SQL |
| Node.js | O | カタログ SQL |
| .NET | O | カタログ SQL |
| ODBC | 別の結果 API なし | `SQLPrimaryKeys()` |

式・集計・外部 JOIN の NULL 補完側は、元の列の PK 属性をそのまま伝達しない場合があります。

<a id="support-scope-sdk-generated-rowid"></a>

## INSERT 結果の ROWID {#rowid-from-an-insert}

Machbase 8.7.0 Standard Edition では、成功した単一の `INSERT ... VALUES` が対応 SDK に ROWID を提供できます。

| SDK・ツール | 確認方法 | 値がない場合 |
|---|---|---|
| machsql | `SHOW LAST ROWID` | `NULL` |
| Machbase SQLCLI | `SQLGetGeneratedRowID()` | `SQL_NO_DATA` |
| 標準 ODBC | 専用の標準 API なし | - |
| JDBC | `Statement.getGeneratedKeys()` | 空の `ResultSet` |
| Python | `cursor.lastrowid` | `None` |
| .NET | `MachCommand.RowId` | `null` |
| Go `database/sql` | `Result.LastInsertId()` | エラー |
| Go ネイティブ | 未対応 | - |
| Node.js | 実行結果の `rowId` | `undefined` |

バッチ、`executemany()`、Append、loader、`INSERT ... SELECT`、UPSERT は単一の ROWID を返しません。
SQL の意味とテーブルごとの制約は[ROWID](/ja/dbms/sql/rowid/)を参照してください。

<a id="support-scope-sdk-append"></a>
<a id="append-table-type-matrix"></a>

## テーブル別の Append API {#append-apis-by-table-type}

| API 経路 | LOG | TAG | LOOKUP | VOLATILE | TRANSACTION | 基準 |
|---|:---:|:---:|:---:|:---:|:---:|---|
| SQLCLI `SQLAppend*` extension | O | O | O | O | O | TRANSACTION は Standard |
| JDBC `MachStatement.executeAppend*` | O | O | O | O | O | ドライバー固有の API |
| Python 2.4 `append*` | O | O | O | O | O | Python API 2.4 を基準 |
| .NET `MachAppendWriter` | O | O | O | O | O | 使用するプロバイダーの APPEND 対応を確認 |
| Go v1.8.4 ネイティブ `Appender` | O | O | X | X | O | TRANSACTION は Standard |
| Go `database/sql` 標準 API | X | X | X | X | X | `sql.Conn.Raw()` 拡張はネイティブ仕様 |
| Node.js `appendBatch()` | O | △ | △ | △ | O | 実際のクライアントが対応するテーブルを確認 |
| Node.js `appendOpen()` | O | O | △ | △ | △ | ネイティブ入力とプリペアドステートメントによる代替処理を確認 |

TRANSACTION は Standard 専用です。SDK が APPEND に対応していても、標準 ODBC や Go の `database/sql` インターフェースから同じメソッドを直接呼べるとは限りません。各拡張 API の開始、入力、フラッシュ、クローズは同じ接続で行い、完了時に成功・失敗件数を確認してください。

### ARRAY と選択列 Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 の ARRAY のサポート範囲は次のとおりです。

| SDK | 密な ARRAY の検索・入力 | スパース ARRAY | 選択列 Append |
|---|:---:|:---:|:---:|
| SQLCLI・C++ | O | O | O |
| Machbase ODBC extension | O | O | O |
| JDBC | O | O | O |
| Python | O | O | O |
| Node.js | O | O | O |
| .NET full/legacy プロバイダー | O | O | O |
| Go | v2 拡張が必要 | v2 拡張が必要 | v2 拡張が必要 |

Machbase DBMS 8.7.0 以降と、ARRAY 機能を提供する SDK を組み合わせて使用します。配列内の要素位置は 0 から数えます。従来の全列を入力する API も引き続き使えます。Node.js ではプリペアドステートメントによる代替処理でも `SparseArray` を使用できます。

Go では列選択とスパース ARRAY の入力に対応した v2 ビルドが必要です。モジュール名だけで判断せず、[言語別の構文と制約](/ja/dbms/connect/data-input-load-export/array-append/)を実際のサーバーと SDK の組み合わせに照らし合わせてください。

<a id="support-scope-sdk-auth-key"></a>

## AUTH KEY {#auth-key}

| SDK・ツール | サポート |
|---|:---:|
| machsql, Machbase SQLCLI, ODBC, JDBC | O |
| Go ネイティブ、Go `database/sql` | O (neo-client v1.5.0+) |
| Python, Node.js, .NET | X |

鍵の生成・登録・交換は[AUTH KEY 認証](/ja/dbms/operations/security/authentication-auth-key/)、接続オプションは対応 SDK ページを参照してください。

<a id="support-scope-sdk-transaction-prepare-bind"></a>

## トランザクションとプリペアドステートメント {#transactions-and-prepared-statements}

プリペアドステートメント（Prepared Statement）は同じ SQL を再利用し、トランザクションは複数の変更をまとめて確定または取り消します。対応の有無は機能ごとに異なります。表のトランザクションは**Standard の TRANSACTION テーブルに対する DML**を基準にしています。

| SDK | トランザクションの処理 | プリペアドステートメントとパラメーター |
|---|---|---|
| JDBC | `setAutoCommit(false)`、`commit()`、`rollback()`。3.1.0 と対応サーバーで[セーブポイント](/ja/dbms/connect/jdbc/transaction-pooling/#savepoint)を使用 | `PreparedStatement`。名前指定はドライバー拡張 |
| Python DB-API | 2.5 の[明示的トランザクション](/ja/dbms/connect/python/#transaction)。2.4 は `begin()`、`commit()`、`rollback()` に非対応 | 2.4 以降の `cursor(prepared=True)`、名前付きバインド |
| Go v1 ネイティブ API | 同じ接続でトランザクション SQL を実行 | プリペアドステートメントと名前付きバインド |
| Go `database/sql` | `BeginTx` で取得した `*sql.Tx` | `PrepareContext`, `sql.Named` |
| .NET | 9.0 対応の 4.0-full プロバイダーと対応サーバーで[`BeginTransaction()`](/ja/dbms/connect/net-connector/#transaction)。旧版と制限版は個別に確認 | 9.0 対応プロバイダーの `Prepare()` と従来のリテラル変換方式を区別 |
| Node.js | 1.2.0 の `beginTransaction()`、`commit()`、`rollback()`。[未対応の旧バージョン](/ja/dbms/connect/node-js-typescript/#transaction)では同じ接続で SQL を直接実行 | `prepare()`、位置指定と名前指定のバインド |
| SQLCLI | 同じ接続で対応するトランザクション構文を実行 | `SQLPrepare` とパラメーターのバインド、名前指定の拡張 |
| ODBC | 使用するドライバーでのトランザクション処理を確認 | `SQLPrepare` と `SQLBindParameter` の位置指定バインド |

{{< dbms_since "v8.7.0" >}}
Standard の TAG UPDATE では、C/C++ SQLCLI、Go の `database/sql`、JDBC、Node.js、Python、.NET で NAME と BASETIME の条件値をバインドできます。ODBC では[使用するドライバー](/ja/dbms/connect/cli-odbc/)の `SQLBindParameter` の対応範囲を確認し、出現順にバインドしてください。[TAG UPDATE の条件](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)と[名前付きバインド](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

## インストール済み SDK のバージョン確認 {#check-the-installed-sdk-version}

| SDK | 照合する項目 |
|---|---|
| SQLCLI | インストール先のヘッダー、実際にリンクしたライブラリ、サーバーの Native プロトコルバージョン |
| JDBC | 読み込んだドライバーの `getDriverVersion()`。配布 JAR のファイル名とは別のバージョン体系 |
| Python | `machbaseAPI.__version__`。2.4 のプリペアドステートメントと 2.5 のトランザクション API を区別 |
| Node.js | インストールした `@machbase/ts-client` のバージョンと API。1.0.1 系では配布物により名前付きバインド、主キー、ROWID の対応が異なるため実際のメソッドを確認 |
| .NET | 統合コネクター、選択したプロバイダー、対象ランタイムを併せて確認。旧 Uni 8.0.55 の制限版 3.1.3・完全版 3.2.2 の例と 9.0 用の機能を区別 |
| Go | v1.8.4 の対応表と v2 拡張 API を区別。v1 の AUTH KEY は 1.5.0 以降、データベース選択は 1.8.3 以降 |

DBMS リリース、SDK パッケージ、Native プロトコルのバージョンはそれぞれ別です。新しい API を使う前に[実際のアプリから接続](/ja/dbms/connect/#sdk)し、必要な型と文を少量のサンプルで試してください。

<a id="sdk"></a>

## SDK リファレンス {#sdk-references}

| SDK | 詳細ドキュメント |
|---|---|
| Machbase SQLCLI・ODBC | [SQLCLI と ODBC](/ja/dbms/connect/cli-odbc/) |
| JDBC | [JDBC](/ja/dbms/connect/jdbc/) |
| Python | [Python](/ja/dbms/connect/python/) |
| Node.js / TypeScript | [Node.js / TypeScript](/ja/dbms/connect/node-js-typescript/) |
| .NET Connector | [.NET Connector](/ja/dbms/connect/net-connector/) |
| Go | [Go](/ja/dbms/connect/go/) |

## 型の互換性と精度 {#type-compatibility-and-precision}

{{< dbms_since "v9.0.0" >}}

4.0.4 以前は従来の BOOL と DATE、TIME の ISO 文字列を返し NULL を保持します。旧 SHORT バインドの BOOLEAN 入力は 0 と 1 のみです。新しい型の
APPEND には双方で 4.0.5 以上が必要です。

- SQLCLI では SQL_TIME_STRUCT の精度は秒まで、SQL_C_MACHBASE_TIME_NS は午前 0 時からのナノ秒数です。SQL_C_CHAR での論理値は 1 と 0 です。SQL_APPEND_TYPE_DATE(11) は DATETIME を表します。
- JDBC · CMD_DATE_TYPE (6) は従来の DATETIME です。新規コードは CMD_DATETIME_TYPE と CMD_DATEONLY_TYPE を区別します。
- .NET の TimeOnly と DateTime は小数部 7 桁までです。9 桁を取得するには GetTimeNanoseconds または GetString を使います。.NET 6 より前では午前 0 時の Unspecified DateTime と TimeSpan を使用します。

| TIMESTAMP WITHOUT TIME ZONE | API |
|---|---|
| SQLCLI | `SQL_TIMESTAMP_STRUCT.fraction` (ns) |
| JDBC | `setObject(i, localDateTime)`, `getObject(i, LocalDateTime.class)` |
| Python | `machbaseAPI.LocalTimestamp.parse(text)`, `nanosecond`, `isoformat_ns()` |
| Node.js | `localTimestamp` (ISO) |
| .NET | `DateTimeKind.Unspecified`, `GetString(i)` |
