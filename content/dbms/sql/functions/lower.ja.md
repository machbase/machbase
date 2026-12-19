---
type: dbms
title: LOWER
weight: 264
toc: true
hiddenNav: true
funcgroup: 文字列
description: 大文字と小文字が混在する英字の装置名を小文字に統一します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT LOWER('LineA');
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `linea`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

英字文字列を小文字へ変換します。

```sql
LOWER(column_name)
```

```sql
Mach> CREATE LOG TABLE lower_table (name VARCHAR(20));
Created successfully.

Mach> INSERT INTO lower_table VALUES('');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES('James Backley');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES('Alfreds Futterkiste');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES('Antonio MORENO');
1 row(s) inserted.

Mach> INSERT INTO lower_table VALUES (NULL);
1 row(s) inserted.

Mach> SELECT LOWER(name) FROM lower_table;
LOWER(name)
------------------------
NULL
antonio moreno
alfreds futterkiste
james backley
NULL
[5] row(s) selected.
```
