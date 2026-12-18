---
type: dbms-v2
title: JSON_SET_JSON
weight: 253
toc: true
hiddenNav: true
funcgroup: JSON
description: JSON オブジェクトや配列を文字列で囲まず、そのまま指定パスの値に設定します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT JSON_SET_JSON('{"temp":18}', '$.temp', '[18,20]');
```

**この入力の結果型**  `JSON`

**期待される結果**  `{"temp":[18,20]}`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

第 3 引数を JSON 文字列として解釈し、オブジェクトまたは配列のサブツリーを保存します。

```sql
JSON_SET_JSON(json_doc, path, json_text)
```

```sql
Mach> SELECT JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}');
JSON_SET_JSON('{"ship":{}}', '$.ship.owner', '{"name":"machbase"}')
----------------------------------------------------------------------------
{"ship":{"owner":{"name":"machbase"}}}
[1] row(s) selected.
```

**注意事項**

- `path` には完全な JSONPath を使用してください。
- 第 3 引数が SQL `NULL` なら、結果も SQL `NULL` です。
- 無効な JSON 文字列はエラーになります。
- オブジェクトのパスを中心にサポートします。
- 配列要素の更新はサポートしません。
