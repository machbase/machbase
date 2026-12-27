---
type: dbms
title: ROUND
weight: 294
toc: true
hiddenNav: true
funcgroup: 数学
description: 表示したい小数点以下の桁数に合わせて数値を四捨五入します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT ROUND(12.346,2);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `12.35`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

DOUBLE は格納された二進値で計算します。`1.4999999999999994` は中間値より小さく、丸めると 1 です。結果は `1`、`-2`、`-1` です。小数桁が重要な金額には DECIMAL を使います。

```sql
SELECT ROUND(CAST('1.4999999999999994' AS DOUBLE), 0),
       ROUND(CAST('-1.5' AS DOUBLE), 0),
       TRUNC(CAST('-1.5' AS DOUBLE), 0);
```

入力値の指定桁（入力桁数+1）を丸めた結果を返します。桁数を省略すると小数点以下 0 桁に丸めます。負数を指定して整数部の桁で丸めることもできます。

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。丸める桁数と直前の値が 0 の場合の処理を確認します。
`ROUND(LAG(value, 1) OVER (ORDER BY time), 2)`
[SELECT の結果式でウィンドウ関数を使う](/ja/dbms/sql/syntax/window-function-over-syntax/#window-ratio)

```sql
ROUND(column_name, [decimals])
```

```sql
Mach> CREATE LOG TABLE round_table (c1 DOUBLE);
Created successfully.

Mach> INSERT INTO round_table VALUES (1.994);
1 row(s) inserted.

Mach> INSERT INTO round_table VALUES (1.995);
1 row(s) inserted.

Mach> SELECT c1, ROUND(c1, 2) FROM round_table;
c1                          ROUND(c1, 2)
-----------------------------------------------------------
1.995                       2
1.994                       1.99
```
