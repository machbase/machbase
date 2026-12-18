---
type: dbms-v2
title: SQRT
weight: 304
toc: true
hiddenNav: true
funcgroup: 数学
description: 分散から標準偏差を計算するときなどに、0 以上の値の平方根を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT SQRT(9);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `3`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

平方根を返します。

```sql
SELECT SQRT(9), SQRT(2.25), SQRT(16.0);
```

```sql
Mach> SELECT SQRT(9), SQRT(2.25), SQRT(16.0);
SQRT(9)   SQRT(2.25)         SQRT(16.0)
-----------------------------------------------
3         1.5000000000000000  4
[1] row(s) selected.
```
