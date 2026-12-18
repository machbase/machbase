---
type: dbms-v2
title: PI
weight: 284
toc: true
hiddenNav: true
funcgroup: 数学
description: 度とラジアンの変換に使う円周率を返します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT PI();
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `3.141592654`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

π定数を `DOUBLE` 型で返します。

```sql
SELECT PI();
```

```sql
Mach> SELECT PI();
PI()
------------------------------
3.141592653589793
[1] row(s) selected.
```
