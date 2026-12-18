---
type: dbms-v2
title: SIN
weight: 302
toc: true
hiddenNav: true
funcgroup: 数学
description: ラジアンで指定した角度の正弦を計算します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT SIN(PI()/2);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `1`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

ラジアンの入力から正弦を返します。

```sql
SELECT SIN(0), SIN(PI()/2), SIN(PI());
```

```sql
Mach> SELECT SIN(0), SIN(PI()/2), SIN(PI());
SIN(0)      SIN(PI()/2)   SIN(PI())
------------------------------------
0           1             0
[1] row(s) selected.
```
