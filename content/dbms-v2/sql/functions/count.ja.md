---
type: dbms-v2
title: COUNT
weight: 223
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 全行数と値がある測定件数を並べて数えます。差が NULL の件数です。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT COUNT(*), COUNT(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `LONG`, `LONG`

**期待される結果**  `5`, `4`

5 件の測定値のうち NULL は ID 5 だけです。値が 0 の行も COUNT(v) に含まれます。

## 構文と使用条件 {#reference}

{{< v2-cut >}}

列のレコード数を求める集約関数です。

```sql
COUNT(column_name)
```

```sql
Mach> CREATE LOG TABLE count_table (id1 INTEGER, id2 INTEGER);
Created successfully.

Mach> INSERT INTO count_table VALUES(1, 1);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(1, 2);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(1, 3);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 1);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 2);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(2, 3);
1 row(s) inserted.

Mach> INSERT INTO count_table VALUES(null, 4);
1 row(s) inserted.

Mach> SELECT COUNT(*) FROM count_table;
COUNT(*)
-----------------------
7
[1] row(s) selected.

Mach> SELECT COUNT(id1) FROM count_table;
COUNT(id1)
-----------------------
6
[1] row(s) selected.
```

各行に総行数を表示するには `COUNT(*) OVER ()` を使います。センサー別の行数は `COUNT(*) OVER (PARTITION BY sensor)`、NULL
以外の測定値の件数は `COUNT(v) OVER (PARTITION BY sensor)` で求めます。
[全体件数と累積和](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#sensor-counts)
