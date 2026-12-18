---
type: dbms-v2
title: POW
weight: 285
toc: true
hiddenNav: true
funcgroup: 数学
description: POWER と同じ方法でべき乗を計算します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT POW(2, -1);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `0.5`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`POWER()` の別名です。

```sql
SELECT POW(2, 3), POW(2, -1), POW(10, 0);
```

```sql
Mach> SELECT POW(2, 3), POW(2, -1), POW(10, 0);
POW(2, 3)   POW(2, -1)   POW(10, 0)
-----------------------------------------
8           0.5           1
[1] row(s) selected.
```
