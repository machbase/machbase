---
type: dbms
title: JDBC ドライバーで Java から接続する
weight: 50
toc: true
description: 実際に読み込まれた JAR のバージョンを確認し、Java から接続して LOG テーブルに測定値を書き込み、読み戻します。
nextstep: connect/jdbc/prepared-types
aliases:
  - /dbms/development-tools-integration/jdbc/
  - /dbms/reference/sdk-api/jdbc/
  - /dbms-9.0/development-tools-integration/jdbc/
  - /dbms-9.0/reference/sdk-api/jdbc/
---

{{< dbms_since >}}

**JDBC**（Java Database Connectivity）は Java で DB に接続し、SQL の実行と結果の取得を行う標準 API です。Machbase JDBC ドライバーが要求をサーバーに送ります。例えば温度履歴の照会では `Connection` を維持し、`ResultSet` から 1 行ずつ値を読みます。

Java アプリのデプロイ時には、プログラムが実際に読み込む `machbase.jar` を最初に確認します。同じサーバーでも JAR によって利用できる機能が異なります。初めての場合は[接続確認](#first-query)を終えてから[LOG の入力と検索](#quick-start)を試してください。

{{< dbms-cards >}}
connect/jdbc/prepared-types|プリペアドステートメントとバインド|繰り返し実行するクエリの入力型と NULL を指定
connect/jdbc/resultset-lob|検索結果を読み取る|数値の 0 と NULL の区別、ストリームと LOB の処理
connect/jdbc/transaction-pooling|トランザクションと接続プール|変更の確定・取り消し、セーブポイント、接続の返却
connect/jdbc/append-api|連続入力|収集した行を 1 つのセッションで送信して結果を確認
connect/jdbc/database-metadata|テーブルと対応機能|現在の接続でスキーマとキー、機能を確認
connect/jdbc/migration-troubleshooting|旧バージョンとエラー|接続、コミット、タイムアウトの問題を診断
{{< /dbms-cards >}}

## データを変更せずに接続を確認する {#first-query}

プログラムを実行するシェルで[共通の接続設定](/ja/dbms/connect/#common-connection-information)の `MACH_HOST`、`MACH_PORT`、`MACH_USER`、`MACHBASE_PASSWORD` を設定します。[JDBC ドライバー](#install-the-driver)の JAR と JDK を用意し、Linux または macOS のシェルでコンパイルして実行します。Windows のコマンドプロンプトではクラスパスの区切りをセミコロンにし、`%MACHBASE_HOME%` を使用します。

**CheckServer.java**

```java
import java.sql.*;

public class CheckServer {
    public static void main(String[] args) throws SQLException {
        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";
        try (Connection conn = DriverManager.getConnection(
                 url, System.getenv("MACH_USER"), System.getenv("MACHBASE_PASSWORD"));
             Statement st = conn.createStatement();
             ResultSet rs = st.executeQuery("SELECT EDITION FROM V$VERSION")) {
            if (!rs.next()) throw new SQLException("V$VERSION returned no rows");
            System.out.println(rs.getString(1));
            System.out.println(conn.getMetaData().getDriverVersion());
        }
    }
}
```

```bash
javac -encoding UTF-8 -cp "$MACHBASE_HOME/lib/machbase.jar" CheckServer.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" CheckServer
```

Standard サーバーでは 1 行目に `STANDARD`、2 行目に実際に読み込んだ JDBC ドライバーのバージョンが表示されます。SQL を実行する前に `No suitable driver` が表示されたら、URL とクラスパス上の `machbase.jar` を確認してください。

## 実行環境を確認する {#check-the-runtime-environment}

Machbase JDBC ドライバーは Java 8 を基準に JDBC 4.2 の主要 API を提供します。標準 JDBC API でサーバーに接続し、PreparedStatement、型指定の検索とバインディング、データベースメタデータ、ローカルトランザクション、接続プールを使用できます。

| 項目 | 値 |
|------|----|
| Java バイトコード基準 | Java 8 |
| ドライバーが報告する JDBC バージョン | 4.2 |
| ドライバーバージョン | 9.0 同梱の `3.1.0` や旧版の `3.0.0` など。`getDriverVersion()` で確認 |
| JDBC URL | `jdbc:machbase://<host-list>/[database]` |
| `Driver.jdbcCompliant()` | `false` |

`jdbcCompliant()` は SQL-92 Entry Level の全要件への準拠を表します。`false` の場合も対応する JDBC 4.2 の機能を使用できます。アプリで必要なオプション機能は `DatabaseMetaData` の各メソッドで確認してください。

## マルチデータベース {#multiple-databases}

URL パスまたは `database` 接続プロパティで初期データベースを指定できます。次の例では `FACTORY_A` にアクセスできる `APP_A` アカウントと、変数 `password` に格納したパスワードを使用します。

```java
String url = "jdbc:machbase://127.0.0.1:5656/factory_a";
try (Connection conn = DriverManager.getConnection(url, "APP_A", password)) {
    System.out.println(conn.getCatalog());
    conn.setCatalog("FACTORY_A");
}
```

`getCatalog()` と `setCatalog()` はサーバーの現在のデータベースと同期します。URL パスと設定プロパティを両方指定する場合は同じ値にする必要があります。JDBC メタデータではカタログはデータベース、スキーマは所有者です。プールされた接続の返却時に初期カタログへ復元されるか確認し、プリペアドステートメントと
Append ハンドルは作成時のデータベースに固定される点を考慮します。

## ドライバーのインストール {#install-the-driver}

### JAR ファイルの使用 {#use-a-jar-file}

サーバーのインストール先にある `lib/machbase.jar` を、Java アプリケーションを実行するマシンのクラスパスに追加します。そこに Machbase のインストールディレクトリがない場合は、[最初の接続例](#first-query)の両方のコマンドで JAR のパスをコピー先に変更してください。

```bash
java -version
javac -version
ls -l "$MACHBASE_HOME/lib/machbase.jar"
```

`javac` がない場合は、先にコンパイル用の JDK を準備してください。以下は作成済みの `MyApp.java` をローカルの JAR でビルドする例です。

```bash
javac -classpath ".:$MACHBASE_HOME/lib/machbase.jar" MyApp.java
java -classpath ".:$MACHBASE_HOME/lib/machbase.jar" MyApp
```

JAR には `META-INF/services/java.sql.Driver` が含まれています。JDBC 4.0 以降の環境では
`Class.forName("com.machbase.jdbc.MachDriver")` を呼び出さなくてもドライバーが自動登録されます。既存アプリケーションの明示的な呼び出しも引き続き使用できます。

### Maven {#maven}

Maven または Gradle では、次のいずれかで依存関係を宣言します。同じプログラムにローカルの JAR とリポジトリの JAR の両方を入れると、意図しないバージョンが読み込まれることがあります。

```xml
<dependency>
    <groupId>com.machbase</groupId>
    <artifactId>machjdbc</artifactId>
    <version>{{< jdbc_version >}}</version>
</dependency>
```

### Gradle {#gradle}

```groovy
dependencies {
    implementation 'com.machbase:machjdbc:{{< jdbc_version >}}'
}
```

例の[Maven パッケージのバージョン](https://mvnrepository.com/artifact/com.machbase/machjdbc)と実行時のドライバーバージョン（`3.0.0`、`3.1.0` など）は別々に管理されています。必要な機能を提供する配布版を選び、実行環境の[ドライバーバージョン](#check-versions)と[対応メソッド](/ja/dbms/connect/jdbc/database-metadata/#check-supported-features)を照合してください。

## サーバーへの接続 {#connect-to-the-server}

ユーザー名とパスワードはソースコードに記録せず、環境変数やシークレット管理システムで渡します。

```java
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Properties;

String url = "jdbc:machbase://127.0.0.1:5656/machbasedb";

Properties properties = new Properties();
properties.setProperty("user", System.getenv("MACH_USER"));
properties.setProperty("password", System.getenv("MACHBASE_PASSWORD"));

try (Connection connection =
         DriverManager.getConnection(url, properties)) {
    // SQLを実行します。
}
```

### 接続オプション {#connection-options}

接続オプションは `Properties` または URL クエリ文字列で指定します。`randomHost` は `Properties` で指定するか、複数ホスト URL の `^` 区切り文字を使用します。

| オプション | 説明 |
|------|------|
| `user`, `password` | パスワード認証情報 |
| `TIMEZONE` | セッションのタイムゾーン。`+0900` 形式を使用します。|
| `randomHost` | ホスト一覧から最初の接続先をランダムに選択します。|
| `maxStatements` | プールされた接続の最大キャッシュ Statement 数 |
| `CONNECTION_TIMEOUT` | ソケット接続のタイムアウト（秒）。`0` は無制限です。|
| `SOCKET_TIMEOUT` | ソケット読み取りのタイムアウト（秒）。`0` は無制限です。|
| `characterEncoding` | クライアントの文字エンコーディング |
| `AUTH_MODE` | `PASSWORD` または `CHALLENGE` |
| `AUTH_SIG_SCHEME` | `ECDSA`, `RSA_PKCS1_V15`, `RSA_PSS` |
| `AUTH_KEY_FILE` | PEM 秘密鍵ファイルのパス |

```java
String url =
    "jdbc:machbase://127.0.0.1:5656/machbasedb?TIMEZONE=+0900";
```

<a id="jdbc-multi-host"></a>

### 複数ホストへの接続 {#multiple-hosts}

{{< dbms_since "v8.5.0" >}}

1 つの JDBC URL に複数のホストを指定できます。

| 選択方式 | 指定方法 | 動作 |
|-----------|-----------|------|
| 順次選択 | ホストを `,` で区切る | URL の記載順に接続を試みます。|
| ランダム開始 | ホストを `^` で区切る | ホスト一覧から最初の接続先をランダムに選びます。|
| ランダム開始 | `Properties` で `randomHost=true` を指定 | `,` で区切った一覧から最初の接続先をランダムに選びます。|

次の URL は `db1` への接続に失敗すると、`db2` への接続を試みます。

```java
String url =
    "jdbc:machbase://db1.example.com:5656,db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

`^` 区切り文字を使用すると、最初の接続先をランダムに選択します。

```java
String url =
    "jdbc:machbase://db1.example.com:5656^db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

`randomHost` 設定プロパティを使用する場合は、`,` でホストを区切ります。

```java
Properties properties = new Properties();
properties.setProperty("randomHost", "true");

String url =
    "jdbc:machbase://db1.example.com:5656,db2.example.com:5656/" +
    "machbasedb?CONNECTION_TIMEOUT=5";
```

- 1 つの URL で区切り文字 `,` と `^` を併用することはできません。
- ホストが接続を拒否すると、次のホストへの接続を試みます。すべて失敗すると、`DriverManager.getConnection()` は `SQLException` をスローします。
- {{< dbms_since "v8.7.0" >}} 接続タイムアウトやソケットエラーなど、接続時にほかの I/O エラーが発生した場合も、次のホストへの接続を試みます。
- `CONNECTION_TIMEOUT` はホストごとの接続試行に適用されます。そのため全体の接続待機時間はホスト数と各ホストの応答時間によって長くなる場合があります。
- `SOCKET_TIMEOUT` は接続済みソケットの読み取り待機時間を制限し、ホストの選択順序は変更しません。

複数ホストの切り替えは、新規接続または再接続時のソケット接続に適用されます。切断後に自動再接続が成功しても、以前の Statement、PreparedStatement、ResultSet は再利用しません。実行中の SQL の成功や安全な再実行は保証されないため、有効なトランザクションで接続エラーが発生した場合は接続を破棄し、業務の冪等性ポリシーに従ってトランザクション全体を再実行します。

## AUTH KEY 認証 {#auth-key-authentication}

公開鍵によるチャレンジ認証では、パスワードの代わりにローカルの秘密鍵でサーバーチャレンジに署名します。

```java
Properties properties = new Properties();
properties.setProperty("user", "app_user");
properties.setProperty("AUTH_MODE", "CHALLENGE");
properties.setProperty("AUTH_SIG_SCHEME", "ECDSA");
properties.setProperty(
    "AUTH_KEY_FILE", "/opt/machbase/keys/app_user_ecdsa.pem");

Connection connection = DriverManager.getConnection(
    "jdbc:machbase://127.0.0.1:5656/machbasedb", properties);
```

- `AUTH_MODE=CHALLENGE` では認証に `password` を使用しません。
- `AUTH_KEY_FILE` は必須です。
- `AUTH_SIG_SCHEME` を省略すると、鍵の種類に合うデフォルト署名方式を選択します。
- POSIX 環境では秘密鍵ファイルの権限を `600` に制限します。

## クイックスタート {#quick-start}

実習用アカウントにはテーブルを作成し、読み書きする権限が必要です。次のコードを `JdbcQuickStart.java` として保存します。`JDBC_SENSOR` がすでにあると作成時に止まるため、空の実習用 DB を選ぶか例全体でテーブル名を変更します。

```java
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.Properties;

public class JdbcQuickStart {
    public static void main(String[] args) throws Exception {
        Properties properties = new Properties();
        properties.setProperty("user", System.getenv("MACH_USER"));
        properties.setProperty(
            "password", System.getenv("MACHBASE_PASSWORD"));

        String host = System.getenv().getOrDefault("MACH_HOST", "127.0.0.1");
        String port = System.getenv().getOrDefault("MACH_PORT", "5656");
        String url = "jdbc:machbase://" + host + ":" + port + "/machbasedb";

        try (Connection connection = DriverManager.getConnection(url, properties);
             Statement statement = connection.createStatement()) {
            statement.execute(
                "CREATE LOG TABLE jdbc_sensor " +
                "(ts DATETIME, name VARCHAR(40), value DOUBLE)");

            try (PreparedStatement insert = connection.prepareStatement(
                     "INSERT INTO jdbc_sensor VALUES (?, ?, ?)")) {
                insert.setLong(1, System.currentTimeMillis() * 1_000_000L);
                insert.setString(2, "sensor-1");
                insert.setDouble(3, 25.3);
                insert.executeUpdate();
            }

            try (ResultSet result = statement.executeQuery(
                     "SELECT name, value FROM jdbc_sensor")) {
                while (result.next()) {
                    System.out.printf(java.util.Locale.ROOT, "%s %.1f%n",
                        result.getString("NAME"),
                        result.getDouble("VALUE"));
                }
            }
        }
    }
}
```

```bash
javac -encoding UTF-8 -cp "$MACHBASE_HOME/lib/machbase.jar" JdbcQuickStart.java
java -cp ".:$MACHBASE_HOME/lib/machbase.jar" JdbcQuickStart
```

出力は `sensor-1 25.3` です。`System.currentTimeMillis()` の単位はミリ秒なので、1,000,000 を掛けてエポックからのナノ秒数を表す `long` として DATETIME に渡します。以下の ROWID の例でも同じテーブルを使います。実習後は自分が作成したテーブルだけを `DROP TABLE jdbc_sensor` で削除してください。

## INSERT 結果の ROWID {#rowid-from-an-insert}

次のコードを先ほどの `try (Connection connection = ...)` ブロック内に追加します。プログラムをすでに実行した場合は、既存の `jdbc_sensor` を使える新しい接続でこのコードを実行します。

Standard Edition で単一の `INSERT ... VALUES` が成功すると、JDBC 標準の生成キー API で入力行の
ROWID を確認できます。

```java
String sql = "INSERT INTO jdbc_sensor VALUES (?, ?, ?)";
try (PreparedStatement insert = connection.prepareStatement(
         sql, Statement.RETURN_GENERATED_KEYS)) {
    insert.setLong(1, System.currentTimeMillis() * 1_000_000L);
    insert.setString(2, "sensor-2");
    insert.setDouble(3, 26.1);
    insert.executeUpdate();

    try (ResultSet keys = insert.getGeneratedKeys()) {
        if (keys.next()) {
            java.sql.RowId rowId = keys.getRowId("ROWID");
        }
    }
}
```

結果は `ROWID` 列 1 つ、最大 1 行です。返す ROWID がなければ空の `ResultSet` になります。対応の有無は `DatabaseMetaData.supportsGetGeneratedKeys()` で確認します。バッチ、Append、`INSERT ... SELECT`、UPSERT の違いは[ROWID と INSERT の結果 ID](/ja/dbms/sql/rowid/)を参照してください。

## バージョンの確認 {#check-versions}

```java
import java.sql.DatabaseMetaData;

DatabaseMetaData metadata = connection.getMetaData();

System.out.println(metadata.getDriverName());
System.out.println(metadata.getDriverVersion());
System.out.println(metadata.getJDBCMajorVersion()); // 4
System.out.println(metadata.getJDBCMinorVersion()); // 2
```

## 関連ドキュメント {#related-documents}

| ドキュメント | 内容 |
|------|------|
| [PreparedStatement と型](/ja/dbms/connect/jdbc/prepared-types/) | パラメーターのメタデータ、名前付きバインド、SQLType、NULL、型変換 |
| [ResultSet、Statement、LOB](/ja/dbms/connect/jdbc/resultset-lob/) | 型指定の検索、ストリーム、LOB、タイムアウト、リソース管理 |
| [トランザクションと接続プール](/ja/dbms/connect/jdbc/transaction-pooling/) | Standard のローカルトランザクション、DataSource、接続プール |
| [DatabaseMetaData](/ja/dbms/connect/jdbc/database-metadata/) | テーブル、列、キー、インデックス、機能の検索 |
| [Append API](/ja/dbms/connect/jdbc/append-api/) | `MachStatement` による高速入力 |
| [移行とトラブルシューティング](/ja/dbms/connect/jdbc/migration-troubleshooting/) | 旧ドライバーからの移行、未対応機能、エラー処理 |

## VECTOR の値とバインディング {#vector-values-and-binding}

{{< dbms_since "v9.0.0" >}}

VECTOR の native バインディングには、DBMS 9.0 Standard サーバーと CMI 4.0.5 をサポートする SDK が必要です。
SQL ARRAY と VECTOR は別の型であり、同じ数値配列だからといって同じ転送形式を使うわけではありません。旧来のサーバーが native VECTOR をサポートしていると想定しないでください。

| 項目 | 仕様 |
|---|---|
| 入力 | `MachVector(float[])`、`MachVector(double[])`、VECTOR 対象の数値配列 |
| 検索 | `getObject()` は MachVector、`getObject(i,float[].class)` は float の配列、`getString()` は数値 JSON |
| メタデータ | JDBC の型は Types.OTHER、型名は VECTOR、precision は次元 |
| SQL NULL | `setObject(i,null)` または VECTOR 対象の `setNull(i,Types.OTHER)`。照会は null、wasNull() は true |
| 値の検証 | 空の配列、NULL 要素、次元の超過、NaN/Infinity、FLOAT32 の範囲超過を拒否 |

MachVector の生成と toArray() は独立した複製を作ります。短く、空でない入力は固定次元に合わせて 0 を埋めます。VECTOR 対象の文脈がない `SELECT ?` や、整数 CAST の位置に MachVector をバインドすると、型のエラーとして拒否します。ARRAY 対象へ誤って送ったり、NULL で代替したりはしません。
`addBatch()` はその時点の値を複製します。APPEND も VECTOR 対象のメタデータを使用します。

native VECTOR をサポートしないクライアントでは、数値 JSON を `TO_VECTOR(?,n)` で変換し
`VECTOR_TO_JSON(V)` で読む明示的な経路を使用できます。この方法でも VECTOR をサポートするサーバーが必要です。

[言語別の実行例](/ja/dbms/ai-search/application-integration/)と
[VECTOR 型](/ja/dbms/sql/types/vector/)を併せて参照してください。

## DFQ の結果のメタデータ {#dfq-result-metadata}

{{< dbms_since "v9.0.0" >}}

READ の結果も通常の SELECT と同様に、ResultSetMetaData で実際の返却型を確認します。長い TEXT や BINARY を小さな表示バッファーで切らず、LOB や stream など型に合った受信 API で読みます。[DFQ クライアントの案内](/ja/dbms/files/read/clients/)を参照してください。

## 型、取り消しと診断 {#types-cancellation-and-diagnostics}

{{< dbms_since "v9.0.0" >}}

左から BOOLEAN、DATE、TIME、TIMESTAMP WITHOUT TIME ZONE の順です。

| 操作 | API と値 |
|---|---|
| 型 | `Boolean, LocalDate, LocalTime, LocalDateTime` |
| ナノ秒の取得 | `getObject(i, LocalTime.class)` |
| 入力型と NULL | `getParameterMetaData(), setNull(1, Types.DATE)` |
| 取り消し | `stmt.cancel(), stmt.setQueryTimeout(5)` |
| 診断 | `e.getSQLState(), MachErrorDetails.from(e)` |

[取り消し結果と接続の再利用](/ja/dbms/connect/concepts-common/#cancel90) · [エラー位置](/ja/dbms/reference/error-codes/#sqlstate)

時系列 SQL では、実行中にも行の取得中にも同順位エラーが発生する場合があります。次の要求前に `getErrorCode()`, `getSQLState()` を確認します。エラー番号 2391
で同順位を判別します。SQLSTATE `21000` は他のエラーにも使われます。[旧サーバーとの互換性](/ja/dbms/reference/error-codes/#tie-conflict)

## 実行中の検索の取り消し {#cancel-example}

明示的トランザクションのキャンセルやタイムアウト後は、接続をプールに返す前に[トランザクションとカーソルの状態](/ja/dbms/tables/transaction/transaction/#cancel-recovery)を確認してください。

{{< dbms_since "v9.0.0" >}}

実習専用接続で時間のかかる検索文を sql として渡します。200 ミリ秒後に取り消しを要求し、元の実行結果で完了と取り消しを区別します。3027 を確認後に同じ接続で SELECT 1 を実行します。

```java
import java.sql.*;
public class Cancel {
    public static void run(Connection conn, String sql) throws Exception {
        try (Statement stmt = conn.createStatement()) {
            Thread timer = new Thread(() -> {
                try { Thread.sleep(200); stmt.cancel(); }
                catch (InterruptedException e) { Thread.currentThread().interrupt(); }
                catch (SQLException e) { throw new RuntimeException(e); }
            });
            timer.start();
            try (ResultSet r = stmt.executeQuery(sql)) {
                System.out.println(r.next());
            } catch (SQLException e) {
                if (e.getErrorCode() != 3027) throw e;
                System.out.println(e.getErrorCode());
            } finally {
                timer.interrupt();
                timer.join();
            }
            try (ResultSet r = stmt.executeQuery("SELECT 1")) {
                if (r.next()) System.out.println(r.getInt(1));
            }
        }
    }
}
```

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

[サンプル ZIP と設定](/ja/dbms/connect/stage-transfer/#run) · [java/StageRoundTrip.java](/assets/dbms/stage/transfer/java/StageRoundTrip.java)

`com.machbase.jdbc.MachStage` と `java.nio.file.Paths` をインポートします。プール接続も unwrap し、転送後に返します。別スレッドで `cancelStageTransfer()` を呼べます。完了不明は SQLSTATE 40003 です。

```java
MachStage stage = connection.unwrap(MachStage.class);
long sent = stage.putFile(Paths.get("sensor.csv"), "@~/java.csv");
long received = stage.getFile("@~/java.csv", Paths.get("java-copy.csv"));
stage.putStream(input, "@~/java.bin");
stage.getStream("@~/java.bin", output);
```

展開先のフォルダーで実行します。

```bash
javac -cp "$MACHBASE_HOME/lib/machbase.jar" java/StageRoundTrip.java
java -cp "java:$MACHBASE_HOME/lib/machbase.jar" StageRoundTrip
```

[転送失敗と復旧](/ja/dbms/stage/transfer-errors/)
