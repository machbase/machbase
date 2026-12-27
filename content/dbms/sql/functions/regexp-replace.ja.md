---
type: dbms
title: REGEXP_REPLACE
weight: 292
toc: true
hiddenNav: true
funcgroup: 正規表現
description: 装置コードの区切り文字を統一します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT REGEXP_REPLACE('line-07','-', '_');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `line_07`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

文字を消費しない `^` と `$` も一致します。次の位置は 1 と 4、置換結果は `xabc` と `abcx` です。一致しない場合は位置が 0 で元の文字列が残ります。

```sql
SELECT REGEXP_INSTR('abc', '^'), REGEXP_INSTR('abc', '$'),
       REGEXP_REPLACE('abc', '^', 'x'), REGEXP_REPLACE('abc', '$', 'x');
```

`REGEXP_REPLACE` の結果は置換しなかった部分も含めて最大 32,768 バイトです。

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
