---
type: dbms-v2
title: NVL
weight: 277
toc: true
hiddenNav: true
funcgroup: 条件とNULL
description: 値が NULL の行だけに表示用の代替値を指定します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT NVL(CAST(NULL AS INTEGER), 0);
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `0`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

列値が NULL なら指定値で置き換え、NULL でなければ元の値を返します。

```sql
NVL(string1, replace_with)
```

```sql
Mach> CREATE LOG TABLE nvl_table (c1 varchar(10));
Created successfully.

Mach> INSERT INTO nvl_table VALUES ('Johnathan');
1 row(s) inserted.

Mach> INSERT INTO nvl_table VALUES (NULL);
1 row(s) inserted.

Mach> SELECT NVL(c1, 'Thomas') FROM nvl_table;
NVL(c1, 'Thomas')
---------------------
Thomas
Johnathan
```
