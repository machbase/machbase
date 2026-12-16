---
type: docs
title: '15.2 共通の連携概念'
weight: 20
toc: true
aliases:
  - /dbms/application-integration/concepts-common/
  - /dbms-9.0/development-tools-integration/concepts-common/
  - /dbms-9.0/application-integration/concepts-common/
---

{{< dbms_since >}}

ドライバーや言語に関係なく適用される、接続、バインディング、トランザクション、大量入力、エラー処理の
原則を説明します。SDK別の関数名と完全なコードは、本章のSDK別ページを参照してください。

<a id="connection-string-authentication"></a>

## 接続文字列と認証

接続にはホスト、ネイティブポート、ユーザー、認証情報を使用します。デフォルトポートは`5656`ですが、
デプロイ環境の`machbase.conf`設定を確認してください。

| 項目 | 確認事項 |
|------|-----------|
| ホスト・ポート | アプリケーションの実行場所からTCP接続できるか |
| ユーザー | 対象データベースとテーブルに必要な最小限の権限 |
| パスワード | 環境変数またはシークレット管理システムで注入 |
| データベース | SDKが初期データベースの選択をサポートするか |
| タイムアウト | 接続・コマンド・読み取り制限をワークロードに合わせて設定 |
| タイムゾーン | SDKとサーバーがサポートするオプション名と適用範囲 |

例の`SYS`/`MANAGER`はローカル検証用です。本番アプリケーションには専用アカウントを作成し、
ソース、コマンド履歴、ログにパスワードを記録しません。

AUTH KEYは、パスワードの代わりに秘密鍵でチャレンジに署名する方式です。鍵形式、ファイル権限、
SDK別オプションは[AUTH KEY認証](/dbms/security-access-control/authentication-auth-key/)と
該当ドライバーのドキュメントを合わせて確認します。

接続プールを使用する場合は、返却した接続の現在のデータベース、セッション設定、開いた文が
次のリクエストに影響しないよう、初期化動作を検証します。

<a id="timezone-connection"></a>

## タイムゾーンと時間値

Machbaseの`DATETIME`はナノ秒精度をサポートします。アプリケーションでは時間値の意味と表現を
分けて管理します。

- 収集時刻の基準タイムゾーン（UTCまたは業務地域）を明示します。
- 文字列をバインドする際は、形式とタイムゾーンをともに固定します。
- エポック値を渡す際は、SDKが要求する単位が秒、ミリ秒、マイクロ秒、ナノ秒のどれかを確認します。
- 検索文字列のタイムゾーンは、接続オプションや`TO_CHAR()`など実際の使用経路で往復テストします。
- 業務規則で`NOW`と`SYSDATE`を混用せず、必要な意味をSQLリファレンスで確認します。

文字列の往復検証では、同じ接続で入力値、検索値、タイムゾーン変更後の検索値を比較します。
関数の詳細は[SQL関数](/dbms/reference/sql/functions/functions-full/)を参照してください。

<a id="prepared-statement"></a>

## プリペアドステートメント

プリペアドステートメント（prepared statement）はSQLの構造と値を分離し、同じSQLを繰り返し
実行する際に使用します。

```text
INSERT INTO sensor_data VALUES (?, ?, ?)
SELECT value FROM sensor_data WHERE name = ? AND time >= ?
```

文を準備した接続と現在のデータベースが変わっていないか確認し、使用後に閉じます。
文キャッシュを提供するSDKでは、キャッシュ範囲、項目の削除ポリシー、データベース切り替え時の
初期化動作を確認します。

CTE、LIMITなど構文の位置によってはパラメータープレースホルダーが許可されない場合があります。
構文エラーが発生したら、値を文字列として連結する前に
[Named Bind Parameter](/dbms/reference/sql/syntax/named-bind-parameter-syntax/)と
該当SDKのプレースホルダーのサポート範囲を確認します。

<a id="parameter-binding"></a>

## パラメーターバインディング

