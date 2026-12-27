---
type: dbms
title: LENGTH
weight: 261
toc: true
hiddenNav: true
funcgroup: 文字列
description: 文字列やバイナリ値の長さを調べます。韓国語などでは文字数とバイト数が異なることがあります。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT LENGTH('MOTOR');
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `5`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

有効な UTF-8 の `SUBSTR` の位置・長さと `LPAD`・`RPAD` の指定長は Unicode コードポイント単位です。`LENGTH` は格納バイト数です。[文字位置の例](/ja/dbms/sql/functions/instr/#reference)
不正な UTF-8 はバイト単位で処理します。文字数が収まっても VARCHAR の結果は 32,768 バイトまでです。

文字列型の列の長さを返します。戻り値は英字（ASCII）を基準とするバイト数です。

```sql
LENGTH(column_name)
```

```sql
Mach> CREATE LOG TABLE length_table (id1 INTEGER, id2 DOUBLE, name VARCHAR(15));
Created successfully.

Mach> INSERT INTO length_table VALUES(1, 10, 'Around the Horn');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(NULL, 20, 'Alfreds Futterkiste');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(3, NULL, 'Antonio Moreno');
1 row(s) inserted.

Mach> INSERT INTO length_table VALUES(4, 40, NULL);
1 row(s) inserted.

Mach> select * FROM length_table;
ID1         ID2                         NAME
-------------------------------------------------------------
4           40                          NULL
3           NULL                        Antonio Moreno
NULL        20                          Alfreds Futterk
1           10                          Around the Horn
[4] row(s) selected.

Mach> select id1 * 10 FROM length_table;
id1 * 10
-----------------------
40
30
NULL
10
[4] row(s) selected.

Mach> select * FROM length_table Where id1 > 1 and id2 < 50;
ID1         ID2                         NAME
-------------------------------------------------------------
4           40                          NULL
[1] row(s) selected.

Mach> select name || ' with null concat' FROM length_table;
name || ' with null concat'
------------------------------------
NULL
Antonio Moreno with null concat
Alfreds Futterk with null concat
Around the Horn with null concat
[4] row(s) selected.

Mach> select LENGTH(name) FROM length_table;
LENGTH(name)
---------------
NULL
14
15
15
[4] row(s) selected.
```
