---
type: dbms-v2
title: TRUNC
weight: 327
toc: true
hiddenNav: true
funcgroup: 数学
description: 指定した小数桁より後の値を切り捨てます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TRUNC(12.349, 2);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `12.34`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

TRUNC 関数は、小数点以下 n 桁で切り捨てた値を返します。

n を省略すると 0 とみなし、小数部をすべて取り除きます。n が負数の場合は小数点より前の対応する桁で切り捨てます。

```sql
TRUNC(number [, n])
```

```sql
Mach> CREATE LOG TABLE num_trunc_table (i1 DOUBLE);
Created successfully.

Mach> INSERT INTO num_trunc_table VALUES (158.799);
1 row(s) inserted.

Mach> SELECT TRUNC(i1, 1), TRUNC(i1, -1) FROM num_trunc_table;
TRUNC(i1, 1)                TRUNC(i1, -1)
-----------------------------------------------------------
158.7                       150
[1] row(s) selected.

Mach> SELECT TRUNC(i1, 2), TRUNC(i1, -2) FROM num_trunc_table;
TRUNC(i1, 2)                TRUNC(i1, -2)
-----------------------------------------------------------
158.79                      100
[1] row(s) selected.
```
