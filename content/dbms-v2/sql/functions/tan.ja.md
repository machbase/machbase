---
type: dbms-v2
title: TAN
weight: 312
toc: true
hiddenNav: true
funcgroup: 数学
description: ラジアンで指定した角度の正接を求めます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT TAN(0);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `0`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

ラジアンの入力から正接を返します。

```sql
SELECT TAN(0), TAN(PI()/4), TAN(PI());
```

```sql
Mach> SELECT TAN(0), TAN(PI()/4), TAN(PI());
TAN(0)      TAN(PI()/4)  TAN(PI())
-----------------------------------
0           1            0
[1] row(s) selected.
```
