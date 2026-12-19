---
type: dbms
title: JDBC のトランザクションと接続プール
weight: 30
toc: true
description: 2 つの変更をまとめて確定するか、セーブポイントまで戻します。コミット状態と接続をプールに返すタイミングを確認します。
nextstep: connect/jdbc/database-metadata
aliases:
  - /dbms/development-tools-integration/jdbc/transaction-pooling/
  - /dbms/reference/sdk-api/jdbc/transaction-pooling/
  - /dbms-9.0/development-tools-integration/jdbc/transaction-pooling/
  - /dbms-9.0/reference/sdk-api/jdbc/transaction-pooling/
---

{{< dbms_since >}}

Machbase JDBC は Standard Edition の TRANSACTION テーブルで標準 JDBC のローカルトランザクションをサポートします。Cluster Edition には TRANSACTION テーブルがないため、このページのトランザクション機能は適用しません。

{{< dbms-path "1 つの要求で接続を使う手順" "接続を借りる" "自動コミットを無効化" "複数の文を実行" "コミットまたはロールバック" "結果と接続を閉じる" >}}

| 状況 | 対処方法 |
|---|---|
| 1 文でも失敗したら要求全体を取り消す | [コミットとロールバック](#commit-and-rollback) |
| 前の変更は残し、最後に試した変更だけを取り消す | [セーブポイント](#savepoint) |
| テーブルを作成してデータを入力する | [DDL 実行前の暗黙のコミット](#ddl)を確認 |
| 次の要求で別のデータベースを使う | [プールへの返却と初期化](#connectionpooldatasource)を確認 |

## TRANSACTION テーブルの作成 {#create-a-transaction-table}

実習用データベースで次の SQL を一度実行します。Java のコード例では、[最初の接続例](/ja/dbms/connect/jdbc/#first-query)で開いた `Connection` を `connection` という変数で参照します。`import` 文はクラス宣言の前に置いてください。

```sql
CREATE TRANSACTION TABLE sensor_tx
(
    id         INTEGER PRIMARY KEY,
    parent_id  INTEGER,
    name       VARCHAR(64),
    value      DECIMAL(20, 4),
    created_at DATETIME,
    payload    BINARY
);
```

## コミットとロールバック {#commit-and-rollback}

`setAutoCommit(false)`、`commit()`、`rollback()` を使用します。アプリケーションから SQL の `BEGIN` を直接送る必要はありません。

```java
import java.math.BigDecimal;
import java.sql.PreparedStatement;
import java.sql.SQLException;

connection.setAutoCommit(false);

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx (id, value) VALUES (?, ?)")) {
    statement.setInt(1, 1);
    statement.setBigDecimal(2, new BigDecimal("10.5000"));
    statement.executeUpdate();
    connection.commit();
} catch (SQLException exception) {
    try {
        connection.rollback();
    } catch (SQLException rollbackException) {
        exception.addSuppressed(rollbackException);
    }
    throw exception;
}
```

成功すると `id=1` の行の `value` が `10.5000` になります。同じ例を再実行すると主キーが重複する可能性があります。確定済みの行は自動で削除されません。

`setAutoCommit(false)` は直ちに `BEGIN` を送りません。手動モードで最初の Statement を実行する際にトランザクションを開始します。コミットまたはロールバック後も auto-commit は `false` のままで、次の Statement が新しいトランザクションを開始します。

- `setAutoCommit(true)` へ切り替える際、有効なトランザクションがあれば先にコミットします。
- auto-commit が `true` のときに `commit()` または `rollback()` を呼ぶと、SQLState `25000` になります。
- Connection を閉じる際、未完了のトランザクションはロールバックされます。
- コミットとロールバックは開いた ResultSet を閉じますが、Statement は再利用できます。

## セーブポイントで変更の一部を取り消す {#savepoint}

{{< dbms_since "v9.0.0" >}}

JDBC 3.1.0 とセーブポイント対応の Standard サーバーを組み合わせると `setSavepoint()` が使えます。最初に `connection.getMetaData().supportsSavepoints()` の戻り値を確認してください。この例では、実習用の `sensor_tx` に先ほど挿入した `id=1` の行を 2 回変更します。実習専用の接続で実行し、終了後に接続を閉じます。

```java
if (!connection.getMetaData().supportsSavepoints()) {
    throw new java.sql.SQLFeatureNotSupportedException("Savepoint");
}
connection.setAutoCommit(false);
try (java.sql.Statement st = connection.createStatement()) {
    st.executeUpdate("UPDATE sensor_tx SET value = 11 WHERE id = 1");
    java.sql.Savepoint beforeTrial = connection.setSavepoint("before_trial");
    st.executeUpdate("UPDATE sensor_tx SET value = 99 WHERE id = 1");
    connection.rollback(beforeTrial);
    connection.releaseSavepoint(beforeTrial);
    connection.commit();
} catch (java.sql.SQLException error) {
    try {
        connection.rollback();
    } catch (java.sql.SQLException rollbackError) {
        error.addSuppressed(rollbackError);
    }
    throw error;
}
```

| 時点 | 同じ接続で読み取る `value` |
|---|---|
| 変更前 | 10.5000 |
| セーブポイント設定時 | 11.0000 |
| 試しに変更した後 | 99.0000 |
| `rollback(beforeTrial)` | 11.0000 |
| `releaseSavepoint` の後に `commit` | 別の接続でも 11.0000 |

セーブポイントまで戻ってもそのセーブポイントは残ります。`releaseSavepoint` で解放してから変更全体を確定または取り消してください。全体のコミット、ロールバック、接続終了後は、そのセーブポイントオブジェクトを再利用できません。自動コミット中に作成しようとすると SQLState `25000`、現在のトランザクションに属さないセーブポイントを使うと `3B001` になります。JDBC 3.0.0 はこの API に対応していません。[SQL のセーブポイントの動作](/ja/dbms/tables/transaction/transaction/#transaction-savepoints)も参照してください。

## 分離レベルとカーソル {#isolation-level-and-cursors}

{{< dbms_version_status "changed" "v9.0.0" >}}

`connection.getTransactionIsolation()` で**現在の接続が報告する**分離レベルを確認してください。

| ドライバーとサーバー | JDBC が報告する分離レベル |
|---|---|
| JDBC 3.1.0 と `TX_SAVEPOINTS=1` を報告するサーバー | `Connection.TRANSACTION_REPEATABLE_READ` |
| JDBC 3.0.0、または JDBC 3.1.0 とセーブポイント非対応のサーバー | `Connection.TRANSACTION_SERIALIZABLE` |

報告された値と異なる分離レベルを要求すると `SQLFeatureNotSupportedException` が発生します。サポートするカーソルの保持条件は `ResultSet.CLOSE_CURSORS_AT_COMMIT` です。必要な ResultSet の行をコミット前に読み切るか、コミット後にもう一度検索してください。

## テーブルタイプ別の動作 {#behavior-by-table-type}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 操作 | 9.0 の JDBC 手動コミットモードでの動作 |
|---|---|
| TRANSACTION テーブルの DML・SELECT | 同じトランザクションに参加します。|
| LOG・TAG テーブルの SELECT | 実行できます。|
| TRANSACTION テーブル変更前の最初の LOG 書き込み | ドライバーが自動コミットで再実行する場合があります。その後の `rollback()` では取り消せません。|
| TRANSACTION テーブル変更後の LOG 書き込み | エラー 2387 が発生する場合があります。|
| TAG への書き込み | 単独での実行でもエラー 2388 で拒否されます。自動コミットを有効にした別の接続を使ってください。|
| DDL の実行 | [先行する変更を確定](#ddl)する場合があるので、データ変更とは分けてください。|

8.7.4 の JDBC では手動コミットモードで単独の TAG 変更をロールバックできました。従来は TRANSACTION テーブルの変更直後に DDL が拒否された場合も、9.0 では先にコミットされることがあります。既存アプリで 1 つの要求にまとめていた操作の[トランザクション適用範囲](/ja/dbms/tables/transaction/transaction/)を再確認してください。

複数の TRANSACTION テーブルの変更は、同じ接続で 1 つのトランザクションとしてコミットまたはロールバックします。コミットの応答が届かなかったときは、新しい接続から業務キーで結果を確認してから再試行してください。

## DataSource {#datasource}

`MachDataSource` は、アプリケーションサーバーやフレームワークに接続プロパティを注入する際に使用します。

```java
import com.machbase.jdbc.MachDataSource;
import java.sql.Connection;

MachDataSource dataSource = new MachDataSource();
dataSource.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
dataSource.setUser(System.getenv("MACH_USER"));
dataSource.setPassword(System.getenv("MACHBASE_PASSWORD"));
dataSource.setLoginTimeout(10);

try (Connection connection = dataSource.getConnection()) {
    // SQLを実行します。
}
```

DataSource は URL、ユーザー、password、ログインタイムアウト、ログ writer、JDBC の `Wrapper` 仕様をサポートします。

## ConnectionPoolDataSource {#connectionpooldatasource}

`MachConnectionPoolDataSource` は物理接続を直接公開せず、論理 Connection を返します。

```java
import com.machbase.jdbc.MachConnectionPoolDataSource;
import java.sql.Connection;
import javax.sql.PooledConnection;

MachConnectionPoolDataSource source =
    new MachConnectionPoolDataSource();
source.setUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
source.setUser(System.getenv("MACH_USER"));
source.setPassword(System.getenv("MACHBASE_PASSWORD"));

PooledConnection pooled = source.getPooledConnection();
try {
    try (Connection logical = pooled.getConnection()) {
        // 論理接続を使用します。
    }
} finally {
    pooled.close();
}
```

1 つの PooledConnection で有効な論理ハンドルは 1 つだけです。論理 Connection を閉じると、次の状態が初期化された後に `connectionClosed` イベントが 1 回発生します。

- 未完了トランザクションのロールバック
- auto-commit の復元
- URL で決まる初期カタログの復元
- ネットワークタイムアウトの復元

以前の論理接続の `close()` が終わってから次の接続を借りてください。閉じた Connection、Statement、DatabaseMetaData を次の要求で再利用すると SQLState `08003` が発生します。ステートメントのプーリングには対応していません。

SQLState クラス `08` の致命的な接続エラーでは物理接続を破棄し、`connectionErrorOccurred` を発生させます。重複キーなどクラス `23` のエラーは接続破損ではないため、接続エラーイベントを発生させません。

## HikariCP {#hikaricp}

```java
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

HikariConfig config = new HikariConfig();
config.setJdbcUrl("jdbc:machbase://127.0.0.1:5656/machbasedb");
config.setUsername(System.getenv("MACH_USER"));
config.setPassword(System.getenv("MACHBASE_PASSWORD"));
config.setMaximumPoolSize(10);
config.setMinimumIdle(2);
config.setConnectionTimeout(30_000);
config.setIdleTimeout(600_000);
config.setMaxLifetime(1_800_000);
config.addDataSourceProperty("TIMEZONE", "+0900");

try (HikariDataSource dataSource = new HikariDataSource(config);
     Connection connection = dataSource.getConnection()) {
    // SQLを実行します。
}
```

論理 Connection は try-with-resources で速やかに返却し、返却済みのハンドルを保持しません。

## ネットワークタイムアウト {#network-timeout}

`setNetworkTimeout(executor, milliseconds)` はソケットの読み取りタイムアウトをミリ秒で設定します。`0` は無制限です。負の値を指定した場合や、executor が null またはタスクを拒否する場合は `SQLException` が発生します。

実際にネットワークタイムアウトが発生すると SQLState クラス `08` の例外が発生し、物理接続は無効になります。その接続で作成した Statement と ResultSet は再利用せず、新しい接続を借り出します。有効なトランザクションの I/O 失敗は自動再実行しません。

## DDL と先行コミット {#ddl}

{{< dbms_version_status "changed" "v9.0.0" >}}

まず、セーブポイント、開いているカーソル、Append などが原因で DDL が実行前に拒否されていないか確認します。暗黙のコミットの段階まで進むと、その後にエラーが出ても先行する変更が確定されている場合があります。例外後の `rollback()` でそのコミットを取り消すことはできません。トランザクションを再開できなかった場合は接続を破棄してください。

[コミット結果の確認](/ja/dbms/tables/transaction/transaction/#ddl90)

## 手動コミットと DDL {#ddl-with-manual-commit}

{{< dbms_since "v9.0.0" >}}

この実習では Java コードが 2 つのテーブルを作り、別の接続から SQL で結果を確認します。Standard で新しい接続 `conn` を用意します。`MB90_j49` と `MB90_j49_log` がどちらも存在しない実習用 DB を使います。Java ファイルに `import java.sql.*;` を記述し、接続を開いたメソッドの中で次のコードを実行してください。

2 番目の `CREATE` を準備した段階ではコミットしません。`p.execute()` が DDL を実行すると 1 番の行が確定し、自動コミットは `false` のままです。ロールバック後は 2 つのテーブルと 1 番の行だけが残ります。

```java
conn.setAutoCommit(false);
try (Statement s = conn.createStatement()) {
    s.execute("CREATE TABLE MB90_j49(id INTEGER)");
    s.execute("INSERT INTO MB90_j49 VALUES(1)");
    try (PreparedStatement p =
             conn.prepareStatement("CREATE TABLE MB90_j49_log(id INTEGER)")) {
        p.execute();
    }
    s.execute("INSERT INTO MB90_j49 VALUES(2)");
    conn.rollback();
}
```

`MB90_j49_log` という名前ですが、SQL は `CREATE TABLE` なので 9.0 の既定の種類で作成されます。Java の例が `conn.rollback()` まで正常に完了した後に、同じ DB・所有者の別の接続で以下を実行してください。SQL だけを実行して `ERR-02025` が出たら、先に Java コードでテーブルが作成されたかを確認します。

```sql
SELECT id FROM MB90_j49 ORDER BY id;
SELECT COUNT(*) FROM MB90_j49_log;
```

最初の結果は `1` の 1 行、次の結果は `0` です。確認後は `MB90_j49_log` と `MB90_j49` を削除して接続を閉じます。複数の更新文は `addBatch()` で 1 文ずつ登録してから `executeBatch()` を呼び出します。
