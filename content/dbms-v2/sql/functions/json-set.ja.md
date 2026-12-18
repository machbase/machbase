---
type: dbms-v2
title: JSON_SET
weight: 252
toc: true
hiddenNav: true
funcgroup: JSON
description: JSON オブジェクトの指定パスにスカラー値を設定します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT JSON_SET('{"temp":18}', '$.temp', 20);
```

**この入力の結果型**  `JSON`

**期待される結果**  `{"temp":20}`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

JSON ドキュメントの指定パスに SQL スカラー値を JSON スカラーとして保存します。

```sql
JSON_SET(json_doc, path, scalar)
```

```sql
Mach> SELECT JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE');
JSON_SET('{"ship":{"status":"READY"}}', '$.ship.status', 'DONE')
--------------------------------------------------------------------------------
{"ship":{"status":"DONE"}}
[1] row(s) selected.
```

**注意事項**

- `path` には完全な JSONPath を使用してください。
- `JSON_SET(..., path, NULL)` は JSON の `null` を保存します。
- JSON ドキュメント引数が `NULL` なら結果は SQL `NULL` です。
- `path` が `NULL` や空文字列ならエラーになります。
- オブジェクトのパスを中心にサポートします。
- 配列要素の更新（例 `$.items[0]`）はサポートしません。
