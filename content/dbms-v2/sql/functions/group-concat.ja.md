---
type: dbms-v2
title: GROUP_CONCAT
weight: 247
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 同じグループに属する複数の名前を 1 つの文字列に連結します。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT GROUP_CONCAT(label)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `VARCHAR`

**期待される結果**  `A,B,C,D,E`

結果の順序に意味がある場合は、関数が対応する並べ替え句と入力順を確認してください。

## 構文と使用条件 {#reference}

{{< v2-cut >}}

グループ内の列値を文字列として連結して返す集約関数です。

{{< callout type="warning" >}}
Cluster Edition では使用できません。
{{< /callout >}}

```sql
GROUP_CONCAT(
     [DISTINCT] column
     [ORDER BY { unsigned_integer | column }
     [ASC | DESC] [, column ...]]
     [SEPARATOR str_val]
)
```

* DISTINCT を指定すると、重複する値は 1 回だけ連結されます。
* ORDER BY は指定した列の値に従って連結順を決めます。
* SEPARATOR は列値を連結するときの区切り文字列を指定します。デフォルトはカンマ（,）です。

構文に関する注意事項は次のとおりです。

* 指定できる列は 1 つだけです。複数列をつなぐ場合は、TO_CHAR() と連結演算子(||) で 1 つの式にまとめます。
* ORDER BY には連結対象以外の列も指定でき、複数列の指定も可能です。
* SEPARATOR には文字列定数のみ指定でき、文字列型の列は指定できません。

```sql
Mach> CREATE LOG TABLE concat_table(id1 INTEGER, id2 DOUBLE, name VARCHAR(10));
Created successfully.

Mach> INSERT INTO concat_table VALUES (1, 2, 'John');
1 row(s) inserted.

Mach> INSERT INTO concat_table VALUES (2, 1, 'Ram');
1 row(s) inserted.

Mach> INSERT INTO concat_table VALUES (3, 2, 'Zara');
1 row(s) inserted.

Mach> INSERT INTO concat_table VALUES (4, 2, 'Jill');
1 row(s) inserted.

Mach> INSERT INTO concat_table VALUES (5, 1, 'Jack');
1 row(s) inserted.

Mach> INSERT INTO concat_table VALUES (6, 1, 'Jack');
1 row(s) inserted.


Mach> SELECT GROUP_CONCAT(name) AS G_NAMES FROM concat_table GROUP BY id2;
G_NAMES
------------------------------------------------------------------------------------
Jack,Jack,Ram
Jill,Zara,John
[2] row(s) selected.

Mach> SELECT GROUP_CONCAT(DISTINCT name) AS G_NAMES FROM concat_table GROUP BY Id2;
G_NAMES
------------------------------------------------------------------------------------
Jack,Ram
Jill,Zara,John
[2] row(s) selected.

Mach> SELECT GROUP_CONCAT(name SEPARATOR '.') G_NAMES FROM concat_table GROUP BY Id2;
G_NAMES
------------------------------------------------------------------------------------
Jack.Jack.Ram
Jill.Zara.John
[2] row(s) selected.

Mach> SELECT GROUP_CONCAT(name ORDER BY id1) G_NAMES, GROUP_CONCAT(id1 ORDER BY id1) G_SORTID FROM concat_table GROUP BY id2;
G_NAMES
------------------------------------------------------------------------------------
G_SORTID
------------------------------------------------------------------------------------
Ram,Jack,Jack
2,5,6
John,Zara,Jill
1,3,4
[2] row(s) selected.
```
