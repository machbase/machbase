---
type: dbms-v2
title: JSON_REMOVE
weight: 251
toc: true
hiddenNav: true
funcgroup: JSON
description: 指定したパスの項目を削除した JSON を返します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT JSON_REMOVE('{"temp":18,"id":7}', '$.temp');
```

**この入力の結果型**  `JSON`

**期待される結果**  `{"id":7}`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

JSON ドキュメントから指定メンバーまたは下位パスを削除します。

```sql
JSON_REMOVE(json_doc, path)
```

```sql
Mach> SELECT JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team');
JSON_REMOVE('{"owner":{"name":"machbase","team":"db"}}', '$.owner.team')
--------------------------------------------------------------------------
{"owner":{"name":"machbase"}}
[1] row(s) selected.
```

**注意事項**

- `path` には完全な JSONPath を使用してください。
- 存在しないパスは何も変更しません。
- `JSON_REMOVE(..., '$')` は許可しません。
- JSON ドキュメント引数が `NULL` なら結果は SQL `NULL` です。
