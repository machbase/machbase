---
type: dbms
title: LTRIM
weight: 266
toc: true
hiddenNav: true
funcgroup: 文字列
description: コードの先頭にある余分な埋め文字を取り除きます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT LTRIM('007','0');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `7`

関連項目 · [RTRIM](/ja/dbms/sql/functions/rtrim/)

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

有効な UTF-8 のパターンは文字集合です。`LTRIM('ABBA7','BA')` と `RTRIM('7ABBA','BA')` はともに `7` を返します。順序にかかわらず連続する A と B を取り除きます。

第 1 引数から、パターン文字列に含まれる文字を取り除きます。LTRIM は左端から、RTRIM は右端から順に調べ、パターンにない文字が現れた時点で止まります。すべての文字がパターンに含まれる場合は NULL を返します。

パターンを省略すると、空白（' '）を削除します。

```sql
LTRIM(column_name, pattern)
RTRIM(column_name, pattern)
```

```sql
Mach> CREATE LOG TABLE trim_table1(name VARCHAR(10));
Created successfully.

Mach> INSERT INTO trim_table1 VALUES ('   smith   ');
1 row(s) inserted.

Mach> SELECT ltrim(name) FROM trim_table1;
ltrim(name)
---------------
smith
[1] row(s) selected.

Mach> SELECT rtrim(name) FROM trim_table1;
rtrim(name)
---------------
   smith
[1] row(s) selected.

Mach> SELECT ltrim(name, ' s') FROM trim_table1;
ltrim(name, ' s')
---------------------
mith
[1] row(s) selected.

Mach> SELECT rtrim(name, 'h ') FROM trim_table1;
rtrim(name, 'h ')
---------------------
   smit
[1] row(s) selected.

Mach> CREATE LOG TABLE trim_table2 (name VARCHAR(10));
Created successfully.

Mach> INSERT INTO trim_table2 VALUES ('ddckaaadkk');
1 row(s) inserted.

Mach> SELECT ltrim(name, 'dc') FROM trim_table2;
ltrim(name, 'dc')
---------------------
kaaadkk
[1] row(s) selected.

Mach> SELECT rtrim(name, 'dk') FROM trim_table2;
rtrim(name, 'dk')
---------------------
ddckaaa
[1] row(s) selected.

Mach> SELECT ltrim(name, 'dckak') FROM trim_table2;
ltrim(name, 'dckak')
------------------------
NULL
[1] row(s) selected.

Mach> SELECT rtrim(name, 'dckak') FROM trim_table2;
rtrim(name, 'dckak')
------------------------
NULL
[1] row(s) selected.
```
