---
type: dbms-v2
title: REGEXP_LIKE
weight: 291
toc: true
hiddenNav: true
funcgroup: 正規表現
description: センサー名が指定のコード形式に合うかを調べます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT REGEXP_LIKE('MOTOR-07', '^MOTOR-[0-9]+$');
```

**この入力の結果型**  `BOOLEAN`

**期待される結果**  `TRUE`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`REGEXP_LIKE` は文字列が正規表現パターンに一致するか検査します。Boolean 値を返し、主に `WHERE` 句で使用します。

```sql
REGEXP_LIKE(source, pattern)
REGEXP_LIKE(source, pattern, match_param)
```

- `source` は `VARCHAR` である必要があります。
- `pattern` は定数の `VARCHAR` 正規表現である必要があります。
- `match_param` は省略可能で、定数の `VARCHAR` を指定します。`c` は大文字小文字を区別し、`i` は区別しません。デフォルトは `c` です。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT *
FROM V2F_SENSOR_TEXT
WHERE REGEXP_LIKE(message, 'error|warn', 'i');
```
