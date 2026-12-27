---
type: dbms
title: SUBSTRING_INDEX
weight: 308
toc: true
hiddenNav: true
funcgroup: 文字列
description: 区切り文字の出現回数を基に、パスの先頭側または末尾側を切り出します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT SUBSTRING_INDEX('site/line/sensor','/',2);
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `site/line`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

`::` のような複数文字の区切りは全体で照合します。重複しない一致を正数なら左、負数なら右から数えます。結果は `A::B` と `B::C` です。

```sql
SELECT SUBSTRING_INDEX('A::B::C', '::', 2),
       SUBSTRING_INDEX('A::B::C', '::', -2);
```

指定した count 回だけ区切り文字 delim を見つけるまでの部分文字列を返します。count が負数の場合は文字列の末尾から区切り文字を探し、見つけた位置から末尾まで返します。

count が 0 なら NULL を返します。count が 0 以外で文字列に区切り文字がなければ、入力文字列全体を返します。

```sql
SUBSTRING_INDEX(expression, delim, count)
```

```sql
Mach> CREATE LOG TABLE substring_table (url VARCHAR(30));
Created successfully.

Mach> INSERT INTO substring_table VALUES('www.machbase.com');
1 row(s) inserted.

Mach> SELECT SUBSTRING_INDEX(url, '.', 1) FROM substring_table;
SUBSTRING_INDEX(url, '.', 1)
----------------------------------
www
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', 2) FROM substring_table;
SUBSTRING_INDEX(url, '.', 2)
----------------------------------
www.machbase
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', -1) FROM substring_table;
SUBSTRING_INDEX(url, '.', -1)
----------------------------------
com
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(SUBSTRING_INDEX(url, '.', 2), '.', -1) FROM substring_table;
SUBSTRING_INDEX(SUBSTRING_INDEX(url, '.', 2), '.', -1)
-------------------------------------------
machbase
[1] row(s) selected.

Mach> SELECT SUBSTRING_INDEX(url, '.', 0) FROM substring_table;
SUBSTRING_INDEX(url, '.', 0)
----------------------------------
NULL
[1] row(s) selected.
```
