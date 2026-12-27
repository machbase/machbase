---
type: dbms
title: INSTR
weight: 248
toc: true
hiddenNav: true
funcgroup: 文字列
description: センサーのパス文字列から、区切り文字が最初に現れる位置を探します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT INSTR('line/motor','/');
```

**この入力の結果型**  `UINTEGER`

**期待される結果**  `5`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

有効な UTF-8 では `SUBSTR` と同じく先頭を 1 とする文字位置を使います。`LENGTH` はバイト数です。

```sql
SELECT INSTR('温度X', 'X'), LENGTH('温度X'), SUBSTR('温度X', 1, 2);
```

| 文字 | 温 | 度 | X |
|---|---:|---:|---:|
| 位置 | 1 | 2 | 3 |
| UTF-8 | 1–3 | 4–6 | 7 |

結果は `3`、`7`、`温度` です。不正な UTF-8 ではバイト位置を使います。

対象文字列内でパターン文字列が始まる位置を返します。位置は 1 始まりです。

* パターンがなければ 0 を返します。
* VARCHAR の空パターンは NULL 扱いです。TEXT では NULL パターンは NULL、長さが 0 の非 NULL パターンは 1 を返します。

```sql
INSTR(target_string, pattern_string)
```

```sql
Mach> CREATE LOG TABLE string_table(c1 VARCHAR(20));
Created successfully.

Mach> INSERT INTO string_table VALUES ('abstract');
1 row(s) inserted.

Mach> INSERT INTO string_table VALUES ('override');
1 row(s) inserted.

Mach> SELECT c1, INSTR(c1, 'act') FROM string_table;
c1                    INSTR(c1, 'act')
------------------------------------------
override              0
abstract              6
[2] row(s) selected.
```
