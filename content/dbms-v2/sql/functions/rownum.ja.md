---
type: dbms-v2
title: ROWNUM
weight: 295
toc: true
hiddenNav: true
funcgroup: 順位と連続区間
description: 検索結果の行に連番を付けます。毎回同じ行番号が必要な場合は、並べ替えの条件も確認してください。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT ROWNUM(), id
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `ULONG`, `INTEGER`

| 連番 | ID |
|---:|---:|
| 1 | 1 |
| 2 | 2 |
| 3 | 3 |
| 4 | 4 |
| 5 | 5 |

## 構文と使用条件 {#reference}

{{< v2-cut >}}

SELECT の結果行に番号を付けます。

SELECT で使用するサブクエリやインラインビュー内でも使用できます。インラインビューの選択リストで ROWNUM() を使用する場合は、外側から参照できるように別名を指定してください。

```sql
ROWNUM()
```

**使用できる句**

SELECT の選択リスト、GROUP BY、ORDER BY 句で使用できます。WHERE と HAVING 句では使用できません。結果の番号で WHERE/HAVING を制御するには、インラインビューで ROWNUM() を計算してから外側のクエリで参照します。

|使用できる句|使用できない句|
|--|--|
|Target List / GROUP BY / ORDER BY|WHERE / HAVING|

```sql
Mach> CREATE LOG TABLE rownum_table(c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
Created successfully.

Mach> INSERT INTO rownum_table VALUES(1, 1.0, '');
1 row(s) inserted.

Mach> INSERT INTO rownum_table VALUES(2, 2.0, 'Second Row');
1 row(s) inserted.

Mach> INSERT INTO rownum_table VALUES(3, 3.3, 'Third Row');
1 row(s) inserted.

Mach> INSERT INTO rownum_table VALUES(4, 4.3, 'Fourth Row');
1 row(s) inserted.

Mach> SELECT INNER_RANK, c3 AS NAME
    2 FROM   (SELECT ROWNUM() AS INNER_RANK, * FROM rownum_table)
    3 WHERE  INNER_RANK < 3;
INNER_RANK           NAME
------------------------------------
1                    Fourth Row
2                    Third Row
[2] row(s) selected.
```

**ソートによる結果番号の変化**

SELECT に ORDER BY 句がある場合、選択リストの ROWNUM() 結果が連番にならない場合があります。ROWNUM() が ORDER BY より先に処理されるためです。連番が必要な場合は、ORDER BY を含むクエリをインラインビューにして、外側の SELECT で ROWNUM() を呼び出してください。

```sql
Mach> CREATE LOG TABLE rownum_names(c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
Created successfully.

Mach> INSERT INTO rownum_names VALUES(1, 1.0, '');
1 row(s) inserted.

Mach> INSERT INTO rownum_names VALUES(2, 2.0, 'John');
1 row(s) inserted.

Mach> INSERT INTO rownum_names VALUES(3, 3.3, 'Sarah');
1 row(s) inserted.

Mach> INSERT INTO rownum_names VALUES(4, 4.3, 'Micheal');
1 row(s) inserted.

Mach> SELECT ROWNUM(), c2 AS SORT, c3 AS NAME
    2 FROM   ( SELECT * FROM rownum_names ORDER BY c3 );
ROWNUM()             SORT                        NAME
-----------------------------------------------------------------
1                    1                           NULL
2                    2                           John
3                    4.3                         Micheal
4                    3.3                         Sarah
[4] row(s) selected.
```
