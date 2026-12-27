---
type: dbms
title: REGEXP_INSTR
weight: 290
toc: true
hiddenNav: true
funcgroup: 正規表現
description: 文字列内でパターンに一致した部分の開始位置を求めます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT REGEXP_INSTR('MOTOR-07','[0-9]+');
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `7`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

文字を消費しない `^` と `$` も一致します。次の位置は 1 と 4、置換結果は `xabc` と `abcx` です。一致しない場合は位置が 0 で元の文字列が残ります。

```sql
SELECT REGEXP_INSTR('abc', '^'), REGEXP_INSTR('abc', '$'),
       REGEXP_REPLACE('abc', '^', 'x'), REGEXP_REPLACE('abc', '$', 'x');
```

`REGEXP_REPLACE` の結果は置換しなかった部分も含めて最大 32,768 バイトです。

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
