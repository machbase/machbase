---
type: dbms
title: SUBSTR
weight: 307
toc: true
hiddenNav: true
funcgroup: 文字列
description: 開始位置と長さを指定してパスの一部を取り出します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT SUBSTR('line07',5,2);
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `07`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

有効な UTF-8 の `SUBSTR` の位置・長さと `LPAD`・`RPAD` の指定長は Unicode コードポイント単位です。`LENGTH` は格納バイト数です。[文字位置の例](/ja/dbms/sql/functions/instr/#reference)
不正な UTF-8 はバイト単位で処理します。文字数が収まっても VARCHAR の結果は 32,768 バイトまでです。

文字列型の列の START 位置から SIZE の長さの部分文字列を返します。

* START は 1 始まりで、0 の場合は NULL を返します。
* SIZE が START 位置からの残りの文字列長より大きい場合は、START 位置から末尾まで返します。
SIZE は省略可能で、省略すると文字列長を使用します。

```sql
SUBSTRING(column_name, start, [length])
```

```sql
Mach> CREATE LOG TABLE substr_table (c1 VARCHAR(10));
Created successfully.

Mach> INSERT INTO substr_table values('ABCDEFG');
1 row(s) inserted.

Mach> INSERT INTO substr_table values('abstract');
1 row(s) inserted.

Mach> SELECT SUBSTR(c1, 1, 1) FROM substr_table;
SUBSTR(c1, 1, 1)
--------------------
a
A
[2] row(s) selected.

Mach> SELECT SUBSTR(c1, 3, 3) FROM substr_table;
SUBSTR(c1, 3, 3)
--------------------
str
CDE
[2] row(s) selected.

Mach> SELECT SUBSTR(c1, 2) FROM substr_table;
SUBSTR(c1, 2)
-----------------
bstract
BCDEFG
[2] row(s) selected.

Mach> drop table substr_table;
Dropped successfully.

Mach> CREATE LOG TABLE substr_table (c1 VARCHAR(10));
Created successfully.

Mach> INSERT INTO substr_table values('ABCDEFG');
1 row(s) inserted.

Mach> SELECT SUBSTR(c1, 1, 1) FROM substr_table;
SUBSTR(c1, 1, 1)
--------------------
A
[1] row(s) selected.

Mach> SELECT SUBSTR(c1, 3, 3) FROM substr_table;
SUBSTR(c1, 3, 3)
--------------------
CDE
[1] row(s) selected.

Mach> SELECT SUBSTR(c1, 2) FROM substr_table;
SUBSTR(c1, 2)
-----------------
BCDEFG
[1] row(s) selected.
```
