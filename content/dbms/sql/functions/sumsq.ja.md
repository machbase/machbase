---
type: dbms
title: SUMSQ
weight: 310
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 有効な測定値をそれぞれ二乗して合計します。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT SUMSQ(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `3400`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

LONG・ULONG の `SUM`、`SUMSQ`、乗算は途中の値が[有効範囲](/ja/dbms/sql/types/#integer-storage)を外れるか NULL 予約値に達すると失敗します。
集計は NULL を除外します。`SUM(CAST(V AS DECIMAL(38,0)))` のように**計算前に**拡張します。二乗和には `SUM(CAST(V AS DECIMAL(38,0)) * CAST(V AS DECIMAL(38,0)))` が使えます。

SUMSQ は数値の二乗和を返します。

```sql
SUMSQ(value)
```

```sql
Mach> CREATE LOG TABLE sumsq_table (c1 INTEGER, c2 INTEGER);
Created successfully.

Mach> INSERT INTO sumsq_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (1, 3);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (2, 4);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (2, 5);
1 row(s) inserted.

Mach> SELECT c1, SUMSQ(c2) FROM sumsq_table GROUP BY c1;
c1          SUMSQ(c2)
------------------------------------
2           41
1           14
[2] row(s) selected.
```
