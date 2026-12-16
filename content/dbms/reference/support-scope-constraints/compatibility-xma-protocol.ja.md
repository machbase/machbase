---
type: docs
title: '20.6.9 サーバーとSDKの互換性'
weight: 90
toc: true
aliases:
  - /dbms-9.0/reference/support-scope-constraints/compatibility-xma-protocol/
---

{{< dbms_since >}}

MachbaseサーバーとSDKのバージョンが異なる場合、基本的な接続は可能でも、最新の認証、メタデータ、
名前付きバインドパラメーターの機能が制限される場合があります。この節では、サーバーとSDKの
バージョンの組み合わせ別のサポート範囲とアップグレード順序を説明します。

## サーバーとSDKのバージョン互換表

| サーバーバージョン | 8.5クライアントドライバー | 8.7.0クライアントドライバー |
|-----------|:---------------------:|:---------------------:|
| **8.7.0サーバー** | 限定的な互換性 | 完全互換 |
| **8.5サーバー** | 完全互換 | 後方互換、8.7.0の名前指定APIは非対応 |

- **完全互換**: 同じバージョンの組み合わせです。実際に使用できる機能はEdition、テーブルタイプ、SDKのサポート範囲によって異なり、その機能を含むビルドを使用する必要があります。
- **限定的な互換性**: 基本的な接続は可能ですが、AUTH KEYの拡張など8.7.0の新機能が動作しない場合があります。
- **後方互換**: 8.5サーバーの範囲内の機能のみ使用できます。

## Machbase 8.7.0 SDKの主な変更点

{{< dbms_since "v8.7.0" >}}

### AUTH KEY認証の拡張

8.7.0ではAUTH KEYのチャレンジ認証方式を拡張しました。

- 対応する署名方式: `ECDSA`、`RSA_PKCS1_V15`、`RSA_PSS`
- 8.5以前のドライバーでは、新しい署名方式`RSA_PSS`をサポートしない場合があります。
- AUTH KEY認証を使用する場合は、ドライバーを8.7.0に更新してください。

```text
-- AUTH KEYを登録（サーバー）
ALTER USER app_user ADD AUTH KEY (
    KEY='-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n',
    VALID_BEFORE='2047-12-31'
);
```

### 接続文字列の互換性

Machbase SQLCLIとODBCのAUTH KEY関連パラメーター:

```ini
AUTH_MODE=CHALLENGE;
AUTH_KEY_FILE=./private_key.pem;
AUTH_SIG_SCHEME=ECDSA;
```

8.5ドライバーでは`AUTH_SIG_SCHEME`パラメーターを無視する場合があります。

### Nullableメタデータ

