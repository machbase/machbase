---
type: dbms
title: JDBC の ResultSet、Statement、LOB
weight: 20
toc: true
description: Java で 0、NULL、長さ 0 の値、BLOB、CLOB を読み取り、コミットやタイムアウトがカーソルに与える影響を確認します。
nextstep: connect/jdbc/transaction-pooling
aliases:
  - /dbms/development-tools-integration/jdbc/resultset-lob/
  - /dbms/reference/sdk-api/jdbc/resultset-lob/
  - /dbms-9.0/development-tools-integration/jdbc/resultset-lob/
  - /dbms-9.0/reference/sdk-api/jdbc/resultset-lob/
---

{{< dbms_since >}}

センサー値が 0 と表示されたら、実際の 0 なのか、数値 getter で SQL NULL を読み取ったのかを確認します。`statement` は[最初の接続例](/ja/dbms/connect/jdbc/#first-query)で開いた `Statement` です。次のコードはテーブルにデータがなくても実行できます。

```java
try (java.sql.ResultSet rs = statement.executeQuery(
        "SELECT 0 AS measured, CAST(NULL AS INTEGER) AS missing")) {
    if (rs.next()) {
        int measured = rs.getInt(1);
        boolean firstNull = rs.wasNull();
        int missing = rs.getInt(2);
        boolean secondNull = rs.wasNull();
        System.out.println(measured + " " + firstNull);
        System.out.println(missing + " " + secondNull);
    }
}
```

出力は `0 false` と `0 true` です。`wasNull()` は**直前に読み取った列**の状態を示すため、別の値を読む前に確認します。`getObject(index, Integer.class)` で読み取ると、2 番目の値は Java の `null` です。以下の `sensor_tx` の例では[TRANSACTION の実習用テーブル](/ja/dbms/connect/jdbc/transaction-pooling/#create-a-transaction-table)を使います。

Machbase JDBC の ResultSet は前方のみの読み取り専用カーソルです。
Connection、Statement、ResultSet は try-with-resources で閉じます。

```java
statement.getResultSetType();        // ResultSet.TYPE_FORWARD_ONLY
statement.getResultSetConcurrency(); // ResultSet.CONCUR_READ_ONLY
```

スクロール可能または更新可能な ResultSet はサポートしません。`next()` の前、最終行の後、close 後の
getter 呼び出しや、範囲外の列インデックスは `SQLException` になります。

## 型を指定して値を取得する {#typed-retrieval}

`getObject(index, Class<T>)` と `getObject(label, Class<T>)` をサポートします。

```java
import java.math.BigDecimal;
import java.sql.Timestamp;

try (ResultSet result = statement.executeQuery(
         "SELECT id, value, created_at FROM sensor_tx")) {
    while (result.next()) {
        Integer id = result.getObject("ID", Integer.class);
        BigDecimal value =
            result.getObject("VALUE", BigDecimal.class);
        Timestamp createdAt =
            result.getObject("CREATED_AT", Timestamp.class);
    }
}
```

| Java の型 | 一般的な Machbase の型 |
|-----------|-------------------------|
| `String` | CHAR, VARCHAR, TEXT, IPV4, IPV6, JSON |
| `Short`, `Integer`, `Long` | 整数型 |
| `Float`, `Double` | 実数型 |
| `BigDecimal` | DECIMAL, NUMERIC |
| `Boolean` | BOOLEAN |
| `Timestamp`, `Date`, `Time` | DATETIME |
| `byte[]` | BINARY |
| `Blob`, `Clob` | BLOB, CLOB |

SQL NULL はオブジェクト getter で Java の `null` を返します。プリミティブ getter は 0 または `false` を返すため、直後の `wasNull()` で SQL NULL かを確認します。未対応の変換や対象クラスの null 指定は
`SQLException` になります。

Machbase SQL では空文字列リテラル `''` は SQL `NULL` です。したがって結果列の `ResultSetMetaData.isNullable()` は `columnNullable` で、`getObject()` は `null` を返します。`''''` は一重引用符 1 文字を表すため、NULL ではない文字列です。

符号なし型のデフォルトのオブジェクトマッピングは次のとおりです。

| Machbase の型 | `getObject()` の戻り値の型 |
|---------------|-------------------------|
| `USHORT` | `Integer` |
| `UINTEGER` | `Long` |
| `ULONG` | `BigInteger` |

`SHORT` は `Integer`、32 ビットの `FLOAT` は `Float` オブジェクトとして返します。
BOOLEAN 文字列は `true` と `false` のみ許可します。

## 文字・バイナリストリーム {#character-and-binary-streams}

`setAsciiStream()`、`setBinaryStream()`、`setCharacterStream()` は、長さを `int`、`long` で指定するオーバーロードと、長さを指定しないオーバーロードを提供します。`setNCharacterStream()` と
`setNString()` は専用の NCHAR 保存型ではなく、VARCHAR 経路の別名です。

ResultSet では次の getter をインデックスまたは列名で使用できます。

- `getAsciiStream()`, `getBinaryStream()`
- `getCharacterStream()`, `getNCharacterStream()`
- `getNString()`

ストリームが指定した長さより短い場合、長さが負の場合や `Integer.MAX_VALUE` を超える場合は `SQLException` が発生します。現在は値全体をクライアントのメモリに読み込むため、一度に処理する値の大きさとヒープの空きを先に確認します。

## BLOB と CLOB {#blob-and-clob}

LOG テーブルの BLOB/CLOB 列は標準の `Blob` と `Clob` オブジェクトで検索・バインドできます。

```java
import java.io.ByteArrayInputStream;
import java.io.StringReader;
import java.sql.Blob;
import java.sql.Clob;

try (PreparedStatement insert = connection.prepareStatement(
         "INSERT INTO event_log (payload, message) VALUES (?, ?)")) {
    insert.setBlob(1, new ByteArrayInputStream(payload));
    insert.setClob(2, new StringReader(message));
    insert.executeUpdate();
}

try (ResultSet result = statement.executeQuery(
         "SELECT payload, message FROM event_log")) {
    while (result.next()) {
        Blob payloadObject = result.getBlob("PAYLOAD");
        Clob messageObject = result.getClob("MESSAGE");

        byte[] payloadBytes = payloadObject.getBytes(
            1, (int) payloadObject.length());
        String messageText = messageObject.getSubString(
            1, (int) messageObject.length());

        payloadObject.free();
        messageObject.free();
    }
}
```

`Connection.createBlob()` と `createClob()` で変更可能なオブジェクトを作成し、`setBytes()`、
`setString()`、`setBinaryStream()`、`setCharacterStream()`、`truncate()` を使用できます。使用後は `free()` を呼び出します。

LOB の位置は JDBC 標準に従い 1 から始まります。部分ストリームの要求範囲全体が実際の値の範囲内にある必要があり、末尾を超える場合は短く切り詰めて返さず、SQLState `22003` になります。負の長さや Java 配列で表現できない長さは `HY090` です。`free()` 後のオブジェクト再使用は
`SQLException` になります。

LOB は値全体をクライアントのメモリに読み込みます。大きな値を一度に読み込むときは必要なメモリを先に確認してください。

## ResultSet メタデータ {#resultset-metadata}

`ResultSetMetaData.isNullable()` で SELECT 結果列の NULL 許容性を確認します。`result` は取得した `ResultSet`、`columnIndex` は 1 から始まる結果列番号です。

```java
ResultSetMetaData metadata = result.getMetaData();
int nullable = metadata.isNullable(columnIndex);
```

`columnNullableUnknown` は NOT NULL を意味しません。テーブル列の制約は
`DatabaseMetaData.getColumns()`、PRIMARY KEY は `DatabaseMetaData.getPrimaryKeys()` で別途確認します。

## 行数とフェッチ設定 {#row-counts-and-fetch-settings}

JDBC 4.2 の大量更新 API は変更件数を `long` で返します。次の `DELETE` は条件に合う行を実際に削除します。空にしてもよい実習用テーブルでだけ実行してください。`executeLargeBatch()` は、あらかじめ `addBatch()` で登録した文を実行します。

```java
long count = statement.executeLargeUpdate(
    "DELETE FROM sensor_tx WHERE id < 100");
long[] counts = statement.executeLargeBatch();
```

`setLargeMaxRows()` と `getLargeMaxRows()` も使用できます。`setMaxRows()` または
`setLargeMaxRows()` は ResultSet で取得する最大行数を制限しますが、Statement の `fetchSize` 値は変更しません。

## Statement のライフサイクル {#statement-lifecycle}

- `closeOnCompletion()` を設定すると、最後の ResultSet が閉じる際に Statement も閉じます。
- 同じ Statement を再実行する前に、前の ResultSet を閉じてください。
- コミットすると ResultSet は閉じますが、Statement と PreparedStatement は再利用できます。
- 1 つの ResultSet に対して複数スレッドから同時に `next()` や getter を呼び出さないでください。

## キャンセルとクエリタイムアウト {#cancellation-and-query-timeout}

`Statement.cancel()` は現在実行中の文を別セッションからキャンセルします。実行中の文がなければ何もせず、PreparedStatement のバインドとメタデータは維持されます。

`setQueryTimeout(seconds)` が期限切れになると、`SQLTimeoutException` と SQLState `HYT00` が発生します。同じ Statement は例外処理後に次のクエリで再利用できます。前の実行のタイムアウト処理が、次の実行をキャンセルすることはありません。

独立したクエリを並列実行するには、同じ Connection を複数ワーカーで共有せず、接続プールからワーカーごとに論理 Connection を借り出します。実行中のフェッチを終了する場合は、別スレッドから
`close()`、`cancel()`、`Connection.abort()` を呼び出せます。

## 文字コード変換の結果とメタデータ {#encoding-conversion-results-and-metadata}

BLOB_TO_TEXT の TEXT は getString または文字ストリームで、TEXT_TO_BLOB の BLOB は getBytes またはバイナリストリームで読みます。空の結果は長さ 0 かつ wasNull()=false、SQL NULL は null かつ wasNull()=true で区別します。

`CAST(... AS CHAR(n))` は VARCHAR の別名で、空白は埋め込みません。非定数のエンコード関数の結果の宣言長は 64 MiB ですが、定数畳み込みで値が決まるとメタデータの長さが実際の長さまで短くなる場合があります。ResultSetMetaData で型と長さを確認します。小さい受信バッファーや表示バッファーのサイズは結果全体の上限とは異なります。

DBMS 9.0 では BLOB と BINARY の文字型への CAST は UTF-8 デコードです。16 進表示が必要な場合、小さな値には TO_HEX を使うか、クライアントのバイナリ表示を使います。[関数リファレンス](/ja/dbms/sql/functions/functions-full/#blob_to_text)を参照してください。
