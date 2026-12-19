---
type: dbms
title: JDBC の Append API
weight: 50
toc: true
description: JDBC で LOG テーブルに連続入力し、コールバックと最終的な成功・失敗件数を実際の保存行と照合します。
nextstep: connect/data-input-load-export/array-append
aliases:
  - /dbms/development-tools-integration/jdbc/append-api/
  - /dbms/reference/sdk-api/jdbc/append-api/
  - /dbms-9.0/development-tools-integration/jdbc/append-api/
  - /dbms-9.0/reference/sdk-api/jdbc/append-api/
---

{{< dbms_since >}}

収集プログラムが送信した行数と実際の保存行数を照合します。`executeAppendData` の呼び出しが 1 回成功しても、全体の成否はセッションを閉じてから判断します。

{{< dbms-path "JDBC で入力した行の検証" "セッションを開く" "行を送信" "応答を確認" "セッションを閉じる" "保存件数を照合" >}}

Machbase Append API は複数行を連続して入力する大量入力 API です。JDBC では `MachStatement` の拡張メソッドを使用します。このページは LOG 入力の例を中心に説明します。他のテーブルタイプのサポート範囲は[SDK サポート表](/ja/dbms/connect/sdk-support-scope/#append-table-type-matrix)も確認してください。

## API {#api}

| メソッド | 説明 |
|--------|------|
| `executeAppendOpen(tableName, errorCheckCount)` | Append セッションを開始し、列メタデータを返します。|
| `executeAppendOpen(tableName, inputColumns, errorCheckCount)` | Machbase DBMS 8.7.0 で選択列または ARRAY 要素を対象に Append セッションを開始します。|
| `executeAppendData(metadata, data)` | 1 行を送信します。|
| `executeAppendDataByTime(metadata, time, data)` | ナノ秒単位の時刻を指定して 1 行を送信します。|
| `executeAppendFlush()` | 保留中の応答を同期します。|
| `executeAppendClose()` | Append セッションを終了します。|
| `executeSetAppendErrorCallback(callback)` | 行エラーのコールバックを登録します。|
| `getAppendSuccessCount()` | 成功した行数を返します。|
| `getAppendFailureCount()` | 失敗した行数を返します。|

公開メソッド `executeAppendData()` は成功すると `1` を返し、無効な内部結果には `SQLException` をスローします。最終的な成功・失敗件数とコールバックも確認します。

## 入力例 {#ingestion-example}

[Java で接続したセッション](/ja/dbms/connect/jdbc/#first-query)の `connection` を使います。次のテーブルは空の実習用データベースで一度だけ作成します。同じ名前のテーブルがあれば、例全体で名前を変更してください。ここでは JDBC で直接接続して `MachStatement` を使います。

```sql
CREATE LOG TABLE sensor_data (
    time DATETIME,
    name VARCHAR(40),
    value DOUBLE
);
```

```java
import com.machbase.jdbc.MachStatement;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.util.ArrayList;

try (MachStatement statement =
         (MachStatement) connection.createStatement()) {
    ResultSet appendResult =
        statement.executeAppendOpen("sensor_data", 100);
    try {
        ResultSetMetaData metadata = appendResult.getMetaData();

        statement.executeSetAppendErrorCallback(
            (errorNumber, errorMessage, rowMessage) ->
                System.err.printf(
                    "Append error [%05d]: %s%n%s%n",
                    errorNumber, errorMessage, rowMessage));

        long baseTime = System.currentTimeMillis() * 1_000_000L;

        for (int index = 0; index < 10_000; index++) {
            ArrayList<Object> row = new ArrayList<>();
            row.add(baseTime + index);
            row.add("sensor-" + (index % 10));
            row.add(20.0 + index * 0.001);

            int result = statement.executeAppendData(metadata, row);
            if (result != 1) {
                throw new SQLException(
                    "Append failed at row " + index);
            }
        }

        statement.executeAppendFlush();
    } finally {
        try {
            statement.executeAppendClose();
        } finally {
            appendResult.close();
        }
    }

    System.out.printf("success=%d failure=%d%n",
        statement.getAppendSuccessCount(),
        statement.getAppendFailureCount());
}
```

空のテーブルで一度実行すると、期待される結果は `success=10000 failure=0` です。次の SQL でタグごとの実際の入力件数を確認してください。`sensor-0` から `sensor-9` までの 10 個の名前に、それぞれ 1,000 行あるはずです。

```sql
SELECT name, COUNT(*) AS samples
FROM sensor_data
GROUP BY name
ORDER BY name;
```

一致しない場合は、失敗のコールバックと最終件数を、保存済みの行のキーや時刻と照合します。そのまま再実行すると成功した行も重複する可能性があります。コールバックのメッセージには元の値が含まれることがあるため、共用ログにそのまま記録しないでください。

## ARRAY と選択列 {#array-and-selected-columns}

以下の `statement` は[入力例](#ingestion-example)と同じ `MachStatement` です。スパース ARRAY の入力では列の選択は任意です。通常の `executeAppendOpen(tableName, errorCheckCount)` で開き、返されたメタデータに合わせて `MachSparseArray` を行の ARRAY 値として渡します。

```java
ResultSet opened = statement.executeAppendOpen("ARRAY_APPEND_FULL_EXAMPLE", 0);
```

接続・入力・Close・検索を含む[通常 Open の例](/ja/dbms/connect/data-input-load-export/array-append/#jdbc-full-open)を先に確認してください。`ID` と ARRAY 列を宣言順で渡し、自動の `_arrival_time` は行に追加しません。

Machbase DBMS 8.7.0 では、`executeAppendOpen()` のオーバーロードに列名や
`ARRAY_COLUMN[position]` を渡せます。

```java
ResultSet appendResult = statement.executeAppendOpen(
    "sensor_array",
    new String[] {"ID", "CHANNELS[0]", "CHANNELS[3]"},
    0);
```

行ごとに異なる ARRAY 位置を入力する場合は、`MachConnection.createSparseArrayOf()` で
`MachSparseArray` を作成します。map キーは 0 から始まり、空の map は全要素が NULL の ARRAY です。
Java の `null` は配列全体の NULL です。

```java
Map<Integer, Object> entries = new HashMap<Integer, Object>();
entries.put(Integer.valueOf(1), Integer.valueOf(200));
entries.put(Integer.valueOf(3), Integer.valueOf(400));

MachSparseArray sparse = connection.createSparseArrayOf(
    "INT32", 4, entries);
```

密な ARRAY の取得とプリペアドステートメントでの入力には、`java.sql.Array`、`Connection.createArrayOf()`、
`PreparedStatement.setArray()` を使用します。全体例と対象の衝突規則は
[Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/)を参照してください。

SQL の ARRAY 要素対象と `MachSparseArray` の位置は 0 始まりです。JDBC 標準のパラメーター番号と
`java.sql.Array.getArray(index, count)` のスライスインデックスは従来どおり 1 始まりのため、混同しないでください。

## DATETIME {#datetime}

Append の DATETIME 値はエポックナノ秒単位の `long` で渡します。

```java
long epochNanoseconds =
    System.currentTimeMillis() * 1_000_000L;
```

`executeAppendDataByTime()` は別の時刻値を受け取るテーブル入力経路で使用します。入力列の順序と Java の型は、`executeAppendOpen()` が返した ResultSetMetaData に合わせます。

## フラッシュとクローズ {#flush-and-close}

1. `executeAppendOpen()` でセッションを開始します。
2. `executeAppendData()` を繰り返し呼び出します。
3. 途中の確認が必要な場合は `executeAppendFlush()` を呼び出します。
4. 全入力を送った後、`executeAppendClose()` を呼び出します。
5. 成功・失敗件数とコールバックの結果を確認します。

例外時にも Append セッションと Statement が閉じるよう、try-with-resources と `finally` を使用します。コールバックでは失敗行を別途保存またはログ記録し、無条件の再試行で重複入力を作らないよう業務キーを使用します。

## サイズと使用範囲 {#size-and-scope}

順序指定の Append はプロトコルのパケット上限を共有するため、1 行のエンコード後の合計サイズを 64 KiB 未満に抑えます。BLOB や CLOB のような大きな値を入力する場合は、行サイズとクライアントのメモリ使用量を併せて確認します。

TRANSACTION テーブルの Append バッチは SQL トランザクションに含まれず、独立して反映されます。ロールバックが必要な複数の DML には[JDBC トランザクション](/ja/dbms/connect/jdbc/transaction-pooling/)を使用します。
