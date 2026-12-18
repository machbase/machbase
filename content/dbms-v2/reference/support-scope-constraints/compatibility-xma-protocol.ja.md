---
type: dbms-v2
title: "サーバー・ドライバーと Native プロトコルの互換性"
weight: 90
toc: true
original: /ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/
description: "接続できたら、実際の戻り値の型、バインド、キャンセル時の動作も確認します。"
---

サーバーのコンソールとアプリで同じ SQL を実行し、時刻の精度、NULL、配列の長さ、実際の戻り値の型を比較してください。インストールしたドライバーは [SDK の選択と対応範囲](/ja/dbms-v2/connect/sdk-support-scope/)で照合します。

{{< dbms_since >}}

## 9.0 に移行するアプリで確認する項目 {#checks-for-applications-moving-to-9-0}

{{< dbms_since "v9.0.0" >}}

新しいサーバーにログインできても、入力と検索で同じ結果が得られるか確認する必要があります。製品バージョン、アプリが実際に読み込んだ[ドライバーのバージョン](#checking-sdk-versions)、接続の両端でサポートする Native プロトコルのバージョンはそれぞれ異なる値です。物理バックアップの互換性は [META バージョン](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)で別に判断します。

| 最初に試す作業 | アプリで確認すること |
|---|---|
| 日付と時刻を読み取る | [TIME の秒の小数部](/ja/dbms-v2/sql/types/time/)が必要な桁数まで残るか |
| 長さの異なる測定値配列を読み取る | [4.0.5 の対応可否](#array-extension-negotiation)と各行の実際の配列長 |
| 空文字列または 0 バイトを入力する | [入力 API ごとの NULL と空値](#transmitting-genuinely-empty-values)を個別にテスト |
| 同じプリペアドステートメントを別の値で再実行する | [実行後の戻り値の型情報](#refresh-type-metadata-in-native-drivers)が変わる場合のアプリの読み取り方法 |
| 長時間のクエリをキャンセルする | [SDK ごとのキャンセル方法](/ja/dbms-v2/connect/sdk-support-scope/)と、キャンセル後も同じ接続を使用できるか |

たとえば 8.7 ドライバーで既存の長さ 3 の配列を読めても、長さ 2 の配列や空配列も受け取れるとは限りません。9.0 の新しいデータ型や可変長配列を使うときは、サーバーとドライバーの **両方** で Native 4.0.5 の対応を確認してください。

## サーバーと SDK のバージョン互換表 {#server-and-sdk-compatibility-matrix}

以下は **8.5 と 8.7.0 の間** の基本接続と機能範囲です。9.0 の新しい型や入力機能については上記のチェックリストを使います。

| サーバーバージョン | 8.5 クライアントドライバー | 8.7.0 クライアントドライバー |
|-----------|:---------------------:|:---------------------:|
| **8.7.0 サーバー** | 制限付き互換 | 完全互換 |
| **8.5 サーバー** | 完全互換 | 後方互換、8.7.0 の名前指定 API は非対応 |

- **完全互換** は同じバージョンの組み合わせです。エディション、テーブル、SDK ごとの対応範囲は引き続き適用されます。
- **制限付き互換** は、基本的な接続はできても、新サーバーの名前指定バインドなどの機能が使えない場合があることを示します。
- **下位互換** の場合は 8.5 サーバーが提供する機能だけを使えます。

## Machbase 8.7.0 SDK の主な変更点 {#main-changes-in-the-machbase-8-7-0-sdks}

{{< dbms_since "v8.7.0" >}}

### AUTH KEY 認証の拡張 {#auth-key-authentication-extensions}

8.7.0 への移行時は、インストールしたクライアントがサーバーに登録した公開鍵と同じ署名方式に対応していることを確認します。AUTH KEY は Cluster では 8.5.0、Standard では 8.5.3 から使用できます。

- 対応する署名方式は `ECDSA`、`RSA_PKCS1_V15`、`RSA_PSS` です。
- 8.5 でもパッチやドライバーの種類によって対応方式が異なります。8.7.0 に移行するときは、使用する認証方式に対応した該当バージョンのドライバーで新しい接続を先に確認します。

以下は既存ユーザーに鍵を追加する形式です。省略記号を実際の **公開鍵** に置き換え、有効期限と説明を指定します。[鍵の登録と交換手順](/ja/dbms-v2/operations/security/authentication-auth-key/)で有効状態と新しい接続を確認してから古い鍵を削除してください。

```text
-- AUTH KEYを登録（サーバー）
ALTER USER app_user ADD AUTH KEY (
    KEY='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    VALID_BEFORE='2047-12-31',
    COMMENT='app_user key'
);
```

### 接続文字列の互換性 {#connection-string-compatibility}

Machbase SQLCLI と ODBC では次のオプションで認証モード、鍵ファイル、署名方式を指定します。

```ini
AUTH_MODE=CHALLENGE;
AUTH_KEY_FILE=./private_key.pem;
AUTH_SIG_SCHEME=ECDSA;
```

8.5 ドライバーはビルドによって `AUTH_SIG_SCHEME` を処理しない場合があります。オプションを指定したら、実際の[署名方式とクライアントの対応範囲](/ja/dbms-v2/operations/security/authentication-auth-key/#auth-sig-scheme)を照合してください。

### Nullable メタデータ {#nullable-metadata}

結果列が NULL を許容するか確認する API と、サーバー・SDK の組み合わせ別の制約は [Nullable メタデータのサポート範囲](/ja/dbms-v2/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)を参照してください。互換性を確認するときは、サーバーとクライアントの両方のバージョンを記録します。

### Named Bind Parameter {#named-bind-parameter}

名前付きパラメーターをサーバーのプリペアドステートメントへ渡すか、位置順にバインドするか、クライアントで SQL 文字列へ変換するかは SDK によって異なります。 [SDK 機能のサポート範囲](/ja/dbms-v2/connect/sdk-support-scope/#support-scope-sdk-transaction-prepare-bind)で使用するクライアントの動作を確認してください。

### ARRAY と選択列 Append {#array-and-selected-column-append}

数値 ARRAY と選択列 APPEND は 8.7 から利用できます。9.0 では [Native バージョン別の対応](#array-extension-negotiation)を確認してください。

SQL の `A[0]` は先頭要素です。Machbase 専用 SDK の疎配列と要素別 Append の位置も 0 から数えます。従来のコードが 1 から数えていた場合に限り、位置を 1 ずつ減らしてください。保存済みの要素順、JDBC の先頭パラメーター番号 1、`java.sql.Array` の部分読み取りの開始位置は変えません。

Cluster Edition では Coordinator、Broker、Warehouse のすべてを ARRAY 対応の同一 DBMS ビルドにそろえます。バージョンが混在したまま ARRAY の DDL や ARRAY データを使う処理を開始しないでください。

SQL と SDK 別の要件は、[数値 ARRAY 型](/ja/dbms-v2/sql/types/array/)と [Sparse ARRAY と選択列 Append API](/ja/dbms-v2/connect/data-input-load-export/array-append/)を参照してください。

## SDK バージョンの確認 {#checking-sdk-versions}

以下は **接続済みのプログラムの中で** ドライバーのバージョンを読み取るコードです。サーバーは [V$VERSION](/ja/dbms-v2/operations/install/validation-checklist/#version) で別に確認します。ドライバーのバージョン文字列だけでは実際の通信で使える機能を確定できません。

### JDBC {#jdbc}

```java
Connection conn = DriverManager.getConnection(url, props);
DatabaseMetaData meta = conn.getMetaData();
System.out.println("Driver: " + meta.getDriverVersion());
```

### Machbase SQLCLI {#machbase-sqlcli}

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

### ODBC {#odbc}

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

## アップグレードの推奨事項 {#upgrade-recommendations}

**9.0 へ移行する場合** は、既存ドライバーで読めるデータと新しいドライバーが必要なデータを区別します。[バージョン別の SQL 変更](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#upgrade90)と実際の戻り値を確認してから、新しい列型を導入してください。

**8.5 から 8.7.0 へ移行する場合** は次の点を確認してください。

1. サーバーと SDK を同じバージョン（8.7.0）へ一緒にアップグレードしてください。
2. SDK を段階的にアップグレードする場合、その期間中の 8.5 SDK から 8.7.0 サーバーへの接続は限定的な互換性となります。
3. AUTH KEY 認証を使用する場合は、最初に SDK をアップグレードしてください。
4. Nullable メタデータをアプリケーションのロジックで使用する場合は、サーバーと SDK の両方を 8.7.0 へアップグレードしてください。
5. Named Bind Parameter の名前指定 SDK API を使用する場合は、サーバーと SDK の両方を 8.7.0 へアップグレードしてください。
6. ARRAY または選択列 Append を使用する場合は、サーバーを Machbase DBMS 8.7.0 に、クライアントを対応機能を含む SDK ビルドにアップグレードしてください。Cluster Edition では全ノードをそろえます。

## 実際の空値の転送 {#transmitting-genuinely-empty-values}

{{< dbms_since "v9.0.0" >}}

同じ空文字列でも渡し方によって意味が異なります。以下の表で実際にアプリが使う呼び出しを探してください。

| 入力 | 意味 |
|---|---|
| SQL リテラル `''` | 従来の SQL NULL |
| SQLCLI の明示長 0 | protocol 4.0.5 対応構成での実際の空入力 |
| SQLCLI SQL_NULL_DATA | SQL NULL |
| SQLCLI SQL_NTS の空文字列 | 従来の NULL 規則 |
| JDBC setString("") / setText("") | 従来の NULL 規則 |
| JDBC の長さ 0 のストリームまたは空の byte 配列 | protocol 4.0.5 対応構成での実際の空入力 |

サーバーとドライバーの両方がプロトコル 4.0.5 に対応する必要があります。新しいドライバーで旧サーバーへ実際の空値をバインドして送信できない場合は、未対応エラーを返し、NULL には置き換えません。従来のドライバーの NULL バインドの意味は維持されます。パッケージのバージョンと通信プロトコル番号は別の値です。

UTF-8 の文字境界での切り詰めやエンコーディング関数が生成した実際の空値は、SQL NULL と区別して読み取ります。照会や変換で空値を維持できても、既存のテーブルや列の格納形式で保持できなければ INSERT はエラーになります。Cluster は対象関数に対応した同一バージョンで構成します。

[SQLCLI バインド](/ja/dbms-v2/connect/cli-odbc/#bind-empty-values-and-null-separately)と [JDBC の例](/ja/dbms-v2/connect/jdbc/prepared-types/#bind-an-empty-input-explicitly-for-encoding-conversion)を参照してください。

## 9.0 の数値 ARRAY と Native バージョン {#array-extension-negotiation}

{{< dbms_since "v9.0.0" >}}

サーバーと SDK の両方が Native 4.0.5 以降なら、可変長・大規模 ARRAY のメタデータを自動で使用します。別の機能フラグは不要です。8.7（4.0.4）では、上限が 1,024 以下の列について宣言長と同じ dense 値と配列全体の NULL を処理します。短い値、空配列、上限が 1,024 を超える列のメタデータ要求には互換性エラーが返ります。

`A DOUBLE[3]` の 4 つの値を比較します。アプリでは SQL で得た [ARRAY_LENGTH の結果](/ja/dbms-v2/sql/types/array/#checking-an-array-s-length-and-nulls)と受け取った配列の長さを照合してください。

| 入力 | 実際の長さ | 4.0.4 で確認する点 |
|---|---:|---|
| `[10,NULL,30]` | 3 | 宣言長と同じ配列。中央の要素だけが NULL |
| `[10,30]` | 2 | 短い配列のため 4.0.5 が必要 |
| `[]` | 0 | 空配列のため 4.0.5 が必要 |
| `NULL` | NULL | 配列全体が NULL の状態 |

### ドライバー実装者向けの伝送形式 {#wire-formats-for-driver-implementers}

| 値 | dense 長ヘッダー |
|---|---|
| 1〜1,024 要素 | 従来の 16 ビット長 |
| 空配列 | 16 ビットの `0xFFFE` |
| 1,025〜65,536 要素 | 16 ビットの `0xFFFF` の後に 32 ビットの長さ |

長さは big-endian で、その後にビットマップと要素が続きます。 SQLCLI/JDBC/Python の疎入力は 1,025 要素から、要素 NULL を保つ拡張 dense で送信できます。 Native 4.0.5 の APPEND では配列位置 1,024 から 32 ビット位置形式を使います。

## Native ドライバーでの型情報の更新 {#refresh-type-metadata-in-native-drivers}

{{< dbms_since "v9.0.0" >}}

接続要求と応答がともに 4.0.5 以上なら地域規則、新しい型、動的入力が有効です。サーバーは選択地域の時差切り替え規則を文字列フィールド `0x45` で送ります。

| 段階 | ドライバーの処理 |
|---|---|
| Prepare | `CMD_UNKNOWN_TYPE`（184）は長さとスケールがともに 0 の記述専用の値 |
| NULL | 型の指定なしでは `CMD_NUL_TYPE`（24）。型を指定する場合は入力方向に `0x80` を加え、実際の型と長さ 0 を 2 つ送信 |
| `""` | 方向ビットを設定せず、割り当て長 1、値長 0 |
| Execute | `CMI_P_COLUMNS_ID` があれば先頭行の前に結果メタデータを置き換える。0 行でも適用し、入力メタデータと名前は維持 |
