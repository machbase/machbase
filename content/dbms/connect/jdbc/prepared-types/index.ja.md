---
type: dbms
title: JDBC の PreparedStatement とデータ型
weight: 10
toc: true
description: 同じ SQL に条件を変えて繰り返しバインドします。名前指定と位置指定、型付き NULL、空の値、配列の長さを確認します。
nextstep: connect/jdbc/resultset-lob
aliases:
  - /dbms/development-tools-integration/jdbc/prepared-types/
  - /dbms/reference/sdk-api/jdbc/prepared-types/
  - /dbms-9.0/development-tools-integration/jdbc/prepared-types/
  - /dbms-9.0/reference/sdk-api/jdbc/prepared-types/
---

{{< dbms_since >}}

センサー ID だけが変わる検索では、SQL を一度準備し、実行ごとに値を変えます。`connection` は[サーバーへの接続](/ja/dbms/connect/jdbc/#first-query)で開いた接続です。このページのコード例では[sensor_tx テーブル定義](/ja/dbms/connect/jdbc/transaction-pooling/#create-a-transaction-table)を使います。すでに作成済みならテーブルを作り直す必要はありません。Java の例では `java.sql.*` をインポートします。

{{< dbms-path "条件だけを変えて検索を繰り返す" "一度だけ準備" "値と型を指定" "実行して結果を取得" "結果を閉じる" "次の値を指定" >}}

PreparedStatement は SQL をサーバーで prepare し、パラメーターだけを変えて繰り返し実行します。
Machbase JDBC は標準の位置指定パラメーターと名前付き拡張パラメーターを提供します。

## ParameterMetaData {#parametermetadata}

`PreparedStatement.getParameterMetaData()` で実行前にパラメーターの数と型を確認できます。
INSERT、UPDATE、SELECT で同じように使用します。

```java
import java.sql.ParameterMetaData;
import java.sql.PreparedStatement;

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx " +
         "(id, value, created_at) VALUES (?, ?, ?)")) {
    ParameterMetaData metadata = statement.getParameterMetaData();

    for (int index = 1; index <= metadata.getParameterCount(); index++) {
        System.out.printf(
            "%d: type=%s precision=%d scale=%d nullable=%d%n",
            index,
            metadata.getParameterTypeName(index),
            metadata.getPrecision(index),
            metadata.getScale(index),
            metadata.isNullable(index));
    }
}
```

この例では文の準備だけを行います。値を入力しなくても、3 つのパラメーターがそれぞれ `ID`、`VALUE`、`CREATED_AT` に対応することが分かります。新しい行は作成されません。

パラメーターのインデックスは 1 から始まります。0 またはパラメーター数を超えるインデックスは
`SQLException` になります。precision は型に応じて解釈します。数値型では保存バイト数ではなく、
JDBC の 10 進桁数を表します。DATETIME は `java.sql.Types.TIMESTAMP` にマッピングされますが、データベースの型名は `DATETIME` です。

## Named Bind Parameter {#named-bind-parameter}

`:name` プレースホルダーと `MachPreparedStatement.setObject(String, Object)` は Machbase 拡張です。同じ名前が複数回現れると、その名前のすべての位置に値が適用されます。

```java
import com.machbase.jdbc.MachPreparedStatement;

try (MachPreparedStatement statement =
         (MachPreparedStatement) connection.prepareStatement(
             "SELECT id FROM sensor_tx " +
             "WHERE id = :id OR parent_id = :id")) {
    statement.setObject("id", Integer.valueOf(10));

    try (ResultSet result = statement.executeQuery()) {
        while (result.next()) {
            System.out.println(result.getInt("ID"));
        }
    }
}
```

`id=10` または `parent_id=10` の行の ID を表示します。該当する行がなければ出力は空です。

- setter に渡す名前は、先頭のコロンを付けても省略してもかまいません。
- 名前は大文字と小文字を区別します。
- 1 つの文の中で名前指定と数値インデックス指定の setter を混在させないでください。
- SQL にない名前、または名前付き・位置指定の混用は SQLState `07009` になります。
- 名前付きバインドをサポートしない旧サーバーでは SQLState `0A000` が返ります。

移植性が必要なアプリケーションは、JDBC 標準の `?` と数値インデックス setter を使用します。共通の名前構文は[Named Bind Parameter](/ja/dbms/sql/syntax/named-bind-parameter-syntax/)を参照してください。

## Prepared SELECT の再実行 {#reexecute-a-prepared-select}

同じ PreparedStatement で SELECT を繰り返し実行できます。前の ResultSet を閉じて値を再バインドすると、次の実行で新しい ResultSet を返します。

```java
try (PreparedStatement statement = connection.prepareStatement(
         "SELECT id, name FROM sensor_tx WHERE id = ?")) {
    ResultSetMetaData metadata = statement.getMetaData();
    System.out.println(metadata.getColumnCount());

    for (int id = 1; id <= 2; id++) {
        statement.setInt(1, id);
        try (ResultSet result = statement.executeQuery()) {
            while (result.next()) {
                System.out.println(result.getString("NAME"));
            }
        }
    }
}
```

Machbase JDBC では 1 つの Statement で複数の結果を同時に開くことはできません。各実行の ResultSet を読み終えて閉じてから、次の実行を開始します。準備時の `ResultSetMetaData` は Statement が開いている間、再取得できます。

## JDBC 4.2 SQLType のバインディング {#jdbc-4-2-sqltype-binding}

Java 8 の `JDBCType` でパラメーターの SQL 型を指定できます。この例は実際に `id=1` を挿入します。[コミット例](/ja/dbms/connect/jdbc/transaction-pooling/#commit-and-rollback)を実行済みなら未使用の ID に変更してください。同じ主キーを 2 回使うと重複エラーになります。

```java
import java.math.BigDecimal;
import java.sql.JDBCType;
import java.sql.Timestamp;

try (PreparedStatement statement = connection.prepareStatement(
         "INSERT INTO sensor_tx " +
         "(id, name, value, created_at, payload) " +
         "VALUES (?, ?, ?, ?, ?)")) {
    statement.setObject(1, Integer.valueOf(1), JDBCType.INTEGER);
    statement.setObject(2, "sensor-1", JDBCType.VARCHAR);
    statement.setObject(
        3, new BigDecimal("12.3400"), JDBCType.DECIMAL, 4);
    statement.setObject(
        4, Timestamp.valueOf("2026-07-26 10:00:00"),
        JDBCType.TIMESTAMP);
    statement.setObject(5, new byte[] {1, 2, 3}, JDBCType.BINARY);
    statement.executeUpdate();
}
```

不明なベンダー `SQLType` は `SQLFeatureNotSupportedException` になります。
DECIMAL と NUMERIC は `BigDecimal` を使用し、指定スケールに合わせてバインドします。

### SQL NULL {#sql-null}

`setNull()` または `setObject(index, null, JDBCType)` を使用すると、対象型に合う SQL NULL が渡されます。次の型も型付き NULL をサポートします。

- `REAL`, `BIT`, `TINYINT`, `BOOLEAN`
- `VARBINARY`, `LONGVARBINARY`, `BLOB`, `CLOB`
- `LONGVARCHAR`

符号なしパラメーターの NULL は ParameterMetaData に基づいてネイティブの NULL 値に変換されます。プロトコル上で NULL を示す値は符号なし型の最大データ値より 1 大きく、実データとして保存できません。その値を渡すと SQLState `22003` が発生します。

| Machbase の型 | Java の型 | データ範囲 |
|---------------|-----------|-------------|
| `USHORT` | `Integer` | 0～65534 |
| `UINTEGER` | `Long` | 0～4294967294 |
| `ULONG` | `BigInteger` | 0～18446744073709551614 |

NULL を入力する場合はセンチネル値を直接渡さず、`setNull()` を使用します。

## Boolean {#boolean}

`setBoolean()` と `setObject(index, value, JDBCType.BOOLEAN)` は、`true` を 1、`false` を 0 として渡します。文字列は大文字・小文字を問わず `true` と `false` のみ許可され、それ以外は SQLState `22018` になります。

## IPv4 と IPv6 {#ipv4-and-ipv6}

IP アドレス列には `MachPreparedStatement` の拡張 setter を使用できます。

```java
import com.machbase.jdbc.MachPreparedStatement;

try (MachPreparedStatement statement =
         (MachPreparedStatement) connection.prepareStatement(
             "INSERT INTO net_log(ts, src_ip, dst_ip) VALUES (?, ?, ?)")) {
    statement.setLong(1, System.currentTimeMillis() * 1_000_000L);
    statement.setIpv4(2, "192.168.1.100");
    statement.setIpv6(3, "::1");
    statement.executeUpdate();
}
```

## NULL 許容性のメタデータ {#nullable-metadata}

`ParameterMetaData.isNullable()` は `parameterNoNulls`、`parameterNullable`、
`parameterNullableUnknown` のいずれかを返します。`parameterNullableUnknown` を NOT NULL と解釈しないでください。SQL 別の判定規則は
[NULL 許容性メタデータのサポート範囲](/ja/dbms/connect/sdk-support-scope/#support-scope-sdk-nullable-metadata)を参照してください。

## 実際の空入力を明示的にバインドする {#bind-an-empty-input-explicitly-for-encoding-conversion}

プロトコル 4.0.5 に対応するサーバーとドライバーを組み合わせて使います。setString("") と setText("") の従来の NULL の扱いは変わりません。空のテキストは長さ 0 の文字ストリーム、空のバイナリは空の byte 配列または長さ 0 のバイナリストリームで渡します。

次は開いた `connection` で実行する例です。

```java
try (PreparedStatement statement = connection.prepareStatement(
        "SELECT TEXT_TO_BLOB(?, 'UTF-8')")) {
    statement.setCharacterStream(1, new java.io.StringReader(""), 0);
    try (java.sql.ResultSet result = statement.executeQuery()) {
        result.next();
        byte[] bytes = result.getBytes(1);
        System.out.println(bytes.length);       // 0
        System.out.println(result.wasNull());   // false
    }
}
```

同じパラメーターに `setNull(1, java.sql.Types.LONGVARCHAR)` を指定すると、結果は NULL です。新しいドライバーが旧サーバーに長さ 0 の値をバインドできない場合は、送信前に未対応エラーを返し、自動的に NULL に変換することはありません。空の値を格納できない列に INSERT したときのエラーと、SELECT や関数変換で空の値を保持できる動作を区別してください。

## 可変長 ARRAY の宣言と実長 {#declared-versus-actual-length-of-a-variable-length-array}

`Connection.createArrayOf()` と `PreparedStatement.setArray()` で実際の長さの配列を渡します。空の Java 配列と `setNull(index, Types.ARRAY)` を区別してください。`result.getArray(1)` で取得した `java.sql.Array` が SQL NULL でないことを確認してから、`getArray()` で実際の要素を読み取ります。`ResultSetMetaData.getPrecision()` は宣言上限で、行ごとの長さは返された配列で確認します。大きな配列や可変長配列には、ARRAY 拡張をネゴシエートするサーバーと JDBC ドライバーを使います。

## 入力型が未確定の場合 {#resolve-ambiguous-inputs}

{{< dbms_since "v9.0.0" >}}

準備時に型が決まらなければ UNKNOWN です。実行時も決まらない場合は 2851 が発生します。型付き NULL または CAST を使います。

[型推論](/ja/dbms/connect/concepts-common/#bind90)

## 期間とページ件数のバインド {#paging90}

行数には整数を渡します。浮動小数点のバインド値 `2.5` と `1.5` はどちらも 2 になります。[丸めと範囲エラー](/ja/dbms/sql/syntax/select-syntax/#page-binds)

{{< dbms_since "v9.0.0" >}}

[実習データの準備](/ja/dbms/connect/concepts-common/#paging90)

接続済みの conn で実行します。最初の結果は 2 と 3 です。

```java
String sql = "SELECT id FROM MB90_Q45S ORDER BY id " +
             "OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";
try (PreparedStatement p = conn.prepareStatement(sql)) {
    p.setLong(1, 1L);
    p.setLong(2, 2L);
    try (ResultSet r = p.executeQuery()) {
        while (r.next()) System.out.println(r.getInt(1));
    }
}
try (PreparedStatement p = conn.prepareStatement(
        "SELECT CAST(? AS INTERVAL) AS span")) {
    p.setString(1, "90 minutes");
    try (ResultSet r = p.executeQuery()) {
        if (r.next()) System.out.println(r.getString(1));
    }
}
```

残りの結果 · `01:30:00`
