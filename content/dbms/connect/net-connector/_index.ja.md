---
type: dbms
title: .NET 統合コネクターと ADO.NET
weight: 80
toc: true
description: .NET 8 の統合コネクターで読み取り専用の接続テストを行い、プリペアドステートメント、トランザクション、Append API に合ったプロトコルを選びます。
nextstep: connect/data-input-load-export
aliases:
  - /dbms/development-tools-integration/net-connector/
  - /dbms/reference/sdk-api/net-connector/
  - /dbms-9.0/development-tools-integration/net-connector/
  - /dbms-9.0/reference/sdk-api/net-connector/
---

{{< dbms_since >}}

**ADO.NET** は .NET のデータベース接続、コマンド、結果の読み取りに共通のインターフェースを提供します。Machbase コネクターはそのプロバイダーです。例えば機器一覧を表示するには接続を開き、コマンドを実行してデータリーダーから順に読みます。

収集サービスの実行環境と DBMS が提供する機能に合うコネクターを選んでください。`UniMachNetConnector` は接続文字列の `PROTOCOL` に従って実際のプロバイダーを選びます。.NET、コネクター配布版、DBMS のバージョンはそれぞれ確認します。

| 必要な作業 | 選択と確認事項 |
|---|---|
| 最初の接続と検索 | [対象フレームワーク用の DLL をインストール](#install)し、`4.0-full` で[最初の検索](#first-query)を実行 |
| 既存アプリをそのまま実行 | [旧バージョンの NuGet の例](#nuget-unified-connector)とプロジェクトの依存関係を比較 |
| SQL に値を渡す | [パラメーターのバインド](#parameter-binding)と[ステートメントの準備方法](#machparametercollection)を確認 |
| 業務上の変更をまとめて確定 | [明示的トランザクション](#transaction)に対応する `4.0-full` と 9.0 Standard |
| 複数行を連続送信 | [Append 入力](#append)の終了時に成功・失敗件数を確認 |

## データを変更せずに接続を確認する {#first-query}

プログラムを実行するシェルで[共通の接続設定](/ja/dbms/connect/#common-connection-information)の `MACH_HOST`、`MACH_PORT`、`MACH_USER`、`MACHBASE_PASSWORD` を設定します。[統合コネクター](#install)を参照する .NET 8 のコンソールプロジェクトで、`Program.cs` を以下のコードに置き換えます。接続文字列の値にセミコロンが含まれる場合は、使用中のプロバイダーの引用規則を先に確認してください。

**Program.cs**

```csharp
using System;
using Mach.Data.MachClient;

var host = Environment.GetEnvironmentVariable("MACH_HOST") ?? "127.0.0.1";
var port = Environment.GetEnvironmentVariable("MACH_PORT") ?? "5656";
var user = Environment.GetEnvironmentVariable("MACH_USER")
    ?? throw new InvalidOperationException("MACH_USER is required");
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var dsn = $"SERVER={host};PORT_NO={port};UID={user};PWD={password};PROTOCOL=4.0-full";
using var conn = new MachConnection(dsn);
conn.Open();
using var cmd = new MachCommand("SELECT EDITION FROM V$VERSION", conn);
using var rows = cmd.ExecuteReader();
if (!rows.Read()) throw new InvalidOperationException("V$VERSION returned no rows");
Console.WriteLine(rows.GetString(0));
```

```bash
dotnet run
```

Standard サーバーなら `STANDARD` が 1 行表示されます。接続を開けない場合は、対象のランタイムと DLL、サーバープロトコル、`PROTOCOL` の値を確認します。この例では `4.0-full` を明示します。

<a id="index"></a>

## 目次 {#contents}

* [概要](#overview)
* [インストール](#install)
* [NuGet（統合 8.0.55）](#nuget-unified-connector)
* [接続文字列リファレンス](#connection-string-reference)
* [API リファレンス](#api-reference)
* [使用例](#usage-and-examples)
* [プロトコル 4.0-full の全 API](#full-provider-apis-protocol-40-full)

<a id="overview"></a>

## 概要 {#overview-2}

Machbase はワイヤープロトコル 2.1～4.0 に対応する汎用 ADO.NET プロバイダー**UniMachNetConnector**を提供します。以前の統合パッケージ `UniMachNetConnector` 8.0.55 は `net452`、`net5.0`、`net6.0`、`net7.0`、`net8.0` 向けの配布例です。新機能を使うときは、インストールした 9.0 用パッケージの対象と機能を確認してください。自動ネゴシエーションは接続文字列に `PROTOCOL=auto` または `auto-full` を指定したときだけ動作します。

<a id="install"></a>

## インストール {#installation}

アプリの実行マシンで `dotnet --list-sdks` を実行して利用可能な SDK を確認します。Machbase のインストールパッケージに DLL が含まれる場合、インストール先の `lib` にあります。

```bash
dotnet --list-sdks
ls "$MACHBASE_HOME"/lib/*NetConnector*.dll
```

例えば以前の Linux パッケージには `UniMachNetConnector-net50-8.0.55.dll` や `machNetConnector-40-net50-3.2.2.dll` が含まれることがあります。`net50` は .NET 5 用です。対象フレームワークが異なるかファイルがない場合は、コネクター配布版から適切なファイルを用意してください。

- **UniMachNetConnector**はフレームワークに依存しないエントリーポイントです。ソースからビルドしたファイルは
  `UniMachNetConnector-net{452|50|60|70|80}-<version>.dll` という形式の名前になります。
  デプロイ先のフレームワークに合うファイルを選択します。
- **レガシープロトコルコネクター**は `machNetConnector-XX-net{40|50|60|70|80}-<version>.dll` のようにプロトコルごとに分かれたアセンブリです。UniMachNetConnector が必要に応じて読み込みます。

### .NET 8 プロジェクトからローカル DLL を参照する {#reference-a-local-dll-in-a-net-8-project}

空の実習用ディレクトリで次のようにコンソールプロジェクトを作成します。

```bash
dotnet new console --framework net8.0 --name CheckServer
cd CheckServer
mkdir -p lib
```

受け取った .NET 8 用の統合 DLL をこのプロジェクトの `lib` ディレクトリに入れます。`CheckServer.csproj` で最後の `</Project>` の直前に次の項目を追加します。`HintPath` は実際のファイル名とパスに置き換えてください。

```xml
<ItemGroup>
  <Reference Include="UniMachNetConnector">
    <HintPath>lib/UniMachNetConnector-net80-VERSION.dll</HintPath>
  </Reference>
</ItemGroup>
```

プロトコル別の DLL が別に提供されていれば、配布時の説明に従って必要なファイルを実行ファイルと同じ場所に置きます。[最初のクエリ](#first-query)の `Program.cs` を保存して `dotnet run` を実行します。すでに NuGet で参照しているプロジェクトには同じ DLL を重複して追加しないでください。

| 症状 | 最初に確認する項目 |
|---|---|
| `CS0246` で `Mach` が見つからない | `.csproj` の `HintPath`、対象フレームワーク、パッケージの復元 |
| 実行中に DLL を読み込めない | 実行フォルダーの依存 DLL と使用中のプロバイダー |
| 接続はできるが `NotSupportedException` が発生 | `PROTOCOL` とサーバーが両方とも目的の API に対応しているか確認 |

## マルチデータベース {#multiple-databases}

MachConnector 4.0 は接続文字列の `DATABASE` または `DB_NAME` で初期データベースを選択できます。

```text
SERVER=127.0.0.1;PORT_NO=5656;UID=APP_A;PWD=secret;DATABASE=FACTORY_A
```

標準の `Database` プロパティと `ChangeDatabase()` は現在のカタログの切り替え API として保証されないため、
SQL の `USE` と `CURRENT_DATABASE()` を使用します。接続プールへの返却時のカタログ初期化も、自動的に行われるとは考えません。詳細な制限は
[マルチデータベース運用ガイド](/ja/dbms/operations/admin/multi-database/#97-net)を参照してください。

<a id="nuget-unified-connector"></a>

## 旧統合コネクター 8.0.55 の NuGet インストール例 {#install-the-earlier-unified-connector-8-0-55-with-nuget}

統合コネクターのパッケージ ID は `UniMachNetConnector` です。以下は**既存プロジェクト向けの 8.0.55 のインストール例**です。9.0 の機能を使う場合は、まずサーバーに対応した配布版とパッケージソースを確認します。バージョンを変更するときはコマンドとプロジェクトの `Version` を併せて変更してください。

- サポートする TFM は net452、net5.0、net6.0、net7.0、net8.0 です。
- net5.0 以降のビルドは自己完結型です。net452 ビルドはソースプロジェクト基準で
  `System.ValueTuple` 4.5.0 を復元します。

### クイックスタート（コマンドライン） {#command-line-quick-start}

```bash
# プロジェクトフォルダーで実行
dotnet add package UniMachNetConnector --version 8.0.55
dotnet build
```

ソース（フィード）を明示的に制御する場合は、参照だけ追加して別途復元してください。

```bash
dotnet add package UniMachNetConnector --version 8.0.55 --no-restore

# nuget.orgのメタデータを強制更新
dotnet nuget locals http-cache --clear
dotnet restore --no-cache --source https://api.nuget.org/v3/index.json
```

### Visual Studio {#visual-studio}

- プロジェクトを右クリック → NuGet パッケージの管理 → 参照 → 「UniMachNetConnector」を検索 → 8.0.55 を選択 → インストール。

### プロジェクトファイルの例 {#project-file-example}

```xml
<ItemGroup>
  <PackageReference Include="UniMachNetConnector" Version="8.0.55" />
  <!-- 追加のMachbaseパッケージは不要 -->
  <!-- 対象フレームワーク: net452|net5.0|net6.0|net7.0|net8.0 -->
</ItemGroup>
```

### ローカル・社内フィードの使用（任意） {#use-a-local-or-internal-feed-optional}

社内レジストリやフォルダーフィードを使用する場合は、次のようにソースを追加して復元します。フォルダーフィードは該当ディレクトリに `UniMachNetConnector.8.0.55.nupkg` を配置します。

```bash
# 初回のみの設定
dotnet nuget add source /path/to/local-nuget -n mach-local

# nuget.orgと併用して復元
dotnet restore --no-cache \
  --source /path/to/local-nuget \
  --source https://api.nuget.org/v3/index.json
```

権限制限がある環境では、パッケージキャッシュのパスを絶対パスで指定してください。

```bash
PKG_DIR="$(pwd)/.nuget-packages"; mkdir -p "$PKG_DIR"
NUGET_PACKAGES="$PKG_DIR" dotnet restore --no-cache --source /path/to/local-nuget
NUGET_PACKAGES="$PKG_DIR" dotnet run --no-restore
```

> 公開直後に NU1102（指定バージョンが見つからない）や「incompatible with 'all' frameworks」が表示される場合、インデックスやキャッシュに原因があることが多いです。`dotnet nuget locals http-cache --clear` の後、`--no-cache` で復元してください。このパッケージは net452 と net5.0～net8.0 に対応します。

### 最小の使用例 {#minimal-example}

```csharp
using System;
using Mach.Data.MachClient;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var cs = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var conn = new MachConnection(cs);
conn.Open();

using var cmd = new MachCommand("SELECT COUNT(*) FROM V$TABLES", conn);
var count = Convert.ToInt64(cmd.ExecuteScalar());
Console.WriteLine($"Tables: {count}");
```

<a id="connection-string-reference"></a>

## 接続文字列リファレンス {#connection-string-reference-2}

接続文字列の各項目はセミコロン（`;`）で区切ります。表の同じ行にあるキーワードは同じ意味です。

| キーワード | 説明 | 例 | デフォルト値 |
|----------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|--------------------------------------------------|---------|
| `DSN`, `SERVER`, `HOST`                                        | ホスト名または IP アドレス | `SERVER=127.0.0.1`                               | なし |
| `PORT`, `PORT_NO`                                              | リスナーポート | `PORT=5656`                                     | `5656`  |
| `USERID`, `USERNAME`, `USER`, `UID`                            | ユーザー名 | `UID=SYS`                                        | `SYS`   |
| `PASSWORD`, `PWD`                                              | パスワード | `PWD=manager`                                    | なし |
| `CONNECT_TIMEOUT`, `ConnectionTimeout`, `connectTimeout`       | 接続タイムアウト（ミリ秒） | `CONNECT_TIMEOUT=10000`                          | `60000` |
| `COMMAND_TIMEOUT`, `CommandTimeout`, `commandTimeout`          | コマンドごとのタイムアウト（ミリ秒） | `COMMAND_TIMEOUT=50000`                          | `60000` |
| `PROTOCOL`, `ProtocolVersion`, `MachProtocol`                  | 優先する通信プロトコル（`2.1`、`3.0`、`4.0`、`4.0-full`、`auto`、`auto-full` など）。省略時は `4.0`。| `PROTOCOL=auto`                                  | `4.0`   |

`host`、`port`、`user`、`password` には[最初の接続例](#first-query)と同じ値を指定します。

```csharp
var connectionString = string.Format(
    "SERVER={0};PORT_NO={1};UID={2};PWD={3};COMMAND_TIMEOUT=50000;PROTOCOL=4.0-full",
    host, port, user, password);
```

### プロトコルの自動検出（`PROTOCOL=auto`） {#automatic-protocol-detection-protocol-auto}

サーバーバージョンが混在する環境では、`PROTOCOL=auto` を指定し、UniMachNetConnector が実行時に適切なレガシープロトコルをネゴシエートするよう設定できます。動作は次のとおりです。

- `PROTOCOL=auto` は 4.0 → 3.0 → 2.2 → 2.1 の順でハンドシェイクを試み、接続文字列のホスト・ポート・ユーザー・パスワード・データベース・`CONNECT_TIMEOUT` 値をそのまま使用します。
- `PROTOCOL=auto-full` はサーバーのメジャーバージョンが 4 なら登録済みの `4.0-full` ディスクリプターを選択します。ディスクリプターがないビルドだけ limited 4.0 を選び、full 接続失敗後に limited へ自動再試行しません。
- `SERVER=hostA:5700,hostB:6000` のように複数ホストを指定すると順番に試行します。失敗メッセージには各ホスト・プロトコルの組み合わせが記録され、問題箇所を特定できます。
- 認証情報は既存レガシードライバーと同様に大文字へ変換されます。デフォルトのデータベース（`data`）を使用しない場合は `DATABASE=` 値を明示してください。
- `CONNECT_TIMEOUT` 値は各検出の往復に適用されます。例外メッセージに
  `Protocol probe received an invalid response` がある場合は、ポート・ファイアウォール・TLS 設定を再確認します。

サーバーバージョンが既知なら、`PROTOCOL=2.1`、`3.0`、`4.0`、`4.0-full` のように明示して自動検出を省略することもできます。

<a id="api-reference"></a>

## API リファレンス {#api-reference-2}

{{< callout type="warning" >}}
以下に記載されていない機能は未実装、または正常に動作しない場合があります。<br>
宣言済みの API でも、未実装・未対応機能は `NotImplementedException` または
`NotSupportedException` を返す場合があります。必要な API がインストールしたプロバイダーにあるか、先に確認してください。
{{< /callout >}}

### MachConnection {#machconnection}

```cs
public sealed class MachConnection : DbConnection
```

Machbase との接続を担当するクラスです。`DbConnection` と同様に `IDisposable` を実装するため、
`Dispose()` または `using` で安全に解放できます。

#### コンストラクター {#constructors}

```
MachConnection(string aConnectionString)
```

接続文字列を受け取り、`MachConnection` インスタンスを作成します。

#### Open {#open}

```cs
void Open()
```

接続文字列を使用して実際の接続を確立します。

#### Close {#close}

```cs
void Close()
```

開いている接続を終了します。

#### SetConnectAppendFlush {#setconnectappendflush}

```cs
void SetConnectAppendFlush(bool activeFlush)
```

Append 中に自動フラッシュするかを設定します。

#### フィールド {#fields}

| 名前 | 説明 |
|--|--|
| `State` | `System.Data.ConnectionState` の値を表します。|
| `StatusString` | 現在の接続が依存する `MachCommand` の状態文字列です。内部ログ用のため、クエリ状態の判定には使用しないことを推奨します。|

### MachCommand {#machcommand}

```cs
public sealed class MachCommand : DbCommand
```

`MachConnection` 経由で SQL コマンドや Append を実行するクラスです。
`DbCommand` と同様に `IDisposable` を実装します。

#### コンストラクター {#constructors-2}

```cs
MachCommand(string aQueryString, MachConnection aConn)
```

実行するクエリと接続オブジェクトを指定してインスタンスを作成します。

```cs
MachCommand(MachConnection aConn)
```

クエリが不要な Append 専用コマンドを作成します。

#### CreateParameter {#createparameter}

```cs
MachParameter CreateParameter()
```

新しい `MachParameter` を作成します。

#### AppendOpen {#appendopen}

```cs
MachAppendWriter AppendOpen(
    string aTableName,
    int aErrorCheckCount = 0,
    MachAppendOption option = MachAppendOption.None)
```

Append セッションを開き、`MachAppendWriter` を返します。

* `aTableName` に対象テーブル名を指定します。
* `aErrorCheckCount` は自動 `APPEND-FLUSH` の間隔です。指定したレコード数ごとにサーバーへ送信し、失敗の有無を確認します。
* `option` には `None` または `MicroSecTruncated` を指定します。

#### AppendData {#appenddata}

```cs
void AppendData(MachAppendWriter writer, List<object> dataList)
```

リスト内の値を順番に Append バッファーへ格納します。各値の型はテーブル列の型と一致する必要があり、値の数が不足・超過すると例外になります。

> **補足** `_arrival_time` を `ulong` で直接指定する場合は、1970-01-01 UTC からの経過ナノ秒数を入力してください。

```cs
void AppendDataWithTime(
    MachAppendWriter writer,
    List<object> dataList,
    DateTime arrivalTime)
```

`_arrival_time` を `DateTime` で明示します。

```cs
void AppendDataWithTime(
    MachAppendWriter writer,
    List<object> dataList,
    ulong arrivalTime)
```

`_arrival_time` をナノ秒単位の `ulong` で指定します。

#### AppendFlush {#appendflush}

```cs
void AppendFlush(MachAppendWriter writer)
```

バッファー内のデータをサーバーに送信します。呼び出し間隔を短くするとクライアントバッファーに残るデータと送信遅延を減らせますが、通信コストは増える場合があります。呼び出し成功だけでディスクの耐久性を判断せず、サーバー処理結果と対象テーブルの耐久性ポリシーも確認します。

#### AppendClose {#appendclose}

```cs
void AppendClose(MachAppendWriter writer)
```

Append セッションを終了します。内部では `AppendFlush()` の後にプロトコルを終了します。

#### ExecuteNonQuery {#executenonquery}

```cs
int ExecuteNonQuery()
```

クエリを実行し、影響を受けたレコード数を返します。主に `INSERT`、`UPDATE`、`DELETE`、DDL で使用します。

#### RowId {#rowid}

```cs
UInt64? RowId
```

Standard Edition で単一の `INSERT ... VALUES` が成功すると、MachConnector 4.0/4.0-full と
Universal .NET の `ExecuteNonQuery()` の後に入力行の ROWID を確認できます。

```cs
using (var command = new MachCommand(
    "INSERT INTO orders(item) VALUES('pump')", connection))
{
    command.ExecuteNonQuery();
    ulong? rowId = command.RowId;
}
```

返す ROWID がない場合は `null` です。ROWID は 64 ビットの `RowId` で読み取り、従来の 32 ビットの
`LastInsertedId` は使用しません。バッチや Append などの違いは
[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

#### ExecuteScalar {#executescalar}

```cs
object ExecuteScalar()
```

クエリを実行し、最初の列の値を返します。

#### ExecuteDbDataReader {#executedbdatareader}

```cs
DbDataReader ExecuteDbDataReader(CommandBehavior behavior)
```

クエリを実行し、結果を順次読み取れる `DbDataReader` を返します。

#### フィールド {#fields-2}

| 名前 | 説明 |
|--|--|
| `Connection` / `DbConnection` | 現在接続している `MachConnection` です。|
| `ParameterCollection` / `DbParameterCollection` | バインドするパラメーターのコレクションです。|
| `CommandText` | 実行する SQL 文字列です。|
| `CommandTimeout` | サーバー応答を待つ最大時間（ミリ秒）です。値は `MachConnection` 設定に従い、ここでは読み取り専用です。|
| `FetchSize` | サーバーから一度に取得するレコード数です。デフォルトは 3000 です。|
| `IsAppendOpened` | Append セッションが開いているかを表します。|
| `RowId` | 成功した単一 INSERT の 64 ビット ROWID です。値がない場合は `null` です。|

### MachDataReader {#machdatareader}

```cs
public sealed class MachDataReader : DbDataReader
```

フェッチした結果を順次読み取るリーダーです。`MachCommand.ExecuteDbDataReader()` で取得したオブジェクトのみ使用できます。

#### GetName {#getname}

```cs
string GetName(int ordinal)
```

指定インデックスの列名を返します。

#### GetDataTypeName {#getdatatypename}

```cs
string GetDataTypeName(int ordinal)
```

Machbase の列の型名を返します。

#### GetFieldType {#getfieldtype}

```cs
Type GetFieldType(int ordinal)
```

.NET 側のマッピング型を返します。

#### GetOrdinal {#getordinal}

```cs
int GetOrdinal(string name)
```

列名に対応するインデックスを返します。

#### GetValue {#getvalue}

```cs
object GetValue(int ordinal)
```

現在のレコードの値を `object` で返します。

#### IsDBNull {#isdbnull}

```cs
bool IsDBNull(int ordinal)
```

該当列の値が `NULL` か確認します。

#### GetValues {#getvalues}

```cs
int GetValues(object[] values)
```

現在のレコードの値を配列に格納し、格納した項目数を返します。

#### GetSchemaTable {#getschematable}

```cs
DataTable GetSchemaTable()
```

SELECT 結果列のスキーマメタデータを返します。`AllowDBNull` で NULL 許容性を確認します。
MachConnector40 と MachConnector40-full-API に同じ動作が適用されます。

```csharp
using var reader = command.ExecuteReader();
DataTable schema = reader.GetSchemaTable();

foreach (DataRow row in schema.Rows)
{
    string columnName = Convert.ToString(row["ColumnName"]);
    object allowDBNull = row["AllowDBNull"];

    if (allowDBNull is bool value && !value)
    {
        Console.WriteLine($"{columnName}: NO_NULLS");
    }
    else
    {
        // trueまたはDBNull.Value: NULL処理が必要
        Console.WriteLine($"列 {columnName} ではNULLの処理が必要です");
    }
}
```

| `AllowDBNull` | 意味 |
|---------------|------|
| `false` | NULL にならない |
| `true` | NULL になり得る |
| `DBNull.Value` | 判定不能 |

`DBNull.Value` は `NOT NULL` を意味しません。NULL が発生し得るものとして処理します。
SQL 結果の判定規則は
[NULL 許容性メタデータのサポート範囲](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)を参照してください。

Machbase SQL では `''` が SQL `NULL` なので、`GetSchemaTable()` の `AllowDBNull` は `true` となり、該当行の `IsDBNull()` は `true` を返します。`''''` は一重引用符 1 文字を表す NULL でない文字列なので、`AllowDBNull=false` です。

`GetSchemaTable()` は `ColumnName`、`ColumnOrdinal`、`ColumnSize`、`NumericPrecision`、
`NumericScale`、`DataType`、`ProviderType`、`IsLong`、`AllowDBNull`、`IsKey` を提供します。
`IsKey` が `true` なら SELECT 結果の直接の列が PRIMARY KEY です。式や集計式は `false` です。

旧バージョンのサーバーまたは SDK では `IsKey` が `false` として返る場合があります。

NULL 許容性メタデータは DECIMAL の精度 `1~65`、スケール `0~30` や実際の値を変更しません。
.NET では精度 29 以下かつスケール 28 以下の DECIMAL を `System.Decimal` で返します。この範囲を超える DECIMAL は、精度損失を防ぐため `System.String` で返します。このとき `GetSchemaTable().DataType`、`GetFieldType()`、実際の行の値の CLR 型もすべて `System.String` です。

#### Get*XXXX* {#getxxxx}

```cs
bool GetBoolean(int ordinal)
byte GetByte(int ordinal)
char GetChar(int ordinal)
short GetInt16(int ordinal)
int GetInt32(int ordinal)
long GetInt64(int ordinal)
DateTime GetDateTime(int ordinal)
string GetString(int ordinal)
decimal GetDecimal(int ordinal)
double GetDouble(int ordinal)
float GetFloat(int ordinal)
```

列の値を指定した型で返します。

#### Read {#read}

```cs
bool Read()
```

次のレコードを読み取ります。結果がなくなると `false` を返します。

#### フィールド {#fields-3}

| 名前 | 説明 |
|--|--|
| `FetchSize` | サーバーから一度に取得するレコード数です。デフォルトは 3000 で、ここでは変更できません。|
| `FieldCount` | 結果列数です。|
| `this[int ordinal]` | `GetValue(int ordinal)` と同じです。|
| `this[string name]` | `GetValue(GetOrdinal(name))` と同じです。|
| `HasRows` | 結果が存在するかを表します。|
| `RecordsAffected` | フェッチしたレコード数を表します。|

### MachParameterCollection {#machparametercollection}

```cs
public sealed class MachParameterCollection :
    DbParameterCollection,
    IEnumerable<MachParameter>
```

`MachCommand` にバインドするパラメーター集合を管理するクラスです。

同じ SQL を繰り返し実行する場合、値の設定、ステートメントの準備、実行を分けて考えてください。

| プロバイダーと機能 | 処理方法 |
|---|---|
| 旧バージョンの互換処理 | 各値を型に合った SQL リテラルに変換し、`ExecDirect` で実行します。サーバー側のプリペアドステートメントやパラメーターメタデータは使用しません。|
| 9.0 でプロトコル 4.0.5 の機能に対応する 4.0 と 4.0-full | 接続を開きパラメーターを加えてから、`Prepare()` で SQL の入力型を確認できます。[期間とページ件数の例](#paging90)を参照してください。|

`MachParameterCollection` に引数を登録するだけで実行計画キャッシュの再利用が保証されるわけではありません。サーバーとプロバイダーの組み合わせが対応するバインド方式を確認してください。

#### Add {#add}

```cs
MachParameter Add(string parameterName, DbType dbType)
```

パラメーター名と型を指定して `MachParameter` を追加し、作成したオブジェクトを返します。

```cs
int Add(object value)
```

値を追加し、追加先のインデックスを返します。

```cs
void AddRange(Array values)
```

単純な値の配列をまとめて追加します。

```cs
MachParameter AddWithValue(string parameterName, object value)
```

パラメーター名と値を同時に追加し、作成した `MachParameter` を返します。

#### Contains {#contains}

```cs
bool Contains(object value)
```

その値が追加済みか確認します。

```cs
bool Contains(string parameterName)
```

指定パラメーター名が存在するか確認します。

#### Clear {#clear}

```cs
void Clear()
```

全パラメーターを削除します。

#### IndexOf {#indexof}

```cs
int IndexOf(object value)
```

その値のインデックスを返します。

```cs
int IndexOf(string parameterName)
```

パラメーター名があるインデックスを返します。

#### Insert {#insert}

```cs
void Insert(int index, object value)
```

指定位置に値を挿入します。

#### Remove {#remove}

```cs
void Remove(object value)
```

その値を含むパラメーターを削除します。

```cs
void RemoveAt(int index)
```

指定インデックスのパラメーターを削除します。

```cs
void RemoveAt(string parameterName)
```

指定名のパラメーターを削除します。

#### フィールド {#fields-4}

| 名前 | 説明 |
|--|--|
| `Count` | パラメーター数です。|
| `this[int index]` | 指定インデックスの `MachParameter` です。|
| `this[string name]` | 名前に一致する `MachParameter` です。|

### MachParameter {#machparameter}

```cs
public sealed class MachParameter : DbParameter
```

個々のパラメーターのバインディング情報を保存するクラスです。

#### フィールド {#fields-5}

| 名前 | 説明 |
|--|--|
| `ParameterName` | パラメーター名です。|
| `Value` | 送信する値です。|
| `Size` | 値の長さです。|
| `Direction` | `ParameterDirection` 値です。デフォルトは `Input` です。|
| `DbType` | .NET 側の DB 型です。|
| `MachDbType` | Machbase 固有の型です。|
| `IsNullable` | `NULL` 許容性です。|
| `HasSetDbType` | `DbType` が設定済みかを表します。|

### MachException {#machexception}

```cs
public class MachException : DbException
```

Machbase で発生したエラーを表す例外クラスです。

#### フィールド {#fields-6}

| 名前 | 説明 |
|--|--|
| `MachErrorCode` | 利用可能な場合の Machbase エラーコードです。Universal プロバイダーが既存互換の例外を変換した場合は `0` になることがあります。|

### MachAppendWriter {#machappendwriter}

```cs
public sealed class MachAppendWriter
```

Append プロトコル用の補助クラスです。`MachCommand.AppendOpen()` でインスタンスを取得します。

#### SetErrorDelegator {#seterrordelegator}

```cs
void SetErrorDelegator(ErrorDelegateFuncType callback)

void ErrorDelegateFuncType(MachAppendException e);
```

Append 中のエラー時に呼び出すデリゲートを登録します。

#### フィールド {#fields-7}

| 名前 | 説明 |
|--|--|
| `SuccessCount` | 保存に成功したレコード数です。`AppendClose()` 後に確認できます。|
| `FailureCount` | 失敗したレコード数です。`AppendClose()` 後に設定されます。|
| `Option` | `AppendOpen()` で使用した `MachAppendOption` 値です。|

### MachAppendException {#machappendexception}

```cs
public sealed class MachAppendException : MachException
```

Append 中のエラー情報を追加提供する例外です。サーバーのエラーメッセージをそのまま伝え、失敗したレコードを文字列で確認できます。

#### GetRowBuffer {#getrowbuffer}

```cs
string GetRowBuffer()
```

エラーが発生した元のレコードを文字列で返します。

<a id="usage-and-examples"></a>

## 使用例 {#usage-and-examples-2}

### 接続 {#connect}

次の例は必要な権限がある実習用 DB に LOG テーブルを作成し、1 行を挿入します。出力は `ID : 1` と `NAME : pump` です。`NET_QUERY_DEMO` を新たに作成した場合だけ削除します。各コードブロックは独立したコンソールの例です。同じ `Program.cs` にまとめて貼り付けないでください。

```csharp
using System;
using Mach.Data.MachClient;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();
const string tableName = "NET_QUERY_DEMO";

using (var create = new MachCommand(
    $"CREATE LOG TABLE {tableName} (id INTEGER, name VARCHAR(40))", connection))
{
    create.ExecuteNonQuery();
}
try
{
    using (var insert = new MachCommand(
        $"INSERT INTO {tableName} VALUES (1, 'pump')", connection))
    {
        insert.ExecuteNonQuery();
    }
    using var query = new MachCommand($"SELECT id, name FROM {tableName}", connection);
    using var reader = query.ExecuteReader();
    while (reader.Read())
    {
        for (var column = 0; column < reader.FieldCount; column++)
        {
            Console.WriteLine($"{reader.GetName(column)} : {reader.GetValue(column)}");
        }
    }
}
finally
{
    using var drop = new MachCommand($"DROP TABLE {tableName}", connection);
    drop.ExecuteNonQuery();
}
```

### パラメーターバインディング {#parameter-binding}

`MachParameterCollection` は `:name`、`@name`、`?name` のプレースホルダーを処理します。共通の SQL 構文と同じ `:name` 形式を推奨します。名前の照合では大文字と小文字を区別せず、同じ名前が繰り返されると、すべての位置に 1 つの値を適用します。

`:name` 形式は Machbase 8.7.0 サーバーへの接続で使用します。旧サーバーでは `MachException` を返します。
`@name` と `?name` は既存プロバイダーの互換形式です。

```csharp
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();

const string sql = @"
    SELECT NAME
      FROM V$TABLES
     WHERE NAME = :table_name OR NAME = :table_name";

using var command = new MachCommand(sql, connection);

command.Parameters.AddWithValue(":table_name", "V$TABLES");

using var reader = command.ExecuteReader();
while (reader.Read())
{
    Console.WriteLine($"{reader.GetName(0)} : {reader.GetValue(0)}");
}
```

NULL は `DBNull.Value` で渡します。共通の名前構文は
[名前付きバインドパラメーターの構文](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

### Append {#append}

次の例では実習用の `NET_APPEND_DEMO` を作成し、100,000 行を入力してからテーブルを削除します。1,000 行ごとに `AppendFlush` で応答を確認し、`AppendClose` の後で累積件数を読み取ります。期待値は成功 100,000 件、失敗 0 件です。本番ログに元の行の情報を残さないよう注意してください。

```csharp
using System;
using System.Collections.Generic;
using Mach.Data.MachClient;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString = $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();

const string tableName = "NET_APPEND_DEMO";
using (var create = new MachCommand(
    $"CREATE LOG TABLE {tableName} (ID INTEGER, NAME VARCHAR(40))", connection))
{
    create.ExecuteNonQuery();
}

try
{
    using var appendCommand = new MachCommand(connection);
    var writer = appendCommand.AppendOpen(tableName);
    writer.SetErrorDelegator(error =>
        Console.Error.WriteLine($"Append row error: {error.Message}\n{error.GetRowBuffer()}"));

    try
    {
        for (var i = 1; i <= 100000; i++)
        {
            appendCommand.AppendData(writer, new List<object> { i, $"NAME_{i % 100}" });
            if (i % 1000 == 0) appendCommand.AppendFlush(writer);
        }
    }
    finally
    {
        if (appendCommand.IsAppendOpened) appendCommand.AppendClose(writer);
    }

    Console.WriteLine($"Success Count : {writer.SuccessCount}");
    Console.WriteLine($"Failure Count : {writer.FailureCount}");
    if (writer.FailureCount != 0)
        throw new InvalidOperationException($"Append failed rows: {writer.FailureCount}");
}
finally
{
    if (connection.State == System.Data.ConnectionState.Open)
    {
        try
        {
            using var drop = new MachCommand($"DROP TABLE {tableName}", connection);
            drop.ExecuteNonQuery();
        }
        catch (Exception cleanupError)
        {
            Console.Error.WriteLine($"cleanup failed: {cleanupError.Message}");
        }
    }
}
```

### ARRAY と選択列 Append {#array-and-selected-column-append}

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0 の full/legacy プロバイダーは ARRAY を `object[]` で返します。要素 NULL は配列内の `null`、配列全体の NULL は `IsDBNull()` で区別します。

通常の `AppendOpen(table)` でも、`MachSparseArray` を ARRAY 列の値として入力できます。

```csharp
var writer = append.AppendOpen("ARRAY_APPEND_FULL_EXAMPLE");
```

この場合、入力行はテーブルの列順序に従います。`ID LONG, A INT32[4]` テーブルにスパース値、空のスパース配列、全体 NULL を入力する
[通常 Open の例](/ja/dbms/connect/data-input-load-export/array-append/#dotnet-full-open)では、
`AppendData()` から Close・結果確認まで説明しています。

`AppendOpen()` の `IList<string>` オーバーロードには、通常の列または `ARRAY_COLUMN[position]` を渡せます。行ごとに異なる位置を入力する場合は、`MachSparseArray` を配列全体の対象に渡します。要素位置を指定した対象と `MachSparseArray.Set()` の位置は 0 始まりです。

```csharp
using var append = new MachCommand(connection);
var writer = append.AppendOpen(
    "ARRAY_APPEND_EXAMPLE",
    new List<string> { "ID", "A" });
var sparse = new MachSparseArray(MachDBType.INT32_ARRAY, 4)
    .Set(1, 200)
    .Set(3, 400);

try
{
    append.AppendData(writer, new List<object> { 2L, sparse });
}
finally
{
    if (append.IsAppendOpened)
        append.AppendClose(writer);
}
```

空の `MachSparseArray` は全要素が NULL の ARRAY で、`DBNull.Value` は配列全体の NULL です。オーバーロードと全検証例は
[Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

### Error Delegator の設定 {#configure-the-error-delegator}

Append 中の行エラーは、上の例のように writer を開いた直後にデリゲートで受け取り、close 後に成功・失敗件数を確認します。

### 自動 AppendFlush の設定 {#configure-automatic-appendflush}

AppendOpen は自動フラッシュスレッドを開始します。無効化するには、開いた writer に対して
`connection.SetConnectAppendFlush(false)` を呼び出します。自動スレッドのエラーが直ちに公開例外として通知されない場合があるため、明示的な flush・close とコールバック・件数の確認を続けます。

<a id="full-provider-apis-protocol-40-full"></a>

## プロトコル 4.0-full の全 API {#protocol-4-0-full-apis}

`PROTOCOL=4.0-full` を指定すると拡張 ADO.NET API を利用できます。以前の 8.0.55 パッケージでは 4.0 の制限版が 3.1.3、4.0-full が 3.2.2 です。Linux パッケージでは `$MACHBASE_HOME/lib/` に net50 版しかない場合があります。他の対象フレームワークが必要な場合は、ソースからのビルドか NuGet の復元で得たファイルを使用してください。

- `UniMachNetConnector-net50-8.0.55.dll` – DBMS Standard Linux パッケージで一般的にインストールされる汎用エントリーポイント
- `machNetConnector-40-net50-3.1.3.dll` はプロトコル 4.0 の機能限定版コネクターです。
- `machNetConnector-40-net50-3.2.2.dll` はプロトコル 4.0-full のコネクターです。

### 4.0-full で追加された主な型 {#main-types-added-in-4-0-full}

- `MachDbProviderFactory` は不変名 `Mach.Data` でプロバイダーを登録・作成します。
- `MachConnectionStringBuilder` を使うと、キーワードの入力ミスを防ぎながら接続文字列を組み立てられます。
- `MachDataAdapter`、`MachRowUpdating`、`MachRowUpdated` は `DataTable` と `DataSet` を使う処理に対応しています。
- `MachCommandBuilder` は SELECT 文から INSERT と DELETE を生成し、条件によっては UPDATE も生成します。生成された SQL を実行する前に、対象テーブルでその DML を使用できることを確認してください。

### 全 API の有効化 {#enable-the-full-api}

```csharp
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString =
    $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();
```

UPDATE/DELETE が必要な場合は、テーブルタイプ別の条件とドライバーの SQL 生成範囲を合わせて確認します。
LOG は UPDATE をサポートしません。Machbase DBMS 8.7.0 Standard Edition の TAG UPDATE には NAME と
BASETIME 条件が必要なため、汎用 CommandBuilder の SQL に依存せず、
[TAG UPDATE 構文](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)に合うコマンドとバインディングを使用します。

### 接続文字列ビルダーの使用 {#use-the-connection-string-builder}

統合コネクターだけを参照するアプリでプロトコルまで指定するには `System.Data.Common.DbConnectionStringBuilder` を使います。接続情報は[最初のクエリ](#first-query)と同じ環境変数から取得します。

```csharp
using System;
using Mach.Data.MachClient;

var builder = new System.Data.Common.DbConnectionStringBuilder
{
    ["SERVER"] = Environment.GetEnvironmentVariable("MACH_HOST") ?? "127.0.0.1",
    ["PORT_NO"] = Environment.GetEnvironmentVariable("MACH_PORT") ?? "5656",
    ["UID"] = Environment.GetEnvironmentVariable("MACH_USER")
        ?? throw new InvalidOperationException("MACH_USER is required"),
    ["PWD"] = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
        ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required"),
    ["PROTOCOL"] = "4.0-full"
};

using var connection = new MachConnection(builder.ConnectionString);
connection.Open();
```

既存プロバイダーの `MachConnectionStringBuilder` を使うアプリでは、基底型 `Mach.Core.ConnectionStringBuilder` を提供するアセンブリも参照します。このビルダーはプロバイダーが認識するキーだけを受け付けます。統合コネクター専用の `PROTOCOL` は、プロパティではなく統合コネクターに渡す最終的な文字列に追加してください。

```csharp
var builder = new MachConnectionStringBuilder
{
    Server = "127.0.0.1",
    Port = 5656,
    UserID = "SYS",
    Password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
        ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required")
};
string dsn = builder.ConnectionString + ";PROTOCOL=4.0-full";
```

### MachDataAdapter による SQL INSERT {#insert-rows-with-machdataadapter}

LOOKUP テーブルを `DataTable` へ取り込んで新しい行を追加すると、CommandBuilder が通常の SQL INSERT を実行します。この経路は Append プロトコルではありません。

```csharp
using Mach.Data.MachClient;
using System;
using System.Data;

var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
var connString =
    $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
using var connection = new MachConnection(connString);
connection.Open();

using (var create = new MachCommand(
    "CREATE LOOKUP TABLE dotnet_lookup_demo (id INTEGER PRIMARY KEY, name VARCHAR(80))",
    connection))
{
    create.ExecuteNonQuery();
}

using var adapter = new MachDataAdapter(
    "SELECT id, name FROM dotnet_lookup_demo ORDER BY id",
    connection);
using var builder = new MachCommandBuilder { DataAdapter = adapter };

using var table = new DataTable();
adapter.Fill(table);

var newRow = table.NewRow();
newRow["id"] = 2001;
newRow["name"] = "Inserted from MachDataAdapter";
table.Rows.Add(newRow);

adapter.MachRowUpdating += (sender, args) =>
{
    Console.WriteLine(
        $"About to run {args.StatementType} with SQL: {args.Command?.CommandText}");
};

adapter.Update(table);

using var drop = new MachCommand("DROP TABLE dotnet_lookup_demo", connection);
drop.ExecuteNonQuery();
```

`Update()` を呼び出す前にイベントを購読すると、送信される SQL を確認できます。途中で例外が発生した場合は実習テーブルの有無を確認し、自分で作成したオブジェクトだけを削除してください。

### DbProviderFactory の活用 {#use-dbproviderfactory}

`MachDbProviderFactory.Instance` を使用すると、`DbProviderFactories`、Dapper などプロバイダーに依存しない構成に Machbase を接続できます。

```csharp
using System;
using System.Data.Common;
using Mach.Data.MachClient;

DbProviderFactory factory = MachDbProviderFactory.Instance;

using DbConnection connection = factory.CreateConnection()!;
var password = Environment.GetEnvironmentVariable("MACHBASE_PASSWORD")
    ?? throw new InvalidOperationException("MACHBASE_PASSWORD is required");
connection.ConnectionString =
    $"SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD={password};PROTOCOL=4.0-full";
connection.Open();

using DbCommand command = connection.CreateCommand();
command.CommandText = "SELECT COUNT(*) FROM V$TABLES";
var count = (long)command.ExecuteScalar();

Console.WriteLine($"Visible tables: {count}");
```

設定に基づいて動作するアプリでファクトリを自動的に利用できるようにするには、起動時に `MachDbProviderFactory.Register()` を一度呼び出し、`DbProviderFactories.GetFactory("Mach.Data")` が同じインスタンスを返すようにします。

`4.0-full` プロトコルは Machbase 7.x 以降のサーバーでのみ使用できます。それより前のバージョンでは
`PROTOCOL=4.0`（制限された機能）または 2.x/3.x プロトコルを使用する必要があります。

## 明示的トランザクションとセーブポイント {#transaction}

{{< dbms_since "v9.0.0" >}}

.NET 8 の `BeginTransaction()` には、トランザクション API を提供する**4.0-full**とプロトコル 4.0.5 に対応した Standard サーバーが必要です。`PROTOCOL` を省略すると既定の `4.0` が選択されます。この制限版プロバイダーは `BeginTransaction()` に対応していません。サーバーで次のクエリが `1` を返すことを確認してください。

```sql
SELECT TX_SAVEPOINTS FROM V$VERSION;
```

進行中のトランザクションも開いている結果もない接続で始めます。分離レベルは既定値か `IsolationLevel.RepeatableRead` を指定します。トランザクションに参加する各コマンドには同じ `DbTransaction` を設定します。次の関数は TRANSACTION テーブルを変更する固定の SQL を 2 つ受け取り、2 番目の変更だけを取り消して最初の変更を確定します。

```csharp
static void KeepFirstChange(MachConnection conn, string firstSql, string trialSql)
{
    using var tx = conn.BeginTransaction(System.Data.IsolationLevel.RepeatableRead);
    try
    {
        using var command = conn.CreateCommand();
        command.Transaction = tx;
        command.CommandText = firstSql;
        command.ExecuteNonQuery();
        tx.Save("before_trial");
        command.CommandText = trialSql;
        command.ExecuteNonQuery();
        tx.Rollback("before_trial");
        tx.Release("before_trial");
    }
    catch
    {
        tx.Rollback();
        throw;
    }
    tx.Commit();
}
```

SQL はアプリであらかじめ定義し、外部の値はパラメーターで渡します。セーブポイント設定後に失敗すると、この関数はトランザクション全体をロールバックします。コミットの応答がなければ、新しい接続で実際の値を先に確認してください。[セーブポイントと DDL の範囲](/ja/dbms/tables/transaction/transaction/#transaction-savepoints)も参照してください。

## VECTOR の値とバインディング {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

VECTOR の native バインディングには、DBMS 9.0 Standard サーバーと CMI 4.0.5 をサポートする SDK が必要です。
SQL ARRAY と VECTOR は別の型であり、同じ数値配列だからといって同じ転送形式を使うわけではありません。旧来のサーバーが native VECTOR をサポートしていると想定しないでください。

VECTOR に対応する 4.0、4.0-full、または Universal プロバイダーを使用します。`MachVector(float[]/double[])`、`MachDBType.VECTOR`、パラメーター、APPEND、`GetFieldValue<MachVector>()`、`GetFieldValue<float[]>()` が利用できます。入力と戻り値の配列はそれぞれ独立したコピーです。SQL の NULL を明示的に指定するときは `MachDBType.VECTOR` と `DBNull.Value` を使います。

Universal は GetValue、GetValues、インデクサー、GetFieldType で公開された Universal 型を返します。内部プロバイダーのアセンブリの型に依存しないでください。旧プロバイダーに VECTOR を渡すと、送信前に NotSupportedException が発生します。プロトコルを自動選択する場合も同じ制約があります。

native VECTOR をサポートしないクライアントでは、数値 JSON を `TO_VECTOR(?,n)` で変換し
`VECTOR_TO_JSON(V)` で読む明示的な経路を使用できます。この方法でも VECTOR をサポートするサーバーが必要です。

[言語別の実行例](/ja/dbms/ai-search/application-integration/)と
[VECTOR 型](/ja/dbms/sql/types/vector/)を併せて参照してください。

## 型、取り消しと診断 {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

左から BOOLEAN、DATE、TIME、TIMESTAMP WITHOUT TIME ZONE の順です。

| 操作 | API と値 |
|---|---|
| 型 | `bool, DateOnly, TimeOnly, DateTimeKind.Unspecified` |
| ナノ秒の取得 | `GetTimeNanoseconds(i), GetString(i)` |
| 入力型と NULL | `GetParameterType(0), DbType.Date, DBNull.Value` |
| 取り消し | `command.Cancel()` |
| 診断 | `e.SqlState, e.MachErrorCode, e.Position, e.ColumnNumber, e.ParameterNumber` |

[取り消し結果と接続の再利用](/ja/dbms/connect/concepts-common/#cancel90) · [エラー位置](/ja/dbms/reference/error-codes/#sqlstate)

時系列 SQL では、実行中にも行の取得中にも同順位エラーが発生する場合があります。次の要求前に `MachErrorCode`, `SqlState` を確認します。エラー番号 2391 で同順位を判別します。SQLSTATE
`21000` は他のエラーにも使われます。[旧サーバーとの互換性](/ja/dbms/reference/error-codes/#tie-conflict)

## 期間とページ件数のバインド {#paging90}

行数には整数を渡します。浮動小数点のバインド値 `2.5` と `1.5` はどちらも 2 になります。[丸めと範囲エラー](/ja/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[実習データの準備](/ja/dbms/connect/concepts-common/#paging90)

接続済みの conn で実行します。最初の結果は 2 と 3 です。

```csharp
using var cmd = conn.CreateCommand();
cmd.CommandText = "SELECT id FROM MB90_Q45S ORDER BY id " +
                  "OFFSET @off ROWS FETCH NEXT @cnt ROWS ONLY";
foreach (var (name, value) in new[] { ("@off", 1L), ("@cnt", 2L) })
{
    var arg = cmd.CreateParameter();
    arg.ParameterName = name;
    arg.Value = value;
    cmd.Parameters.Add(arg);
}
cmd.Prepare();
using (var rows = cmd.ExecuteReader())
{
    while (rows.Read()) Console.WriteLine(rows.GetValue(0));
}

using var span = conn.CreateCommand();
span.CommandText = "SELECT CAST(@period AS INTERVAL)";
var period = span.CreateParameter();
period.ParameterName = "@period";
period.Value = "1 hour";
span.Parameters.Add(period);
span.Prepare();
Console.WriteLine(span.ExecuteScalar());
```

残りの結果 · `01:00:00`

## 実行中の検索の取り消し {#cancel-example}

{{< dbms_since "v9.0.0" >}}

実習専用の接続で、時間のかかるクエリを `sql` に渡してください。この例は 200 ミリ秒後にキャンセルを要求し、元の呼び出しの結果で正常終了とキャンセルを区別します。キャンセルされた場合はエラー 3027 を確認し、同じ接続で `SELECT 1` を実行します。`conn` は開いている Machbase 接続です。ファイルの先頭に `using System.Threading;` と `using System.Threading.Tasks;` を追加し、`async` メソッド内またはトップレベルステートメントとして実行します。

```csharp
using var cmd = conn.CreateCommand();
cmd.CommandText = sql;
using var stop = new CancellationTokenSource();
var timer = Task.Run(async () => {
    try { await Task.Delay(200, stop.Token); cmd.Cancel(); }
    catch (OperationCanceledException) { }
});
try { Console.WriteLine(cmd.ExecuteScalar()); }
catch (MachException e) when (e.MachErrorCode == 3027) {
    Console.WriteLine(e.Message);
}
finally { stop.Cancel(); await timer; }
cmd.CommandText = "SELECT 1";
Console.WriteLine(cmd.ExecuteScalar());
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[サンプル ZIP と設定](/ja/dbms/connect/stage-transfer/#run) · [dotnet/Program.cs](/assets/dbms/stage/transfer/dotnet/Program.cs)

MachConnector40、MachConnector40-full-API、Universal の MachConnection を使います。Universal は Protocol=4.0 または 4.0-full を選びます。auto・auto-full は選択されたプロバイダーの対応が必要です。.NET 8 の Universal DLL を `dotnet/` にコピーして[プロジェクト](/assets/dbms/stage/transfer/dotnet/Stage.csproj)を実行します。

```csharp
long sent = conn.PutFile("sensor.csv", "@~/dotnet.csv");
long received = conn.GetFile("@~/dotnet.csv", "dotnet-copy.csv");
conn.PutStream(input, "@~/dotnet.bin");
conn.GetStream("@~/dotnet.bin", output);
```

展開先のフォルダーで実行します。

```bash
dotnet run --project dotnet/Stage.csproj
```

[転送失敗と復旧](/ja/dbms/stage/transfer-errors/)
