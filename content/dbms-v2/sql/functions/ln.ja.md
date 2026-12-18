---
type: dbms-v2
title: LN
weight: 262
toc: true
hiddenNav: true
funcgroup: 数学
description: 正の数の自然対数を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT LN(1);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `0`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

自然対数 `ln(n)` を返します。

```sql
SELECT LN(1), LN(10), LN(1000);
```

```sql
Mach> SELECT LN(1), LN(10), LN(1000);
LN(1)      LN(10)         LN(1000)
-----------------------------------
0          2.302585092994046 6.907755278982137
[1] row(s) selected.
```
