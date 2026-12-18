---
type: dbms-v2
title: MOD
weight: 270
toc: true
hiddenNav: true
funcgroup: 数学
description: 割り算の余りを使い、装置番号を順番にグループへ割り当てます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT MOD(10,3);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `1`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

商を 0 方向へ切り捨てて余りを計算します。

```sql
SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
```

```sql
Mach> SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
MOD(10, 3)  MOD(11, 4)  MOD(-10, 3)  MOD(3.5, 0.5)
-------------------------------------------------------
1           3           -1           0
[1] row(s) selected.
```
