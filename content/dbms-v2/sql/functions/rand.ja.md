---
type: dbms-v2
title: RAND
weight: 288
toc: true
hiddenNav: true
funcgroup: 数学
description: 同じシードを指定したときに乱数が再現されるかを比較します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT RAND(5) = RAND(5);
```

**この入力の結果型**  `BOOLEAN`

**期待される結果**  `TRUE`

## 構文と使用条件 {#reference}

{{< v2-cut >}}

乱数値を生成します。

```sql
SELECT RAND(5) = RAND(5) AS same_seed, RAND(7) = RAND(8) AS diff_seed, RAND() = RAND() AS diff_default;
```

```sql
Mach> SELECT RAND(5) = RAND(5) AS same_seed, RAND(7) = RAND(8) AS diff_seed, RAND() = RAND() AS diff_default FROM m$sys_users WHERE name = 'SYS';
same_seed   diff_seed   diff_default
------------------------------------
1           0           0
[1] row(s) selected.
```

`RAND(seed)` は同じシードで同じ値を返します。`RAND()` はセッションの内部状態に基づいて `[0,1)` の範囲の値を生成します。
