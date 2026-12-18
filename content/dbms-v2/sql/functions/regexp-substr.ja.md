---
type: dbms-v2
title: REGEXP_SUBSTR
weight: 293
toc: true
hiddenNav: true
funcgroup: 正規表現
description: センサー名から数字の部分だけを取り出します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT REGEXP_SUBSTR('MOTOR-07','[0-9]+');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `07`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`REGEXP_SUBSTR` は正規表現に一致する部分文字列を返します。

```sql
REGEXP_SUBSTR(source, pattern[, position[, occurrence[, match_param]]])
```

- `source` は `VARCHAR` である必要があります。
- `pattern` は定数の `VARCHAR` 正規表現である必要があります。
- `position` と `occurrence` は `1` 以上の整数定数です。
- `match_param` は `c` または `i` を使用できます。デフォルトは `c` です。

```sql
SELECT REGEXP_SUBSTR('TechOnTheNet', 'a|e|i|o|u', 1, 2, 'i');
```
