---
type: dbms-v2
title: LPAD
weight: 265
toc: true
hiddenNav: true
funcgroup: 文字列
description: 装置番号の左側を埋めて固定幅の識別子を作ります。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT LPAD('72',4,'0');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `0072`

関連項目 · [RPAD](/ja/dbms-v2/sql/functions/rpad/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

入力文字列が指定の長さになるまで、左側（LPAD）または右側（RPAD）に文字を埋めます。

最後のパラメーター char は省略可能で、省略すると空白（' '）で埋めます。入力が指定長より長い場合は文字を追加せず、先頭から指定の長さだけ返します。

```sql
LPAD(str, len, padstr)
RPAD(str, len, padstr)
```

```sql
Mach> CREATE LOG TABLE pad_table (c1 integer, c2 varchar(15));
Created successfully.

Mach> INSERT INTO pad_table VALUES (1, 'Antonio');
1 row(s) inserted.

Mach> INSERT INTO pad_table VALUES (25, 'Johnathan');
1 row(s) inserted.

Mach> INSERT INTO pad_table VALUES (30, 'M');
1 row(s) inserted.

Mach> SELECT LPAD(to_char(c1), 5, '0') FROM pad_table;
LPAD(to_char(c1), 5, '0')
-----------------------------
00030
00025
00001
[3] row(s) selected.

Mach> SELECT RPAD(to_char(c1), 5, '0') FROM pad_table;
RPAD(to_char(c1), 5, '0')
-----------------------------
30000
25000
10000
[3] row(s) selected.

Mach> SELECT LPAD(c2, 5) FROM pad_table;
LPAD(c2, 5)
---------------
    M
Johna
Anton
[3] row(s) selected.

Mach> SELECT RPAD(c2, 5) FROM pad_table;
RPAD(c2, 5)
---------------
M
Johna
Anton
[3] row(s) selected.

Mach> SELECT RPAD(c2, 10, '***') FROM pad_table;
RPAD(c2, 10, '***')
-----------------------
M*********
Johnathan*
Antonio***
[3] row(s) selected.
```
