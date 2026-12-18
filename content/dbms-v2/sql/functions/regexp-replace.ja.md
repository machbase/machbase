---
type: dbms-v2
title: REGEXP_REPLACE
weight: 292
toc: true
hiddenNav: true
funcgroup: 正規表現
description: 装置コードの区切り文字を統一します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT REGEXP_REPLACE('line-07','-', '_');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `line_07`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`REGEXP_REPLACE` は正規表現に一致する文字列を置換します。

```sql
REGEXP_REPLACE(source, pattern[, replacement[, position[, occurrence[, match_param]]]])
```

- `source` は `VARCHAR` である必要があります。
- `pattern` と `replacement` は定数の `VARCHAR` 値である必要があります。
- `replacement` を省略すると一致文字列を削除します。
- `position` は `1` 以上の整数定数です。
- `occurrence` は整数定数です。`0` ならすべての一致を置換し、`0` より大きい場合は指定した順番の一致だけを置換します。
- `match_param` は `c` または `i` を使用できます。デフォルトは `c` です。

```sql
SELECT REGEXP_REPLACE('TechOnTheNet', 'a|e|i|o|u', 'Z', 1, 2, 'i');
```
