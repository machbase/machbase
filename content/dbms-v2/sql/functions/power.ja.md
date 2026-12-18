---
type: dbms-v2
title: POWER
weight: 286
toc: true
hiddenNav: true
funcgroup: 数学
description: 底と指数を指定してべき乗を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT POWER(2, 3);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `8`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

`base` の `exponent` 乗を返します。

```sql
SELECT POWER(2, 3), POWER(9, 0.5), POWER(4, -1);
```

```sql
Mach> SELECT POWER(2, 3), POWER(9, 0.5), POWER(4, -1);
POWER(2, 3)   POWER(9, 0.5)   POWER(4, -1)
------------------------------------------------
8             3.0000000000000000 0.2500000000000000
[1] row(s) selected.
```
