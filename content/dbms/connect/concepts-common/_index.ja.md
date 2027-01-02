---
type: dbms
title: 接続・バインド・トランザクションの基本
description: 1 つのリクエストのどこまで同じ接続を使い、失敗したときにどこからやり直すかを決めます。
nextstep: connect/sdk-support-scope
weight: 20
toc: true
aliases:
  - /dbms/development-tools-integration/concepts-common/
  - /dbms/application-integration/concepts-common/
  - /dbms-9.0/development-tools-integration/concepts-common/
  - /dbms-9.0/application-integration/concepts-common/
---

{{< dbms_since >}}

**接続**はアプリとサーバーが要求をやり取りする経路です。**セッション**は認証済み利用者や選択中の DB など、サーバーが接続ごとに保持する状態です。**バインド**では準備した SQL のプレースホルダーに実行時の値を渡します。

**トランザクション**は複数の変更をまとめて確定・取消する単位です。接続プールを使う場合も、開始から終了まで同じ物理接続で処理します。

## いつまで同じ接続を使うか {#how-long-should-you-keep-a-connection}

例えばダッシュボードで利用者が設備 A、B の順に選ぶとします。SQL を一度準備すれば、センサー名だけを変えて再実行できます。最初の結果を読み取り中なら、そのステートメントの結果を先に閉じます。

{{< dbms-path "1 つの要求で使うリソース" "接続を確保" "SQL の準備とバインド" "実行" "結果と診断情報を取得" "閉じて返却" >}}

| 操作 | 同じ物理接続で完了する範囲 | 接続を返す前の確認 |
|---|---|---|
| 通常の SELECT | 実行から最後の行の受信まで | 未処理の結果とカーソルを閉じる |
| プリペアドステートメントの再利用 | 準備、バインド、実行、結果の読み取り | 前の結果を閉じてからパラメーターを変更 |
| トランザクション | BEGIN から COMMIT または ROLLBACK まで | 未確定の変更、エラー、取り消された呼び出しを確認 |
| APPEND | ハンドルの作成からフラッシュとクローズまで | サーバーの成功・失敗件数と未送信の行を照合 |
| 取り込み前の検証 | VALIDATE 実行、結果のクローズ、エラービューの参照 | 診断情報を保存してセッションを初期化 |

