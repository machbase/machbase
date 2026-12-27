---
type: dbms
title: SUM
weight: 309
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 個々の測定量を合計します。積算計の指示値は先に区間ごとの差分を求めてください。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT SUM(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `100`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

LONG・ULONG の `SUM`、`SUMSQ`、乗算は途中の値が[有効範囲](/ja/dbms/sql/types/#integer-storage)を外れるか NULL 予約値に達すると失敗します。
集計は NULL を除外します。`SUM(CAST(V AS DECIMAL(38,0)))` のように**計算前に**拡張します。二乗和には `SUM(CAST(V AS DECIMAL(38,0)) * CAST(V AS DECIMAL(38,0)))` が使えます。

数値列の合計を返す集約関数です。

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。ウィンドウ合計は式で直接使えます。結果を通常の SUM で集計する場合は外側の
SELECT を使います。[SELECT の結果式でウィンドウ関数を使う](/ja/dbms/sql/syntax/window-function-over-syntax/#window-combine)

```sql
SUM(column_name)
```

```sql
Mach> CREATE LOG TABLE sum_table (c1 INTEGER, c2 INTEGER);
Created successfully.

Mach> INSERT INTO sum_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO sum_table VALUES(3, 4);
1 row(s) inserted.

Mach> SELECT c1, SUM(c1) from sum_table group by c1;
c1          SUM(c1)
------------------------------------
2           6
3           3
1           3
[3] row(s) selected.

Mach> SELECT c1, SUM(c2) from sum_table group by c1;
c1          SUM(c2)
------------------------------------
2           6
3           4
1           6
[3] row(s) selected.
```

各行を保ってセンサー別の累積和を求めるには `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` を使います。直近の行だけを加算する場合は
`ROWS` で範囲を指定します。[全体件数と累積和](/ja/dbms/sql/syntax/window-function-over-syntax/#window-aggregate)