| 値の種類 | 推奨方式 |
|---------|-----------|
| 整数・実数 | 言語の固定幅型とSQL型の範囲を合わせる |
| 文字列 | エンコーディングと最大長を確認 |
| DATETIME | SDKの時間オブジェクトまたは明示されたエポック単位を使用 |
| NULL | 言語別のNULL表現とSQL型をともに指定 |
| DECIMAL | 文字列変換よりSDKの正確な固定小数点型を優先 |
| バイナリ・IP | SDKが要求するバイト配列または専用型を使用 |

位置指定のプレースホルダー`?`は出現順に値をバインドします。名前付きプレースホルダー`:name`は
対応するサーバーとSDKでのみ使用し、同名の繰り返し処理規則を確認します。識別子やSQLキーワードは
値パラメーターとしてバインドできないため、許可リストで検証してからSQLを組み立てます。

<a id="dml-affected-rows"></a>

## DMLの影響行数

`INSERT`、`UPDATE`、`DELETE`の後はSDKが返す影響行数を確認します。成功応答だけで業務対象が
実際に変更されたと考えないでください。

- 単一行の変更では期待値が1か確認します。
- 0件の場合、条件に一致する行がないか、すでに同じ変更が反映されているか確認します。
- 権限不足や非サポートのDMLでは、影響行数とは別にエラーコードと例外を確認します。
- 一括変更では、実行前に同じ条件の`COUNT(*)`で範囲を確認します。
- AppendではSQLの影響行数の代わりに、close・サーバー処理応答の成功件数と失敗件数を確認します。

<a id="transaction"></a>

## トランザクション

明示的な`BEGIN`、`COMMIT`、`ROLLBACK`はTRANSACTIONテーブルのリレーショナルDMLで使用します。
LOG・TAGのAppendを同じロールバック単位とは考えないでください。

1. 使用するSDKがトランザクションAPIを提供するか確認します。
2. 提供しない場合は、サポートされるSQL制御文を同じ接続で実行します。
3. エラー時にロールバックして接続を再利用できるか確認します。
4. 接続プールへの返却前に未完了のトランザクションが残らないようにします。
5. 複数のテーブルタイプを混在させる作業では、各文のコミット範囲を事前に検証します。

完全なSQL例は
[TRANSACTIONテーブルのトランザクション](/dbms/rdb-table-usage/transaction/)を参照してください。

<a id="append-api-batch"></a>

## Append APIとバッチ

