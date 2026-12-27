---
type: dbms
title: MOD
weight: 270
toc: true
hiddenNav: true
funcgroup: 数学
description: 割り算の余りを使い、装置番号を順番にグループへ割り当てます。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT MOD(10,3);
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `1`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

整数では正確な余りを計算してから DOUBLE で返します。除数が 0 ならエラーです。結果は `1`、`2.5`、`-2.5` です。

```sql
SELECT MOD(CAST(9007199254740993 AS LONG), 2),
       CAST(5 AS ULONG) / CAST(2 AS ULONG),
       CAST(-5 AS LONG) / CAST(2 AS ULONG);
```

`/` は ULONG が混在しても符号と小数部を保持します。大きな整数は DOUBLE への変換時に下位桁が丸められる場合があります。

商を 0 方向へ切り捨てて余りを計算します。

```sql
SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
```

```sql
Mach> SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
MOD(10, 3)  MOD(11, 4)  MOD(-10, 3)  MOD(3.5, 0.5)
-------------------------------------------------------
1           3           -1           0
[1] row(s) selected.
```
