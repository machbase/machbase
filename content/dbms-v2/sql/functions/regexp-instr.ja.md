---
type: dbms-v2
title: REGEXP_INSTR
weight: 290
toc: true
hiddenNav: true
funcgroup: 正規表現
description: 文字列内でパターンに一致した部分の開始位置を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT REGEXP_INSTR('MOTOR-07','[0-9]+');
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `7`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`REGEXP_INSTR` は正規表現に一致する位置を 1 始まりで返します。一致する値がなければ `0` を返します。

```sql
REGEXP_INSTR(source, pattern[, position[, occurrence[, return_pos[, match_param]]]])
```

- `source` は `VARCHAR` である必要があります。
- `pattern` は定数の `VARCHAR` 正規表現である必要があります。
- `position` と `occurrence` は `1` 以上の整数定数です。
- `return_pos` は整数定数です。`0` は開始位置、`1` は一致した文字列の直後の位置を返します。
- `match_param` は `c` または `i` を使用できます。デフォルトは `c` です。

```sql
SELECT REGEXP_INSTR('TechOnTheNet', 'The', 1, 1, 1, 'i');
```
