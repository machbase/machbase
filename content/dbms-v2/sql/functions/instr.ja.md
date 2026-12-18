---
type: dbms-v2
title: INSTR
weight: 248
toc: true
hiddenNav: true
funcgroup: 文字列
description: センサーのパス文字列から、区切り文字が最初に現れる位置を探します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT INSTR('line/motor','/');
```

**この入力の結果型**  `UINTEGER`

**期待される結果**  `5`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

対象文字列内でパターン文字列が始まる位置を返します。位置は 1 始まりです。

* パターンがなければ 0 を返します。
* 検索パターンの長さが 0、または NULL の場合は NULL を返します。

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
