---
type: dbms
title: COS
weight: 222
toc: true
hiddenNav: true
funcgroup: 数学
description: ラジアンで指定した角度の余弦を求めます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT COS(0);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `1`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

ラジアンの入力から余弦を返します。

```sql
SELECT COS(0), COS(PI()), COS(PI()/2);
```

```sql
Mach> SELECT COS(0), COS(PI()), COS(PI()/2);
COS(0)      COS(PI())   COS(PI()/2)
-------------------------------------
1           -1          0
[1] row(s) selected.
```
