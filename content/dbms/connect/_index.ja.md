---
type: dbms
title: アプリケーション開発と連携
weight: 110
toc: true
description: 使い慣れた言語で 1 行読み取って接続を確認し、データの取り込みと検索に合った API を選びます。
nextstep: connect/selection-integration-method
aliases:
  - /dbms/development-tools-integration/
  - /dbms/reference/sdk-api/
  - /dbms/application-integration/
  - /dbms-9.0/development-tools-integration/
  - /dbms-9.0/reference/sdk-api/
  - /dbms-9.0/application-integration/
---

**データベース連携**は、収集プログラムや Web サービスがデータを送り、結果を受け取って利用できるようにすることです。要求を送る側が**クライアント**、権限を確認して実行する側が Machbase DBMS **サーバー**です。

**ドライバー**は各言語の API 呼び出しをサーバーとやり取りするメッセージに変換し、照会結果を行と列で返します。**SDK**（ソフトウェア開発キット）はドライバーや入力・照会に必要な開発用の機能を提供します。

**接続**は要求と応答をやり取りする経路です。サーバーはログインした利用者や選択した DB を**セッション**に保持します。複数の変更を一緒に確定するトランザクションでは最初から最後まで同じ接続を使います。

{{< dbms-figure "client-request" >}}

{{< dbms_since >}}

**テーブルを作成せずに接続を確認する**には、次の一覧から言語を選びます。どの例でも `V$VERSION` から接続先のエディションを 1 行読み取ります。同じエディションのサーバーやデータベースが複数ある場合は、アドレスとポートを照合し、同じ接続で `SELECT CURRENT_DATABASE()` を実行して操作対象も確認してください。

## 言語別の最初のクエリ {#sdk}

{{< dbms-cards >}}
connect/python|Python|DB-API のカーソルで 1 行読み取り、接続を閉じる
connect/jdbc|Java と JDBC|JAR の設定、ドライバーの確認、ResultSet の処理
connect/node-js-typescript|Node.js と TypeScript|Node から接続し、結果行とメタデータを区別する
connect/go|Go|database/sql の接続プールと個別の接続を使う
connect/cli-odbc|C/C++ と ODBC|SQLCLI ヘッダーの準備、ライブラリのリンク、1 行目の取得
connect/net-connector|.NET|.NET 8 のコンソールから統合コネクターで検索する
{{< /dbms-cards >}}

## 共通の接続情報 {#common-connection-information}

| 設定項目 | 最初の接続で使う例 | 実際の環境で確認する値 |
|---|---|---|
| `MACH_HOST` | `127.0.0.1` | アプリとサーバーが同じマシンで動作するか確認します。リモートの場合は実際のサーバーのアドレス、Cluster の場合は Broker のアドレスを指定します。|
| `MACH_PORT` | `5656` | SQL 要求を受け付けるポートです。DB サーバーの `PORT_NO` と `MACHBASE_PORT_NO` を確認します。|
| `MACH_USER` | `SYS` | インストール直後の隔離された実習環境で使うアカウントの例です。アプリには必要な[接続・参照権限](/ja/dbms/operations/security/)を付与した専用アカウントを使います。|
| `MACHBASE_PASSWORD` | 入力を求められたら指定 | そのユーザーのパスワードです。実習用アカウントの初期パスワードは `MANAGER` です。|

上記は最初のクエリの実行例で読み取る環境変数です。SDK が自動的に同じ名前の変数を参照するわけではありません。Bash では**プログラムを実行するターミナル**で次のように設定します。

```bash
export MACH_HOST=127.0.0.1
export MACH_PORT=5656
export MACH_USER=SYS
read -r -s -p 'Machbase password: ' MACHBASE_PASSWORD
printf '\n'
export MACHBASE_PASSWORD
```

パスワードをソース、コマンド履歴、エラーログに残さないでください。確認後、実習に使ったシェルで `unset MACHBASE_PASSWORD` を実行します。本番アプリには環境に応じたシークレット管理の仕組みから渡します。

[Python の入門実習](/ja/dbms/getting-started/first-python/)では `MB_HOST`、`MB_PORT`、`MB_USER` を読み取り、実行時にパスワードを入力します。このページの SDK 実習に移るときは、同じ接続先を使えるように、上記の変数に同じアドレス、ポート、アカウントを設定してください。

## 読む順序 {#where-to-start}

