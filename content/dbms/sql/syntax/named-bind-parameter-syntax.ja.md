---
type: dbms
title: :name による名前付きバインド
weight: 30
toc: true
description: SQL に同じ名前が複数回現れる場合の SDK と machsql での実行方法と、NULL を渡す規則を確認します。
aliases:
  - /dbms/reference/sql/syntax/named-bind-parameter-syntax/
  - /dbms-9.0/reference/sql/syntax/named-bind-parameter-syntax/
---

{{< dbms_since "v8.7.0" >}}

センサー番号だけを変える検索では、SQL の値の位置に `:id` を置き、実行時に値をバインドします。バインドとは SQL の準備後に実際の値を対応付ける処理です。次の文は準備してから実行する例です。`:id` に値を設定せずにコピーして直接実行すると、必要な値が不足します。

```sql
SELECT ID, NAME
FROM SENSOR_DATA
WHERE ID = :id;
```

## 名前の構文 {#name-syntax}

名前はコロンの直後に続けます。空白を入れたり一重引用符で囲んだりしません。

```text
:[A-Za-z_$][A-Za-z0-9_$]*
```

| 区分 | 例 |
|---|---|
| 有効な名前 | `:id`, `:sensor_id`, `:value2`, `:_from_time`, `:select` |
| 無効な名前 | `:1id`, `:`, `::id` |

複数の SDK で同じ SQL を共有する場合は、`[A-Za-z][A-Za-z0-9_]*` 形式の名前を推奨します。

パラメーター名は大文字と小文字を区別します。`:VALUE`、`:value`、`:VaLuE` は異なる名前です。
.NET の `MachParameterCollection` は、既存プロバイダーとの互換性のため、大文字と小文字を区別せず名前を検索します。

## 使用できる位置 {#allowed-positions}

名前付きマーカーは、値や式を指定する位置で使用します。

```sql
SELECT ID, NAME, VALUE
FROM SENSOR_DATA
WHERE CREATED_AT >= :from_time
  AND CREATED_AT < :to_time
  AND VALUE >= :minimum_value
ORDER BY CREATED_AT
LIMIT :row_count OFFSET :start_row;
```

テーブル名、列名、並べ替えの方向などはバインドで変更できません。例えば `:column_name` に `'VALUE'` を渡すと、文字列を指定したことになります。各行の `VALUE` 列を読み取るには SQL 自体にその列名を記述してください。

```sql
SELECT * FROM :table_name;               -- 使用不可
SELECT :column_name FROM SENSOR_DATA;     -- 列識別子の置き換えではない
SELECT * FROM SENSOR_DATA ORDER BY ID :direction; -- 使用不可
```

動的な識別子が必要なら、アプリケーションで許可リストを検査してから SQL を構成します。

文字列と SQL コメント内のコロンは、パラメーターとして認識されません。

```sql
SELECT ':not_a_parameter'
FROM SENSOR_DATA
WHERE ID = :id /* :ignored */;
```

## パラメーターの出現順序 {#parameter-occurrence-order}

パラメーター数は SQL 内の出現回数で数えます。次の SQL では同じ `target` という名前が 2 回現れるため、パラメーターは 2 つです。

```sql
SELECT ID, NAME
FROM SENSOR_DATA
WHERE ID = :target
   OR PARENT_ID = :target;
```

- `SQLNumParams()` は `2` を返します。
- 位置指定の API では 1 番目と 2 番目の両方に値を渡します。
- 名前付き API では 1 つの `target` の値が同名の 2 か所に適用されます。
- パラメーターのメタデータには位置ごとに個別の項目が表示されます。

例えば対象が 900 の場合、名前付き API には `target` の値を 1 つ渡します。[machsql の変数](/ja/dbms/reference/command-line-tools/machsql/)を使う場合は `$1 := 900;` と `$2 := 900;` の両方を指定します。

1 つの SQL 文で使用できるパラメーターの出現回数は最大 256 回です。

## 位置指定マーカーとの関係 {#relationship-to-positional-markers}

低レベルの位置指定 API は `?` と `:name` を SQL の出現順にバインドできます。名前、オブジェクト、マッピングを使う API では、名前なしの `?` と名前付きマーカーを併用するとエラーになります。1 つの SQL 文では 1 種類のマーカーを使ってください。

| 方式 | SQL marker | バインド |
|---|---|---|
| 位置でバインド | `?` | SQL 内の出現順に 1 から開始 |
| 名前付き SQL と位置指定 API | `:name` | SQL 内の出現順に 1 から開始 |
| 名前指定 API | `:name` | パラメーター名 |

## DML での使用例 {#dml-examples}

Named Bind Parameter は、既存のプリペアドステートメントと同じ型規則を使用します。

```sql
INSERT INTO SENSOR_DATA
    (ID, PARENT_ID, NAME, VALUE, CREATED_AT)
VALUES
    (:id, :parent_id, :name, :value, :created_at);
```

Named Bind Parameter は、テーブルごとの DML ポリシーや Edition 制約を変更しません。サポートされる DML と条件は、[DML 構文](/ja/dbms/sql/syntax/dml-syntax/)および
[サポート範囲と制約](/ja/dbms/reference/support-scope-constraints/)を参照してください。

