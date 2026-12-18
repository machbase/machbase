---
type: dbms-v2
title: CEIL
weight: 221
toc: true
hiddenNav: true
funcgroup: 数学
description: 入力値以上の最小の整数を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT CEIL(-1.2);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `-1`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

正の無限大方向へ切り上げます。

```sql
SELECT CEIL(-1.2), CEIL(3.2), CEIL(-3.0);
```

```sql
Mach> SELECT CEIL(-1.2), CEIL(3.2), CEIL(-3.0);
CEIL(-1.2)  CEIL(3.2)  CEIL(-3.0)
-------------------------------------
-1           4          -3
[1] row(s) selected.
```