| 目的 | 最初の手順 | 結果の確認方法 |
|---|---|---|
| サーバーの準備 | [インストールと接続の確認](/ja/dbms/operations/install/validation-checklist/) | アプリを実行するマシンから `machsql` で接続先を確認 |
| 読み取り専用ダッシュボード | [最初の Python プログラム](/ja/dbms/getting-started/first-python/) | タグごとの測定件数、最小値、最大値を照合 |
| しきい値を変えて繰り返し検索 | [プリペアドステートメントとパラメーター](/ja/dbms/connect/concepts-common/#bind90) | 型、NULL、タイムゾーンの扱いを確認 |
| 収集プログラムからの連続入力 | [入力方式](/ja/dbms/ingestion/)、[Append 対応表](/ja/dbms/connect/sdk-support-scope/#append-table-type-matrix) | フラッシュとクローズ後、成功・失敗件数を保存行と照合 |
| ファイルから選択した行を取り込む | [検証と再処理](/ja/dbms/ingestion/validate-load/) | 同じ物理接続で入力件数と拒否件数を確認 |
| 一連の変更をまとめて確定または取り消し | [トランザクション](/ja/dbms/connect/concepts-common/#transaction) | 同じ接続で処理し、実際に確定した行を確認 |
| API の対応機能を比較 | [連携方法の選び方](/ja/dbms/connect/selection-integration-method/) | サーバーとクライアントの組み合わせごとに機能を照合 |

## SDK 別リファレンス {#sdk-references}

以下のリンクから各言語の**接続だけを確認する例**へ直接移動できます。

| 環境 | 参照先 |
|---|---|
| C/C++ ネイティブまたは ODBC | [SQLCLI](/ja/dbms/connect/cli-odbc/#first-query) |
| Java・Spring | [JDBC](/ja/dbms/connect/jdbc/#first-query)、[接続プール](/ja/dbms/connect/jdbc/transaction-pooling/) |
| Python | [Python DB-API](/ja/dbms/connect/python/#first-query) |
| Node.js と TypeScript | [TypeScript クライアント](/ja/dbms/connect/node-js-typescript/#first-query) |
| C#・VB.NET | [.NET Connector](/ja/dbms/connect/net-connector/#first-query) |
| Go | [neo-client と database/sql](/ja/dbms/connect/go/#first-query) |

## 機能別の対応範囲 {#support-by-feature}

<a id="support-scope-sdk-nullable-metadata"></a>
<a id="support-scope-sdk-primary-key-metadata"></a>
<a id="support-scope-sdk-generated-rowid"></a>
<a id="support-scope-sdk-append"></a>
<a id="support-scope-sdk-auth-key"></a>
<a id="support-scope-sdk-transaction-prepare-bind"></a>

- 結果に NULL が含まれる可能性や、キーの属性を取得できるかどうかは[メタデータの対応範囲](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)で確認します。
- 1 行を挿入した後は、[ROWID](/ja/dbms/sql/rowid/)の規則と各 SDK が返す値を区別してください。
- {{< dbms_since "v8.7.0" >}} 配列の特定の位置だけを入力するには[スパース ARRAY と Append の列指定](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。
- 認証方式は[AUTH KEY の対応表](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-auth-key)で確認します。

## ファイルの取り込みと出力の結果を扱う {#dfe--copy}

{{< dbms_since "v9.0.0" >}}

| Standard Edition で実行した文 | アプリで読み取る値 |
|---|---|
| `VALIDATE COPY`, `VALIDATE INSERT ... SELECT` | 要約結果を 1 行読み取り、結果を閉じます。保存された行は 0 件です。|
| `COPY FROM FILE`, `INSERT ... SELECT` | 処理された行数を確認します。`ON ERROR IGNORE` で取り込んだ場合は接続を返す前に診断ビューを確認します。|
| `COPY TO FILE` | 処理された行数を読み取ります。出力内容は別の `SELECT ... FROM READ(...)` で確認します。 |

[Native SDK の転送 API](/ja/dbms/connect/stage-transfer/) · 対応する Standard サーバーとクライアントが必要です。CMI 4.0.5 だけでは判別できません。[ログイン時の確認とエラー](/ja/dbms/stage/transfer-errors/#support)

[入力と出力の API](/ja/dbms/connect/data-input-load-export/)・[検証結果の読み取り](/ja/dbms/files/read/clients/#validate-client)・[COPY TO FILE の実行](/ja/dbms/files/export/clients/)

## DB HTTP/REST {#db-httprest}

{{< dbms_version_status "unsupported" "v8.7.0" >}}
8.5 のサーバーでは、既定のポート 5657 の `/machbase` と `/machiot` で SQL と Append の要求を受け付けていました。これらの呼び出しは、対応 SDK を使うバックエンドに移行してください。Coordinator 管理用の `/admin/` は引き続き利用できます。HTTP や MQTT を使う場合は[Machbase Neo](/ja/neo/)の API と対象バージョンを確認してください。

[8.5 からの移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)
