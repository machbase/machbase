---
type: dbms
title: JDBC の移行とトラブルシューティング
weight: 60
toc: true
description: Java の接続、セーブポイント、バインド、ネットワークのエラーを症状ごとに調べ、旧ドライバーとの動作の違いを確認します。
nextstep: reference/error-codes
aliases:
  - /dbms/development-tools-integration/jdbc/migration-troubleshooting/
  - /dbms/reference/sdk-api/jdbc/migration-troubleshooting/
  - /dbms-9.0/development-tools-integration/jdbc/migration-troubleshooting/
  - /dbms-9.0/reference/sdk-api/jdbc/migration-troubleshooting/
---

{{< dbms_since >}}

エラーを調べるときは**どの接続のどの段階で失敗したか**をまず記録します。読み取り失敗とコミット応答の消失では、その後の対応が異なります。

| 症状 | 原因の確認と対応 |
|---|---|
| `No suitable driver` | [クラスパスと URL](#driver)を確認 |
| SQLState `0A000` | [サーバーと JAR の対応機能](#unsupported)を照合 |
| SQLState `25000` または `3B001` | [自動コミットとセーブポイントの有効期間](/ja/dbms/connect/jdbc/transaction-pooling/#savepoint)を確認 |
| コミット直後にクエリのカーソルが閉じる | [コミット前に結果を読み切る](#resultset-closes-after-commit) |
| SQLState が `08` で始まるネットワークエラー | [接続を破棄して処理結果を確認](#network) |
| 接続返却後に SQLState `08003` が発生 | [新しい接続とその接続で作ったオブジェクトを使用](#closed) |

Machbase JDBC は Java 8 と JDBC 4.2 を基準とし、バージョンの通知、メタデータ、型変換、トランザクション、リソースの管理を標準の JDBC 仕様に合わせています。以前の動作に依存するアプリケーションは次の違いを確認してください。

SQL のセーブポイントは 1 つの接続の Statement で実行できます。明示的な SQL の BEGIN から COMMIT または全体の ROLLBACK まで同じ接続を使用します。`DatabaseMetaData.supportsSavepoints()` は JDBC API が対応しているかどうかを示します。

## 旧ドライバーからの移行 {#migrate-from-an-earlier-driver}

| 領域 | 現在の動作 | アプリケーションの確認事項 |
|------|-----------|------------------------|
| Java/JDBC 基準 | Java 8 バイトコード、JDBC 4.2 を報告 | 実行 JDK は Java 8 以降を使用します。|
| ドライバーバージョン | `3.0.0`、9.0 に同梱の `3.1.0` など | [実際にアプリに読み込まれたバージョン](/ja/dbms/connect/jdbc/#first-query)を記録します。|
| 自動検出 | JDBC サービスプロバイダーを提供 | 明示的な `Class.forName()` は任意です。|
| ParameterMetaData | JDBC の precision、DB 型名、Java クラスを返す | precision の型別の意味を確認し、保存バイト数とは解釈しません。|
| トランザクション | 遅延 `BEGIN`、実際の commit/rollback | Standard の TRANSACTION 操作を明示的に完了します。|
| holdability | `CLOSE_CURSORS_AT_COMMIT` | コミット後に ResultSet を再検索します。|
| DatabaseMetaData | 標準結果構造とサポート機能を返す | ドライバー固有の列番号ではなく標準列名を使用します。|
| 型 API | typed `getObject()`, `JDBCType`, Boolean, unsigned, LOB | メタデータの Java クラスで検索・バインドします。|
| エラー | 不正な状態で標準 `SQLException` を返す | SQLState でエラーを分岐します。|
| タイムアウト | クエリ・ネットワークのタイムアウトをサポート | ネットワークタイムアウト後は接続を破棄します。|
| 接続プール | 論理接続の貸し出し期間と状態初期化 | 閉じたハンドルやメタデータを再利用しません。|
| 生成キー | Standard の単一 INSERT の ROWID を返す | `getGeneratedKeys()` の `ROWID` を読み取ります。|

名前付きバインドは対応するサーバーで使用します。未対応の旧サーバーでは SQLState `0A000` になるため、位置指定パラメーター `?` に切り替えてください。

## 未対応機能 {#unsupported-features}

旧版の JDBC 3.0.0 には `Connection.setSavepoint()` などの JDBC セーブポイント API がありません。9.0 と JDBC 3.1.0 の組み合わせでは、`supportsSavepoints()` が `true` の接続で[この API を使用できます](/ja/dbms/connect/jdbc/transaction-pooling/#savepoint)。実際の接続で事前に確認してください。

次の JDBC 任意機能はサポートしません。

- XA と分散トランザクション
- ストアドプロシージャと CallableStatement の成功経路
- スクロール可能または更新可能な ResultSet
- ステートメントプーリング
- 複数の結果セットを同時に開く機能
- Struct、Ref、SQLXML、UDT 型マッピング
- 専用 NClob ストレージとファクトリー
- Machbase 専用 RowSet プロバイダー
- JDBC 4.3 のシャーディングとリクエスト境界 API

Machbase DBMS 8.7.0 と ARRAY 対応 JDBC ビルドでは、`java.sql.Array`、`createArrayOf()`、
`setArray()` を使用できます。旧ドライバーの ARRAY 未対応の説明は適用せず、
[ARRAY と選択列 Append](/ja/dbms/connect/jdbc/append-api/#array-and-selected-columns)のバージョンとインデックス基準を確認します。

未対応機能は通常、`SQLFeatureNotSupportedException` と SQLState `0A000` を返します。機能を呼び出す前に DatabaseMetaData の機能情報を確認します。

## `No suitable driver` {#driver}

**症状**

`DriverManager.getConnection()` で `No suitable driver` が発生します。

**確認と解決**

1. 実行クラスパスに `machbase.jar` があるか確認します。
2. JAR に `META-INF/services/java.sql.Driver` があるか確認します。
3. URL が `jdbc:machbase://<host>:<port>/machbasedb` 形式か確認します。
4. 複数バージョンの Machbase JDBC JAR が同時に含まれていないか確認します。

## SQLState `0A000` {#unsupported}

選択した機能またはサーバーでその API を使用できません。セーブポイントに対応しない組み合わせでは全体のロールバックを検討します。スクロール可能なカーソルや XA には代替手段を使います。生成キーは Standard Edition で、ROWID に対応するサーバーと JDBC を組み合わせて使用します。`DatabaseMetaData.supportsGetGeneratedKeys()` で確認してください。名前付きバインドで発生した場合は位置指定の `?` を使います。

## コミット後に ResultSet が閉じる {#resultset-closes-after-commit}

正常な動作です。Machbase のトランザクションのカーソル保持設定は `CLOSE_CURSORS_AT_COMMIT` です。コミット前に結果を読み取るか、コミット後にクエリを再実行します。
Statement と PreparedStatement は再利用できます。

## LOG DML がロールバックされない {#log-dml-is-not-rolled-back}

手動トランザクションで TRANSACTION テーブルを変更する前に実行した最初の LOG DML は、互換経路で
auto-commit として再実行される場合があります。この入力は後続のロールバック対象ではありません。ロールバックが必要なデータには TRANSACTION テーブルを使用します。

## 複数の TRANSACTION テーブルをまとめてコミット {#commit-multiple-transaction-tables-together}

複数の TRANSACTION テーブルの変更は、同じ接続を使った 1 つのトランザクションでコミットまたはロールバックします。コミットの応答を受け取れなかったら、新しい接続から業務キーで結果を確認してから再試行してください。

## ネットワークタイムアウトまたは接続エラー {#network}

ソケットの読み取りタイムアウトや SQLState クラス `08` の接続エラーが起きたら、その物理接続を破棄します。プールから別の接続を借り、業務キーで確定済みの結果があるかを調べます。再実行が必要な場合は、二重反映を防ぐためキーと処理状態を確認してください。例外だけでコミットの成否を判断しないでください。

## クローズしたプールオブジェクトの再利用 {#closed}

論理 Connection を閉じた後、その Connection から取得した Statement、ResultSet、DatabaseMetaData を次の貸し出し期間で再利用すると SQLState `08003` になります。各貸し出し期間のオブジェクトは try-with-resources の範囲内だけで使用します。

## 詳細エラーの属性 {#detailed-error-fields}

{{< dbms_since "v9.0.0" >}}

`SQLException.getSQLState()` で分類し、`MachErrorDetails.from(e)` の `getPosition()`、`getColumnNumber()`、`getParameterNumber()` を確認します。未提供なら null です。入力値を含む場合があるためログの閲覧を制限します。
