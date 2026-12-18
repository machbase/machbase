---
type: dbms-v2
title: ABS
weight: 200
toc: true
hiddenNav: true
funcgroup: 数学
description: 設定温度と実測温度の差の絶対値を求めます。上昇・下降の幅だけを比べたいときに使います。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT ABS(21.5 - 23.0);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `1.5`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

数値列の絶対値を実数で返します。

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。変化量の大きさは ABS で求めます。
`ABS(value - LAG(value, 1) OVER (ORDER BY time))`
[SELECT の結果式でウィンドウ関数を使う](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#window-scalar)

```sql
ABS(column_expr)
```

```sql
Mach> CREATE LOG TABLE abs_table (c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
Created successfully.

Mach> INSERT INTO abs_table VALUES(1, 1.0, '');
1 row(s) inserted.

Mach> INSERT INTO abs_table VALUES(2, 2.0, 'sqltest');
1 row(s) inserted.

Mach> INSERT INTO abs_table VALUES(3, 3.0, 'sqltest');
1 row(s) inserted.

Mach> SELECT ABS(c1), ABS(c2) FROM abs_table;
SELECT ABS(c1), ABS(c2) from abs_table;
ABS(c1)                     ABS(c2)
-----------------------------------------------------------
3                           3
2                           2
1                           1
[3] row(s) selected.
```
