---
type: dbms
title: NVL
weight: 277
toc: true
hiddenNav: true
funcgroup: 条件とNULL
description: 値が NULL の行だけに表示用の代替値を指定します。
---

**Machbase 9.0 Standard での実行例**

```sql
SELECT NVL(CAST(NULL AS INTEGER), 0);
```

**この入力の結果型**  `INTEGER`

**期待される結果**  `0`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

両方の引数が NULL なら型にかかわらず NULL です。`DECODE` や `CASE` でも選択された結果が NULL なら NULL です。
旧ビルドで 2 つの INTEGER が NULL のとき 0 と表示された場合は代替値を明示します。次の結果は NULL と 0 です。

```sql
SELECT NVL(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER)) AS RAW_VALUE,
       NVL(NVL(CAST(NULL AS INTEGER), CAST(NULL AS INTEGER)), 0) AS DISPLAY_VALUE;
```

列値が NULL なら指定値で置き換え、NULL でなければ元の値を返します。

```sql
NVL(string1, replace_with)
```

```sql
Mach> CREATE LOG TABLE nvl_table (c1 varchar(10));
Created successfully.

Mach> INSERT INTO nvl_table VALUES ('Johnathan');
1 row(s) inserted.

Mach> INSERT INTO nvl_table VALUES (NULL);
1 row(s) inserted.

Mach> SELECT NVL(c1, 'Thomas') FROM nvl_table;
NVL(c1, 'Thomas')
---------------------
Thomas
Johnathan
```
