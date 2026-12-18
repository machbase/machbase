---
type: dbms-v2
title: FLOOR
weight: 243
toc: true
hiddenNav: true
funcgroup: 数学
description: 入力値以下の最大の整数を求めます。負数を切り下げたときの結果に注意してください。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT FLOOR(-1.2);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `-2`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

負の無限大方向へ切り捨てます。

```sql
SELECT FLOOR(-1.2), FLOOR(3.9), FLOOR(-3.0);
```

```sql
Mach> SELECT FLOOR(-1.2), FLOOR(3.9), FLOOR(-3.0);
FLOOR(-1.2)  FLOOR(3.9)  FLOOR(-3.0)
-----------------------------------------
-2            3           -3
[1] row(s) selected.
```
