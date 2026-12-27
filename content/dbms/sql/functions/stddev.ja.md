---
type: dbms
title: STDDEV
weight: 305
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 標本のばらつきを表す標準偏差を求めます。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT STDDEV(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `17.32050808`

関連項目 · [STDDEV_POP](/ja/dbms/sql/functions/stddev-pop/)

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

積算値が `9007199254740992` から 1 ずつ増えると、隣り合う値が同じ DOUBLE になることがあります。
小さな変化を調べる場合は LONG または ULONG の原値を渡します。先に DOUBLE に変換するとばらつきや傾きが変わることがあります。

入力列の標本標準偏差（STDDEV）と母標準偏差（STDDEV_POP）を返す集約関数です。それぞれ VARIANCE、VAR_POP の平方根です。

```sql
STDDEV(column)
STDDEV_POP(column)
```

```sql
Mach> CREATE LOG TABLE stddev_table(c1 INTEGER, C2 DOUBLE);

Mach> INSERT INTO stddev_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO stddev_table VALUES (2, 1);
1 row(s) inserted.

Mach> INSERT INTO stddev_table VALUES (3, 2);
1 row(s) inserted.

Mach> INSERT INTO stddev_table VALUES (4, 2);
1 row(s) inserted.

Mach> SELECT c2, STDDEV(c1) FROM stddev_table GROUP BY c2;
c2                          STDDEV(c1)
-----------------------------------------------------------
1                           0.707107
2                           0.707107
[2] row(s) selected.

Mach> SELECT c2, STDDEV_POP(c1) FROM stddev_table GROUP BY c2;
c2                          STDDEV_POP(c1)
-----------------------------------------------------------
1                           0.5
2                           0.5
[2] row(s) selected.
```
