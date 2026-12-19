---
type: dbms
title: JDBC の DatabaseMetaData
weight: 40
toc: true
description: 現在の接続でドライバーのバージョン、利用できるテーブルと列、主キー、セーブポイントの対応状況、分離レベルを調べます。
nextstep: connect/jdbc/transaction-pooling
aliases:
  - /dbms/development-tools-integration/jdbc/database-metadata/
  - /dbms/reference/sdk-api/jdbc/database-metadata/
  - /dbms-9.0/development-tools-integration/jdbc/database-metadata/
  - /dbms-9.0/reference/sdk-api/jdbc/database-metadata/
---

{{< dbms_since >}}

連携先のアプリでテーブルが見つからない場合は、[最初の接続例](/ja/dbms/connect/jdbc/#first-query)と同じアカウントで以下を確認します。`connection` は開いている JDBC 接続です。

| 確認対象 | 使用する API |
|---|---|
| 別のデータベースに接続していないか | `connection.getCatalog()` |
| 対象の所有者のテーブルやビューがあるか | `metadata.getTables()` |
| 列名・型と NULL 許容性 | `getColumns()` |
| 主キーの順序とインデックス構成 | `getPrimaryKeys()`, `getIndexInfo()` |
| 必要な機能が実際に利用できるか | [対応範囲を確認](#check-supported-features) |

具体的な列の例には[実習用の sensor_tx テーブル](/ja/dbms/connect/jdbc/transaction-pooling/#create-a-transaction-table)を使います。接続情報の確認だけならテーブルの作成は不要です。

`Connection.getMetaData()` はドライバー、サーバー、スキーマオブジェクト、JDBC 機能の情報を返します。結果列は JDBC 標準の名前と順序を使用するため、数値の位置より列名で読み取ることを推奨します。

```java
import java.sql.DatabaseMetaData;

DatabaseMetaData metadata = connection.getMetaData();

System.out.println(metadata.getDriverName());
System.out.println(metadata.getDriverVersion());
System.out.println(metadata.getDatabaseProductName());
System.out.println(metadata.getDatabaseProductVersion());
```

## テーブルと VIEW {#tables-and-views}

```java
try (ResultSet tables = metadata.getTables(
         null, null, "%", new String[] {"TABLE", "VIEW"})) {
    while (tables.next()) {
        System.out.printf("%s %s%n",
            tables.getString("TABLE_NAME"),
            tables.getString("TABLE_TYPE"));
    }
}
```

`getTables()` は TABLE と VIEW を区別します。Machbase の詳細なテーブルタイプは `REMARKS` で確認します。アプリケーションは特定の位置番号に依存せず、標準列名を使用します。

## 列 {#columns}

```java
try (ResultSet columns = metadata.getColumns(
         null, null, "SENSOR_TX", "%")) {
    while (columns.next()) {
        System.out.printf(
            "%s %s size=%d nullable=%s%n",
            columns.getString("COLUMN_NAME"),
            columns.getString("TYPE_NAME"),
            columns.getInt("COLUMN_SIZE"),
            columns.getString("IS_NULLABLE"));
    }
}
```

`NULLABLE` は数値定数、`IS_NULLABLE` は `YES`、`NO`、または空文字列で返ります。
LOOKUP と VOLATILE テーブルの PRIMARY KEY は、明示的な NOT NULL 句がなくても `columnNoNulls` と
`NO` で返ります。

VARCHAR、DATETIME、BINARY、BLOB、CLOB など数値属性が適用されない列の `DECIMAL_DIGITS` と
`NUM_PREC_RADIX` は SQL NULL です。`getInt()` の 0 だけを見ず、`getObject()` または `wasNull()` で
NULL かどうかを確認します。

## PRIMARY KEY とインデックス {#primary-keys-and-indexes}

```java
try (ResultSet keys = metadata.getPrimaryKeys(
         null, null, "SENSOR_TX")) {
    while (keys.next()) {
        System.out.printf("%s position=%d%n",
            keys.getString("COLUMN_NAME"),
            keys.getShort("KEY_SEQ"));
    }
}

try (ResultSet indexes = metadata.getIndexInfo(
         null, null, "SENSOR_TX", false, false)) {
    while (indexes.next()) {
        System.out.printf("%s %s%n",
            indexes.getString("INDEX_NAME"),
            indexes.getString("COLUMN_NAME"));
    }
}
```

PRIMARY KEY かどうかを `ResultSetMetaData.isNullable()` の値から推測しません。
`getPrimaryKeys()` と `getIndexInfo()` を使用します。

SELECT 結果の直接の列が PK かどうかは、Machbase JDBC 拡張の
`MachResultSetMetaData.isPrimaryKey(column)` で確認できます。

```java
import com.machbase.jdbc.MachResultSetMetaData;

try (ResultSet result = statement.executeQuery(
         "SELECT ID, ID + 1 AS ID_EXPR FROM SENSOR_TX")) {
    MachResultSetMetaData resultMetadata =
        (MachResultSetMetaData) result.getMetaData();
    System.out.println(resultMetadata.isPrimaryKey(1)); // trueまたはfalse
    System.out.println(resultMetadata.isPrimaryKey(2)); // expression: false
}
```

`getPrimaryKeys()` はテーブルカタログの PK を検索し、`isPrimaryKey()` は現在の SELECT 結果の列メタデータを取得します。旧バージョンのサーバーまたは SDK に接続した場合、結果列の PK フラグが
`false` として返る場合があります。

## スキーマと型情報 {#schema-and-type-information}

次のメソッドは JDBC 標準形式の ResultSet を返します。

- `getSchemas()`, `getCatalogs()`, `getTableTypes()`
- `getTypeInfo()`
- `getTables()`, `getColumns()`
- `getPrimaryKeys()`, `getIndexInfo()`

未対応の任意メタデータ検索は、null や非標準の ResultSet ではなく、標準列を持つ空の ResultSet を返す場合があります。機能を使用する前に機能メソッドを確認します。

```java
if (metadata.supportsSavepoints()) {
    // 対応環境でのみセーブポイントを使用します。
}
```

## catalog {#catalog}

`Connection.getCatalog()` と `setCatalog()` は、ドライバーが公開する現在のカタログ値を管理します。メタデータメソッドのカタログ引数は、この値と一致する要求をフィルターするために使用します。

```java
String initialCatalog = connection.getCatalog();
connection.setCatalog(initialCatalog);
```

接続プールに論理 Connection を返却すると、カタログは URL で決まる初期値に復元されます。前の接続貸し出し期間で取得した DatabaseMetaData オブジェクトは、次の貸し出し期間で再利用しません。

## サポート範囲の確認 {#check-supported-features}

Machbase JDBC は実際のサポート範囲を機能情報に反映します。たとえばトランザクションの分離レベル、
ResultSet の種類、セーブポイント、生成キー、複数結果の同時オープンのサポートを次のように確認します。

```java
System.out.println(metadata.supportsTransactions());
System.out.println(connection.getTransactionIsolation());
System.out.println(metadata.supportsTransactionIsolationLevel(
    Connection.TRANSACTION_REPEATABLE_READ));
System.out.println(metadata.supportsTransactionIsolationLevel(
    Connection.TRANSACTION_SERIALIZABLE));
System.out.println(metadata.supportsResultSetType(
    ResultSet.TYPE_FORWARD_ONLY));
System.out.println(metadata.supportsSavepoints());
System.out.println(metadata.supportsGetGeneratedKeys());
System.out.println(metadata.supportsMultipleOpenResults());
```

JDBC 3.1.0 が 9.0 Standard サーバーで `TX_SAVEPOINTS=1` を確認した場合、`supportsSavepoints()` は `true`、`getTransactionIsolation()` は `Connection.TRANSACTION_REPEATABLE_READ`（4）を返します。この場合、`TRANSACTION_SERIALIZABLE` の対応状況は `false` です。旧ドライバーとの違いは[分離レベル](/ja/dbms/connect/jdbc/transaction-pooling/#isolation-level-and-cursors)を確認してください。

`Driver.jdbcCompliant()` が `false` であることと、個々の JDBC API のサポート状況は別です。アプリケーションは必要な機能を直接確認します。

Standard Edition で ROWID 対応サーバーに接続すると、`supportsGetGeneratedKeys()` は `true`、
`getRowIdLifetime()` は `ROWID_VALID_OTHER` を返します。非対応サーバーまたは Cluster Edition では、それぞれ `false` と `ROWID_UNSUPPORTED` を返します。使用例は
[ROWID と INSERT 結果 ID](/ja/dbms/sql/rowid/)を参照してください。

## キー属性の確認 {#inspect-keys}

{{< dbms_since "v9.0.0" >}}

主キー列は IS_PRIMARY_KEY、索引の種類は RDB_KIND で確認します。索引名だけで判定しないでください。

[カタログ照会](/ja/dbms/reference/system-catalog/meta/#keys90)