結果列がNULLを許容するか確認するAPIと、サーバー・SDKの組み合わせ別の制約は
[Nullableメタデータのサポート範囲](/dbms/development-tools-integration/sdk-support-scope/#support-scope-sdk-nullable-metadata)を
参照してください。互換性を確認するときは、サーバーとクライアントの両方のバージョンを記録します。

### Named Bind Parameter

名前付きパラメーターをサーバーのプリペアドステートメントへ渡すか、位置順にバインドするか、
クライアントでSQL文字列へ変換するかはSDKによって異なります。
[SDK機能のサポート範囲](/dbms/development-tools-integration/sdk-support-scope/#support-scope-sdk-transaction-prepare-bind)で
使用するクライアントの動作を確認してください。

### ARRAYと選択列Append

数値 ARRAY と選択列 APPEND は 8.7 から利用できます。9.0 では [Native バージョン別の対応](#array-extension-negotiation)を確認してください。

ARRAYのSQL要素位置とMachbase専用SDKのpositionは0始まりです。従来の1始まりのSQL、
疎なオブジェクト、添字付きAppendターゲットでは、各位置を1減らしてください。保存データと
密なARRAYの要素順序は変わりません。JDBCのパラメーター序数や`java.sql.Array`のスライスなど、
標準APIが定義する1始まりの位置は変更対象ではありません。

Cluster Editionでは、coordinator、broker、warehouseをすべてARRAYに対応した同じDBMS 8.7.0ビルドに
そろえます。バージョンが混在する状態では、ARRAY DDLやARRAYデータを使用する操作を開始しないでください。

SQLとSDK別の要件は、[数値ARRAY型](/dbms/reference/sql/types/array/)と
[Sparse ARRAYと選択列Append API](/dbms/development-tools-integration/data-input-load-export/array-append/)を参照してください。

## SDKバージョンの確認

JDBC:

```java
Connection conn = DriverManager.getConnection(url, props);
DatabaseMetaData meta = conn.getMetaData();
System.out.println("Driver: " + meta.getDriverVersion());
```

Machbase SQLCLI:

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

ODBC:

```c
SQLGetInfo(conn, SQL_DRIVER_VER, buf, sizeof(buf), NULL);
```

## アップグレードの推奨事項

1. サーバーとSDKを同じバージョン（8.7.0）へ一緒にアップグレードしてください。
2. SDKを段階的にアップグレードする場合、その期間中の8.5 SDKから8.7.0サーバーへの接続は限定的な互換性となります。
3. AUTH KEY認証を使用する場合は、最初にSDKをアップグレードしてください。
4. Nullableメタデータをアプリケーションのロジックで使用する場合は、サーバーとSDKの両方を8.7.0へアップグレードしてください。
5. Named Bind Parameterの名前指定SDK APIを使用する場合は、サーバーとSDKの両方を8.7.0へアップグレードしてください。
6. ARRAYまたは選択列Appendを使用する場合は、サーバーをMachbase DBMS 8.7.0に、クライアントを対応機能を含むSDKビルドにアップグレードしてください。Cluster Editionでは全ノードをそろえます。

## 実際の空値の転送 {#실제-빈-값의-전송}

{{< dbms_since "v9.0.0" >}}

| 入力 | 意味 |
|---|---|
| SQLリテラル `''` | 従来のSQL NULL |
| SQLCLIの明示長0 | protocol 4.0.5対応構成での実際の空入力 |
| SQLCLI SQL_NULL_DATA | SQL NULL |
| SQLCLI SQL_NTSの空文字列 | 従来のNULL規則 |
| JDBC setString("") / setText("") | 従来のNULL規則 |
| JDBC長0のstream / 空byte配列 | protocol 4.0.5対応構成での実際の空入力 |

サーバーとドライバーの両方が4.0.5に対応する必要があります。
旧サーバーへ実際の空bindを送れない新ドライバーは未対応エラーを返し、NULLで代用しません。
既存ドライバーのNULL bind規則は変わりません。パッケージ版とプロトコル番号は別の値です。
UTF-8境界での切り詰めや文字コード関数が作る実際の空結果は、SQL NULLと区別して受け取ります。
取得・変換で空値を保てても、保存形式が対応しなければINSERTはエラーです。
Clusterは該当関数に対応する同じ版で構成します。
[SQLCLI](../../../development-tools-integration/cli-odbc/)と
[JDBCバインド](../../../development-tools-integration/jdbc/prepared-types/)も参照してください。

## 9.0 の数値 ARRAY と Native バージョン {#array-extension-negotiation}

{{< dbms_since "v9.0.0" >}}

サーバーと SDK がともに Native 4.0.5 以上なら可変長と大きな ARRAY のメタデータを自動的に使用します。個別の機能フラグは不要です。8.7（4.0.4）は上限1,024以下で宣言長と同じ dense 値と配列全体の NULL に対応します。短い値、空配列、上限1,024超のメタデータは互換性エラーになります。

| 値 | dense長ヘッダー |
|---|---|
| 1〜1,024要素 | 従来の16ビット長 |
| 空配列 | 16ビット0xFFFE |
| 1,025〜65,536要素 | 16ビット0xFFFFに続く32ビット長 |

長さはbig-endianで、その後にビットマップと要素が続きます。
SQLCLI/JDBC/Pythonの疎入力は1,025要素から、要素NULLを保つ拡張denseで送信できます。
Native 4.0.5 の APPENDでは配列位置1,024から32ビット位置形式を使います。

## Native ドライバーでの型情報の更新

{{< dbms_since "v9.0.0" >}}

接続要求と応答がともに 4.0.5 以上なら地域規則、新しい型、動的入力が有効です。サーバーは選択地域の時差切り替え規則を文字列フィールド `0x45` で送ります。

| 段階 | ドライバーの処理 |
|---|---|
| Prepare | `CMD_UNKNOWN_TYPE` (184) は長さと scale が 0 の記述専用値 |
| NULL | 型なしは `CMD_NUL_TYPE` (24)。型付きは方向に `0x80` を設定し実際の型を送り両方の長さを 0 にする |
| `""` | ビットを設定せず割り当て長 1、値長 0 |
| Execute | `CMI_P_COLUMNS_ID` があれば0行でも読み取り前に結果情報を更新。入力情報と名前は維持 |
