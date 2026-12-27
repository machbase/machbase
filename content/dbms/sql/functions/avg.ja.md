---
type: dbms
title: AVG
weight: 216
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 温度の算術平均を求めます。分母は NULL を除いた測定件数です。
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms/functions/setup.sql)・[入力値と結果を確認](/ja/dbms/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT AVG(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `25`

## 構文と使用条件 {#reference}

{{< dbms-cut >}}

LONG・ULONG は整数の合計を NULL 以外の件数で割り、平均を DOUBLE に丸めます。有効な値がなければ NULL です。
`9007199254740992` と `9007199254740993` の平均の小数部まで保持するには `AVG(CAST(N AS DECIMAL(38,0)))` を使います。集計後の変換では失った桁は戻りません。

数値列の平均値を返す集約関数です。

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。測定値から移動平均を直接引けます。
[移動平均との差](/ja/dbms/query/rows/#window-deviation)

```sql
AVG(column_name)
```

```sql
Mach> CREATE LOG TABLE avg_table (id1 INTEGER, id2 INTEGER);
Created successfully.

Mach> INSERT INTO avg_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO avg_table VALUES(null, 4);
1 row(s) inserted.

Mach> SELECT id1, AVG(id2) FROM avg_table GROUP BY id1;
id1         AVG(id2)
-------------------------------------------
2                2
NULL             4
1                2
```
