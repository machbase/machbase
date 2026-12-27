---
type: dbms
title: VARIANCE
weight: 331
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 標本分散を計算します。母集団全体の分散には VAR_POP を使います。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT VARIANCE(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `300`

関連項目 · [VAR_POP](/ja/dbms/sql/functions/var-pop/)

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

積算値が `9007199254740992` から 1 ずつ増えると、隣り合う値が同じ DOUBLE になることがあります。
小さな変化を調べる場合は LONG または ULONG の原値を渡します。先に DOUBLE に変換するとばらつきや傾きが変わることがあります。

指定した数値列の分散を返す集約関数です。VARIANCE は標本分散、VAR_POP は母分散を返します。

```sql
VARIANCE(column_name)
VAR_POP(column_name)
```

```sql
Mach> CREATE LOG TABLE var_table(c1 INTEGER, c2 DOUBLE);
Created successfully.

Mach> INSERT INTO var_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (2, 1);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO var_table VALUES (2, 2);
1 row(s) inserted.

Mach> SELECT VARIANCE(c1) FROM var_table;
VARIANCE(c1)
------------------------------
0.333333
[1] row(s) selected.

Mach> SELECT VAR_POP(c1) FROM var_table;
VAR_POP(c1)
------------------------------
0.25
[1] row(s) selected.
```
