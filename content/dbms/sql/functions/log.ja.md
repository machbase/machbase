---
type: dbms
title: LOG
weight: 263
toc: true
hiddenNav: true
funcgroup: 数学
description: 底を指定して信号値の対数を計算します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT LOG(2, 8);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `3`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

`LOG(n)` は自然対数、`LOG(base, n)` は指定した底の対数を計算します。

```sql
SELECT LOG(2, 8), LOG(100), LOG(10, 1000);
```

```sql
Mach> SELECT LOG(2, 8), LOG(100), LOG(10, 1000);
LOG(2, 8)   LOG(100)             LOG(10, 1000)
------------------------------------------------
3           4.605170185988092     3
[1] row(s) selected.
```