Standard Edition と Cluster Edition は、同じ `:name` 構文と位置番号規則を使用します。実行可能な SQL とテーブルタイプは、各 Edition の既存のサポート範囲に従います。

<a id="named-bind-tag-data-update"></a>

### TAG データ UPDATE での使用 {#tag-data-update}

Machbase 8.7.0 から、Standard Edition の TAG データ UPDATE では、`WHERE` 句の NAME と BASETIME 条件値に名前付きマーカーを使用できます。

```sql
UPDATE sensor_tag
   SET value = :value,
       status = :status,
       note = :note
 WHERE name = :name
   AND time = :time;
```

同じプリペアドステートメントの再実行時に、SET、NAME、TIME の値を新しくバインドできます。一致する行がなければ、影響行数 `0` で成功します。バインドの使用にかかわらずタグ選択条件と BASETIME 条件は両方必要で、SET 対象列の制約も変わりません。

対応する条件と名前・型の情報は[TAG データの UPDATE](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)を参照してください。

## CTE での使用 {#use-in-ctes}

Standard Edition では、CTE 本文とメインの `SELECT` で Named Bind Parameter を使用できます。

```sql
WITH FILTERED AS (
    SELECT ID, NAME, VALUE
    FROM SENSOR_DATA
    WHERE ID > :minimum_id
      AND NAME = :label
)
SELECT ID, NAME, VALUE
FROM FILTERED
WHERE ID = :target_id
ORDER BY ID;
```

上の SQL を位置でバインドするときは、1 番に `minimum_id`、2 番に `label`、3 番に `target_id` を渡します。CTE の対応範囲と Standard Edition の制約は[WITH / CTE 構文](/ja/dbms/sql/syntax/cte-syntax/)を参照してください。

## NULL とデータ型 {#null-and-data-types}

NULL は、各 SDK の標準の NULL 値またはインジケーターで渡します。

| SDK | NULL 値 |
|---|---|
| Machbase SQLCLI | インジケーターの `SQL_NULL_DATA` |
| ODBC | インジケーターの `SQL_NULL_DATA` |
| JDBC | `null` |
| Node.js/TypeScript | `null` |
| Python | `None` |
| .NET | `DBNull.Value` |

`column = :value` に NULL をバインドしても、`column IS NULL` と同じ条件にはなりません。
NULL を検索するには、SQL の NULL 比較規則に従って `IS NULL` を使用します。

`INTEGER`、`VARCHAR`、`DOUBLE`、`DECIMAL`、`NUMERIC`、`DATETIME` など、既存のプリペアドステートメントのデータ型を使用できます。
`DECIMAL` や `NUMERIC` の精度を保持するには、SDK の decimal 型または文字列表現を使用してください。

## SDK 別のバインド方法 {#binding-by-sdk}

| SDK またはツール | 名前による使用方法 |
|---|---|
| Machbase SQLCLI | `SQLBindParameterByName()`, `SQLBindParameterByNameW()` |
| ODBC | `:name` の SQL を `SQLBindParameter()` の位置番号でバインド |
| JDBC | `MachPreparedStatement.setObject(String name, Object value)` |
| Node.js/TypeScript | 配列は位置指定、オブジェクトは名前指定入力 |
| Python DB-API | マッピングを渡します。2.4 のプリペアドカーソルでは `:name` と `%(name)s` を呼び出し間で再利用できます。|
| .NET | `MachCommand.Parameters.AddWithValue(":name", value)` |
| Go native | `api.Named("name", value)` |
| Go `database/sql` | `sql.Named("name", value)` |
| machsql | SQL は `:name`、値は `$1`、`$2` の順で指定 |

詳細な API とエラー処理は、[開発ツール連携](/ja/dbms/connect/)と
[machsql コマンド・オプションリファレンス](/ja/dbms/reference/command-line-tools/machsql/)を参照してください。

## 互換性とエラー {#compatibility-and-errors}

Machbase 8.7.0 の名前指定 SDK API には、この機能に対応するクライアントとサーバーの両方が必要です。旧バージョンと併用する必要がある場合は、`?` と位置指定 API を使用してください。

| 状況 | 代表的なエラー |
|---|---|
| 必要な名前がない | missing parameter |
| SQL にない名前を渡す | unknown または extra parameter |
| 名前指定と位置指定を混在 | sequence または mixed error |
| 値の型が SQL 型と合わない | type または conversion error |
| 名前指定 API を旧サーバーに使用 | unsupported |

本番コードでは、エラー文字列より SQLSTATE、エラーコード、例外型を優先して確認してください。バージョンの組み合わせごとの動作と SDK 別のエラーコードは、
[クライアント・サーバープロトコル互換性](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)を参照してください。

## 入力型が未確定の場合 {#resolve-ambiguous-inputs}

{{< dbms_since "v9.0.0" >}}

準備時に型が決まらなければ UNKNOWN です。実行時も決まらない場合は 2851 が発生します。型付き NULL または CAST を使います。

[型推論](/ja/dbms/connect/concepts-common/#bind90)