各言語の最小限のプログラムは[最初の接続例](/ja/dbms/connect/#sdk)を参照してください。

## TCP データ転送と接続の終了 {#tcp-transfer}

ダッシュボードでセンサー値を繰り返し取得するとき、1 回の応答が複数のフレームに分かれることがあります。
Machbase は対応環境で CMI の TCP 接続に `TCP_NODELAY` を自動適用します。
先に送ったデータの受信確認を待つために後続の小さなフレームの送信が遅れる現象を軽減します。

| 項目 | 適用時点 | 動作 |
|---|---|---|
| `TCP_NODELAY` | データ送信中 | 小さなデータの即時送信を要求します。サーバー側の設定は不要です。 |
| [`TCP_LINGER_TIMEOUT`](/ja/dbms/reference/configuration/configuration/#tcp-linger-timeout) | サーバーが TCP 接続を閉じるとき | 未送信データの送信を待つ時間を指定します。 |
| `SESSION_QUERY_TIMEOUT_SEC` | SQL 実行中 | クエリの実行時間を制限します。 |
| `SESSION_IDLE_TIMEOUT_SEC` | セッションのアイドル時 | 未使用のセッションを維持する時間を制限します。 |

最終行まで読み取って結果を閉じた後、接続をプールに返します。プールが物理接続を維持する場合、
返却時に `TCP_LINGER_TIMEOUT` は適用されません。読み取りの途中で切断して失った行は、
終了時の待ち時間を延ばしても復元できません。

<a id="connection-string-authentication"></a>

## 接続文字列と認証 {#connection-strings-and-authentication}

接続にはホスト、ネイティブポート、ユーザー、認証情報を使用します。デフォルトポートは `5656` ですが、デプロイ環境の `machbase.conf` 設定を確認してください。

| 項目 | 確認事項 |
|------|-----------|
| ホスト・ポート | アプリケーションの実行場所から TCP 接続できるか |
| ユーザー | 対象データベースとテーブルに必要な最小限の権限 |
| パスワード | 環境変数またはシークレット管理システムで注入 |
| データベース | SDK が初期データベースの選択をサポートするか |
| タイムアウト | 接続・コマンド・読み取り制限をワークロードに合わせて設定 |
| タイムゾーン | SDK とサーバーがサポートするオプション名と適用範囲 |

例の `SYS`/`MANAGER` はローカル検証用です。本番アプリケーションには専用アカウントを作成し、ソース、コマンド履歴、ログにパスワードを記録しません。

AUTH KEY は、パスワードの代わりに秘密鍵でチャレンジに署名する方式です。鍵形式、ファイル権限、
SDK 別オプションは[AUTH KEY 認証](/ja/dbms/operations/security/authentication-auth-key/)と該当ドライバーのドキュメントを合わせて確認します。

プールから借りた接続に前の利用者のデータベースやタイムゾーンが残っている場合があります。プールの初期化範囲を確認し、[データベースの選択](/ja/dbms/operations/admin/multi-database/)、開いたままのステートメント、セッション設定を点検します。要求ごとに別の接続を使うと、同じユーザー名でも前の接続の診断情報は読めません。

<a id="timezone-connection"></a>

## タイムゾーンと時間値 {#time-zones-and-time-values}

Machbase の `DATETIME` はナノ秒精度をサポートします。アプリケーションでは時間値の意味と表現を分けて管理します。

- 収集時刻の基準タイムゾーン（UTC または業務地域）を明示します。
- 文字列をバインドする際は、形式とタイムゾーンをともに固定します。
- エポック値を渡す際は、SDK が要求する単位が秒、ミリ秒、マイクロ秒、ナノ秒のどれかを確認します。
- 検索文字列のタイムゾーンは、接続オプションや `TO_CHAR()` など実際の使用経路で往復テストします。
- 業務規則で `NOW` と `SYSDATE` を混用せず、必要な意味を SQL リファレンスで確認します。

文字列の往復検証では、同じ接続で入力値、検索値、タイムゾーン変更後の検索値を比較します。関数の詳細は[SQL 関数](/ja/dbms/sql/functions/functions-full/)を参照してください。

<a id="prepared-statement"></a>

## 同じ SQL を繰り返し実行する {#prepared-reuse}

プリペアドステートメント（prepared statement）は SQL の構造と値を分離し、同じ SQL を繰り返し実行する際に使用します。

```text
INSERT INTO sensor_data VALUES (?, ?, ?)
SELECT value FROM sensor_data WHERE name = ? AND time >= ?
```

文を準備した接続と現在のデータベースが変わっていないか確認し、使用後に閉じます。文キャッシュを提供する SDK では、キャッシュ範囲、項目の削除ポリシー、データベース切り替え時の初期化動作を確認します。

CTE、LIMIT など構文の位置によってはパラメータープレースホルダーが許可されない場合があります。構文エラーが発生したら、値を文字列として連結する前に
[Named Bind Parameter](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)と該当 SDK のプレースホルダーのサポート範囲を確認します。

<a id="parameter-binding"></a>

## パラメーターの型とバインド {#bind-types}

| 値の種類 | 推奨方式 |
|---------|-----------|
| 整数・実数 | 言語の固定幅型と SQL 型の範囲を合わせる |
| 文字列 | エンコーディングと最大長を確認 |
| DATETIME | SDK の時間オブジェクトまたは明示されたエポック単位を使用 |
| NULL | 言語別の NULL 表現と SQL 型をともに指定 |
| DECIMAL | 文字列変換より SDK の正確な固定小数点型を優先 |
| バイナリ・IP | SDK が要求するバイト配列または専用型を使用 |

位置指定のプレースホルダー `?` は出現順に値をバインドします。名前付きプレースホルダー `:name` は対応するサーバーと SDK でのみ使用し、同名の繰り返し処理規則を確認します。識別子や SQL キーワードは値パラメーターとしてバインドできないため、許可リストで検証してから SQL を組み立てます。

<a id="dml-affected-rows"></a>

## DML の影響行数 {#dml-affected-row-counts}

`INSERT`、`UPDATE`、`DELETE` の後は SDK が返す影響行数を確認します。成功応答だけで業務対象が実際に変更されたと考えないでください。

- 単一行の変更では期待値が 1 か確認します。
- 0 件の場合、条件に一致する行がないか、すでに同じ変更が反映されているか確認します。
- 権限不足や未対応の DML では、影響行数とは別にエラーコードと例外を確認します。
- 一括変更では、実行前に同じ条件の `COUNT(*)` で範囲を確認します。
- Append では SQL の影響行数の代わりに、close・サーバー処理応答の成功件数と失敗件数を確認します。

<a id="transaction"></a>

## トランザクション {#transaction-2}

{{< dbms_version_status "changed" "v9.0.0" >}}
9.0 Standard では、対象の DDL がスキーマ変更前に先行する DML をコミットする場合があります。明示的なトランザクションでも、スキーマ変更エラーで先行する DML がすべて取り消されたとは限りません。[DDL とトランザクションの境界](/ja/dbms/tables/transaction/transaction/#ddl90)で確認してください。

明示的な `BEGIN`、`COMMIT`、`ROLLBACK` は TRANSACTION テーブルのリレーショナル DML で使用します。
LOG・TAG の Append を同じロールバック単位とは考えないでください。

1. 使用する SDK がトランザクション API を提供するか確認します。
2. 提供しない場合は、サポートされる SQL 制御文を同じ接続で実行します。
3. エラー時にロールバックして接続を再利用できるか確認します。
4. 接続プールへの返却前に未完了のトランザクションが残らないようにします。
5. 複数のテーブルタイプを混在させる作業では、各文のコミット範囲を事前に検証します。

完全な SQL 例は
[TRANSACTION テーブルのトランザクション](/ja/dbms/tables/transaction/transaction/)を参照してください。

<a id="append-api-batch"></a>

## Append と SQL バッチ {#append-batch}

入力方法の選択と結果の確認項目は[データの取り込みと出力](/ja/dbms/connect/data-input-load-export/)、クライアントとテーブルの種類ごとの Append 対応は[SDK の Append 対応表](/ja/dbms/connect/sdk-support-scope/#append-table-type-matrix)を参照してください。Append 用の接続は通常のクエリ用と分け、フラッシュ、クローズの結果と失敗した行を確認します。

## 検証結果と取り込み件数 {#validation}

{{< dbms_since "v9.0.0" >}}

ファイルの検証後に別の接続から診断情報を読むと、結果が空だったり他の実行の情報が表示されたりします。次の作業は同じ接続で完了させてください。

1. `VALIDATE COPY` または `VALIDATE INSERT` の要約を 1 行読み取り、結果を閉じます。検証で実際に保存される行はありません。
2. [診断ビュー](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors)で `EXECUTION_ID`、`TARGET_TABLE`、`STATUS` と拒否された行を確認します。準備段階で SQL エラーが発生した場合は前回の結果が残っていることがあります。
3. `ON ERROR IGNORE` で実際にデータを取り込んだら、`APPLY_STATUS` でコミット状態も確認します。通常の取り込みや `ON ERROR STOP` では前回の診断情報が残る場合があります。
4. 必要な情報を記録し、接続を返す前に `ALTER SESSION SET CLEAR_INSERT_ERRORS=ON` を実行します。新しい診断情報が必要なら対象の操作を再実行します。

エラープレビューは入力値を追加で収集するオプションです。基本の診断情報はプレビューを有効にしなくても取得できます。[JDBC・Python・Go の例](/ja/dbms/files/read/clients/#validate-client)を参照してください。

<a id="error-handling-retry"></a>

## エラー処理と再試行 {#error-handling-and-retries}

エラーは、接続、認証・権限、SQL・スキーマ、データ、リソース不足に分類します。

- 接続切断と一時的なタイムアウトだけを、回数を制限し待機時間を設けて再試行します。
- 認証失敗、権限不足、構文エラー、型エラーは、修正前に自動再試行しません。
- 再試行前に文・カーソル・Append ハンドルと接続を解放します。
- INSERT の再試行では業務キーや重複処理ポリシーで冪等性を確保します。
- サーバーのエラーコードとメッセージは記録し、認証情報と機密の生データは除去します。
- 接続プール内でエラーになった接続は、有効性検査後に返却するか破棄します。

| 症状 | 次の対応 |
|---|---|
| 接続前のタイムアウト | IP アドレス、ネイティブポート、Broker の状態から確認 |
| SQL 実行中のキャンセル要求 | 元の呼び出しが完了したこととエラー番号を確認し、接続を再利用するか判断 |
| 送信後に応答がない | 一部の行が保存済みの可能性があるため、業務キーで照合し、不足分だけを再送 |
| 構文・権限・型のエラー | 入力や権限を修正し、同じ範囲の少量の要求で再検証 |

[症状別の診断](/ja/dbms/troubleshooting/)と[SQLSTATE の分類](/ja/dbms/reference/sqlstate/)を参照してください。

## プリペアドステートメントと型推論 {#bind90}

{{< dbms_since "v9.0.0" >}}

1 つの要求で 1 つの文を送信します。準備段階では、各疑問符の前後の式から入力型を決定します。次の例で id は INTEGER、tm は DATETIME です。

| SQL | 入力型 |
|---|---|
| `id = ?` | INTEGER |
| `tm BETWEEN ? AND ?` | DATETIME, DATETIME |
| `LIMIT ? OFFSET ?` | LONG, LONG |
| `CAST(? AS TIME(6))` | TIME(6) |
| `? + ?` | UNKNOWN, UNKNOWN |

UNKNOWN は実行時の値で決まります。結果型が変わる場合があるため実行ごとにメタデータを確認します。NULL だけで決まらなければ型付き NULL または CAST を使います。[Python
の例](/ja/dbms/connect/python/#bind90)

## 実行の取り消しと接続の再利用 {#cancel90}

明示的トランザクションのキャンセルやタイムアウト後は、接続をプールに返す前に[トランザクションとカーソルの状態](/ja/dbms/tables/transaction/transaction/#cancel-recovery)を確認してください。

{{< dbms_since "v9.0.0" >}}

同期実行の取り消しは別のスレッドから要求します。取り消し API が戻っても、元の呼び出しが完了するまで接続と文を保持してください。元の呼び出しが 3027 を返せば取り消し完了です。実行が先に終わった場合は通常の結果を使います。

Native 4.0.5
以降で取り消しキーを受け取った接続は再ログインせず次の文を実行できます。配列実行では処理済みの行が残るため再試行前に各行を確認します。完了を待ち設定を復元してから接続をプールに返します。

### 段階別の取り消し確認 {#check-cancellation-by-stage}

準備、実行、配列実行、FETCH 中に取り消せます。遅れて到着した要求は次の文に影響しません。文指定は対象文だけ、接続指定は現在の要求を対象にします。SQLCLI は HY008 を返します。JDBC
は実行前に setQueryTimeout(5) で 5 秒を指定できます。

[SQLCLI](/ja/dbms/connect/cli-odbc/#cancel-example) · [JDBC](/ja/dbms/connect/jdbc/#cancel-example) · [Node.js](/ja/dbms/connect/node-js-typescript/#cancel-example) · [.NET](/ja/dbms/connect/net-connector/#cancel-example) · [Go](/ja/dbms/connect/go/#cancel-example)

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
| JDBC | getParameterMetaData(), UNKNOWN, Types.OTHER | ResultSet.getMetaData() |
| Python | describe_parameters(sql) | cur.column_metadata |
| Node.js | stmt.getParameters(), spinerType | stmt.getColumns() |
| .NET | Prepare(), GetParameterType(0), MachDBType.UNKNOWN | reader.GetFieldType(0) |

SQLCLI と JDBC の引数番号は 1、他の位置は 0 からです。JDBC の Types.OTHER は VECTOR も含むため型名も確認します。.NET は明示的に Prepare
したパラメーター付きの文で Native バインドを使います。

## 期間とページ件数のバインド {#paging90}

{{< dbms_since "v9.0.0" >}}

[共通データ](/ja/dbms/sql/syntax/select-syntax/#order90)を準備して各言語の例を実行します。最初のページ要求では 1 行飛ばして 2 と 3 を返します。

[JDBC](/ja/dbms/connect/jdbc/prepared-types/#paging90) · [Python](/ja/dbms/connect/python/#paging90) · [Node.js](/ja/dbms/connect/node-js-typescript/#paging90) · [.NET](/ja/dbms/connect/net-connector/#paging90)

各ドライバーで整数を渡すと行数はそのまま適用されます。浮動小数点の場合は[ページングの丸め規則](/ja/dbms/sql/syntax/select-syntax/#page-binds)を確認してください。
