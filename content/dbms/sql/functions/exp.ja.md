---
type: dbms
title: EXP
weight: 233
toc: true
hiddenNav: true
funcgroup: 数学
description: 自然対数の底 e のべき乗を求めます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT EXP(0);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `1`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

`e^n` を返します。

```sql
SELECT EXP(0), EXP(1), EXP(-1);
```

```sql
Mach> SELECT EXP(0), EXP(1), EXP(-1);
EXP(0)      EXP(1)         EXP(-1)
-----------------------------------
1           2.718281828459045 0.36787944117144233
[1] row(s) selected.
```
