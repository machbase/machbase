---
type: dbms
title: JSON 関数とパス演算子
weight: 40
toc: true
description: オブジェクト全体を保持するか、センサーの属性を 1 つだけ SQL の値として取り出すかを選びます。
aliases:
  - /dbms/reference/sql/functions/operators-json/
  - /dbms-9.0/reference/sql/functions/operators-json/
---

文字列を設定する[JSON_SET](/ja/dbms/sql/functions/json-set/)と、オブジェクトや配列を設定する[JSON_SET_JSON](/ja/dbms/sql/functions/json-set-json/)を比較してください。JSON の null、パスの欠落、SQL NULL は別の状態です。[復元後の検証](/ja/dbms/cookbook/check-restore/)でも区別します。

{{< dbms_since >}}

Machbase は、`JSON` 型の列に保存されたデータを操作・参照する関数と JSON ドット表記を提供します。

[設備・イベントのサンプルを準備](/assets/dbms/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms/sql/functions/sample-data/#sensors)

## クイックリファレンス {#quick-reference}

| 関数/表記 | 構文 | 説明 |
|-------------|------|------|
| JSON ドット表記 | `col.key` | JSON オブジェクトからキーの値を抽出 |
| `JSON_EXTRACT` | `JSON_EXTRACT(doc, path)` | JSON パスの値を JSON 文字列として抽出 |
| `JSON_EXTRACT_STRING` | `JSON_EXTRACT_STRING(doc, path)` | JSON パスの値を文字列として抽出 |
| `JSON_EXTRACT_INTEGER` | `JSON_EXTRACT_INTEGER(doc, path)` | JSON パスの値を整数として抽出 |
| `JSON_EXTRACT_DOUBLE` | `JSON_EXTRACT_DOUBLE(doc, path)` | JSON パスの値を実数として抽出 |
| `JSON_TYPEOF` | `JSON_TYPEOF(doc, path)` | 指定した JSON パスの値の型を確認 |
| `JSON_IS_VALID` | `JSON_IS_VALID(json_text)` | JSON 文字列の妥当性を確認 |
| `JSON_SET` | `JSON_SET(doc, path, scalar)` | JSON パスにスカラー値を設定 |
| `JSON_SET_JSON` | `JSON_SET_JSON(doc, path, json_text)` | JSON パスに JSON サブツリーを設定 |
| `JSON_REMOVE` | `JSON_REMOVE(doc, path)` | JSON パスのメンバーを削除 |

`JSON_TYPEOF` の `path` は必須引数です。JSON ドキュメント全体の型は `JSON_TYPEOF(doc, '$')` で確認します。

### 数値抽出と桁の保持 {#json-number}

識別子の全桁を保持するには文字列で抽出します。`JSON_EXTRACT_INTEGER` は LONG の有効範囲（−9223372036854775807～9223372036854775807）外の整数に NULL を返します。

```sql
SELECT JSON_EXTRACT_STRING('{"x":18446744073709551615}', '$.x'),
       JSON_EXTRACT_INTEGER('{"x":18446744073709551615}', '$.x'),
       JSON_EXTRACT('{"x":1.23456789e-10}', '$.x');
```

最初の列は `18446744073709551615` のまま、2 列目は NULL、3 列目は `1.23456789e-10` です。
`JSON_EXTRACT` は原文と異なる指数表記を使うことがあります。`JSON_EXTRACT_DOUBLE` では大きな整数が丸められる場合があります。整数・実数抽出のどちらでも `"123"` は変換でき、`"123x"` は NULL です。

---

## JSON ドット表記 {#json-dot-notation}

JSON 列の後にドット（`.`）とキー名を付けて、そのキーの値を参照します。
JSONPath 文字列を書かずに JSON 列のメンバーへアクセスする場合に使用します。

```sql
json_column.key
```

```sql
-- JSON列から特定キーの値を抽出
SELECT data.temperature AS temp FROM V2F_SENSOR_LOG;

-- WHERE句で使用
SELECT * FROM V2F_SENSOR_LOG
 WHERE data.status = 'active';
```

JSONPath 文字列を直接指定するには、`data -> '$.temperature'` のように `->` 演算子を使います。パスの先頭の `$` は文書のルートを表します。次のクエリの 2 列は同じ測定値を参照します。

```sql
SELECT data.temperature AS dot_value, data -> '$.temperature' AS path_value
FROM V2F_SENSOR_LOG ORDER BY ts;
```

先頭の 2 行には順に 20 と 25 が表示されます。数値として比較・集計するには `JSON_EXTRACT_DOUBLE(data, '$.temperature')` のように結果の型を指定します。

---

## JSON_SET {#json_set}

JSON ドキュメントの指定パスに SQL スカラー値を JSON スカラーとして保存します。

```sql
JSON_SET(json_doc, path, scalar)
```

- `path` には完全な JSONPath（`$.key.subkey` 形式）を使用してください。
- `JSON_SET(..., path, NULL)` は JSON の `null` を保存します。
- JSON ドキュメント引数が SQL `NULL` なら、結果は SQL `NULL` です。
- 配列要素の更新（`$.items[0]`）はサポートしません。

```sql
Mach> SELECT JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE');
{"ship":{"status":"DONE"}}

Mach> SELECT JSON_SET('{"count":0}', '$.count', 42);
{"count":42}
```

---

## JSON_SET_JSON {#json_set_json}

第 3 引数を JSON 文字列として解釈し、オブジェクトまたは配列のサブツリーを保存します。

```sql
JSON_SET_JSON(json_doc, path, json_text)
```

- 第 3 引数が SQL `NULL` なら、結果も SQL `NULL` です。
- 無効な JSON 文字列はエラーになります。
- 配列要素の更新はサポートしません。

```sql
Mach> SELECT JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}');
{"ship":{"owner":{"name":"machbase"}}}

Mach> SELECT JSON_SET_JSON('{"tags":{}}', '$.tags.sensors', '[1,2,3]');
{"tags":{"sensors":[1,2,3]}}
```

---

## JSON_REMOVE {#json_remove}

JSON ドキュメントから特定のメンバーまたは下位パスを削除します。

```sql
JSON_REMOVE(json_doc, path)
```

- `path` には完全な JSONPath を使用してください。
- 存在しないパスは何も変更しません。
- `JSON_REMOVE(..., '$')` は許可しません。
- JSON ドキュメント引数が SQL `NULL` なら、結果は SQL `NULL` です。

```sql
Mach> SELECT JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team');
{"owner":{"name":"machbase"}}

Mach> SELECT JSON_REMOVE('{"a":1,"b":2}', '$.a');
{"b":2}
```

---

## JSON データの挿入例 {#json-insertion-example}

```sql
-- JSON型の列を含むLOGテーブル
CREATE LOG TABLE device_log (
    ts    DATETIME,
    data  JSON
);

-- JSONデータの挿入
INSERT INTO device_log VALUES (NOW, '{"temperature":23.5,"humidity":60,"status":"active"}');

-- JSONドット表記で値を抽出
SELECT ts, data.temperature AS temp
  FROM device_log
 WHERE data.status = 'active';
```

---

## テーブルタイプ別の JSON サポート状況 {#json-support-by-table-type}

| テーブルの種類 | JSON 列 | JSON パスによる取得 | 備考 |
|------------|:---------:|:---------------:|------|
| TAG | O | O | JSON 列と JSON 関数をサポート。JSON PK は非対応 |
| LOG | O | O | 完全にサポート |
| LOOKUP | O | O | 通常の列としてサポート。JSON パスインデックスは非対応 |
| VOLATILE | X | X | JSON 列の作成不可 |
| TRANSACTION | O | O | 完全にサポート |

詳細は[JSON 型のテーブルタイプ別サポート範囲](/ja/dbms/tables/lookup/json-column-query/)を参照してください。