入力方式の選択と結果確認項目は[データの入力とエクスポート](../data-input-load-export/)、
クライアント・テーブルタイプ別のAppendの利用条件は
[SDK Appendサポート表](../sdk-support-scope/#append-table-type-matrix)で扱います。
Append接続は通常のクエリ接続と分け、フラッシュ・クローズと失敗行を確認します。

<a id="error-handling-retry"></a>

## エラー処理と再試行

エラーは、接続、認証・権限、SQL・スキーマ、データ、リソース不足に分類します。

- 接続切断と一時的なタイムアウトだけを、回数を制限し待機時間を設けて再試行します。
- 認証失敗、権限不足、構文エラー、型エラーは、修正前に自動再試行しません。
- 再試行前に文・カーソル・Appendハンドルと接続を解放します。
- INSERTの再試行では業務キーや重複処理ポリシーで冪等性を確保します。
- サーバーのエラーコードとメッセージは記録し、認証情報と機密の生データは除去します。
- 接続プール内でエラーになった接続は、有効性検査後に返却するか破棄します。

運用エラーの分類と診断手順は[トラブルシューティング](/dbms/troubleshooting/)を参照してください。

## 準備文と型推論 {#bind90}

{{< dbms_since "v9.0.0" >}}

1回の要求で1文を送ります。準備時に各入力の型を周囲の式から推論します。id は INTEGER、tm は DATETIME です。

| SQL | 入力型 |
|---|---|
| `id = ?` | INTEGER |
| `tm BETWEEN ? AND ?` | DATETIME, DATETIME |
| `LIMIT ? OFFSET ?` | LONG, LONG |
| `CAST(? AS TIME(6))` | TIME(6) |
| `? + ?` | UNKNOWN, UNKNOWN |

UNKNOWN は実行時の値で決まります。結果型が変わる場合があるため実行ごとにメタデータを確認します。NULL だけで決まらなければ型付き NULL または CAST を使います。[Python
の例](../python/#bind90)

## 実行の取り消しと接続の再利用 {#cancel90}

{{< dbms_since "v9.0.0" >}}

同期実行は別スレッドから取り消します。元の呼び出しが完了するまで文と接続を保持します。元の呼び出しで3027が返れば取り消し完了です。実行が先に終わった場合は通常の結果を使います。

Native 4.0.5
以降で取り消しキーを受け取った接続は再ログインせず次の文を実行できます。配列実行では処理済みの行が残るため再試行前に各行を確認します。完了を待ち設定を復元してから接続をプールに返します。

[Embedded の型と診断](./embedded/)

### 段階別の取り消し確認

準備、実行、配列実行、FETCH 中に取り消せます。遅れて到着した要求は次の文に影響しません。文指定は対象文だけ、接続指定は現在の要求を対象にします。SQLCLI は HY008 を返します。JDBC
は実行前に setQueryTimeout(5) で5秒を指定できます。

[SQLCLI](../cli-odbc/#cancel-example) · [JDBC](../jdbc/#cancel-example) · [Node.js](../node-js-typescript/#cancel-example) · [.NET](../net-connector/#cancel-example) · [Go](../go/#cancel-example)

## 入力と結果のメタデータ {#param90}

{{< dbms_since "v9.0.0" >}}

id は INTEGER、price は DECIMAL(12,3) です。同名でも出現位置ごとに型があり、名前で渡した値は各位置で検証します。

| SQL | Prepare |
|---|---|
| `id = :x OR price = :x` | INTEGER, DECIMAL(12,3) |
| `id + 1 = ?` | LONG |
| `price IN (?, ?)` | DECIMAL(12,3), DECIMAL(12,3) |
| `TO_DATE(?, ?)` | VARCHAR, VARCHAR |
| `? + 1` | INTEGER |
| `ABS(?)`, `? IS NULL` | UNKNOWN |

INSERT と UPDATE は入力先の列型を確認します。前回実行の型は引き継ぎません。Native 4.0.4 以前では未確定型が VARCHAR(255)
になるか準備に失敗することがあるため各項に CAST を指定します。

| SQL | 値 | 結果 |
|---|---|---|
| `SELECT ? + ?` | 1, NULL | NULL |
| `SELECT ? IS NULL` | NULL | TRUE |
| `SELECT ?` | NULL | 2851 / 42P18 |
| `SELECT ?` | TypedNull("DATE") | DATE NULL |
| `SELECT CAST(? AS INTEGER)` | NULL | INTEGER NULL |

| SDK | Prepare | Execute |
|---|---|---|
| SQLCLI | SQLDescribeParam, SQL_UNKNOWN_TYPE | SQLDescribeCol |
| Embedded | MachParamInfo, MACH_DATA_TYPE_UNKNOWN | MachColumnType |
| JDBC | getParameterMetaData(), UNKNOWN, Types.OTHER | ResultSet.getMetaData() |
| Python | describe_parameters(sql) | cur.column_metadata |
| Node.js | stmt.getParameters(), spinerType | stmt.getColumns() |
| .NET | Prepare(), GetParameterType(0), MachDBType.UNKNOWN | reader.GetFieldType(0) |

SQLCLI と JDBC の引数番号は1、他の位置は0からです。JDBC の Types.OTHER は VECTOR も含むため型名も確認します。.NET は明示的に Prepare
したパラメーター付きの文で Native バインドを使います。

## 期間とページ件数のバインド {#paging90}

{{< dbms_since "v9.0.0" >}}

[共通データ](../../reference/sql/syntax/select-syntax/#order90)を準備します。最初の要求は1行飛ばして 2、3 を返します。

[JDBC](../jdbc/prepared-types/#paging90) · [Python](../python/#paging90) · [Node.js](../node-js-typescript/#paging90) · [.NET](../net-connector/#paging90)
