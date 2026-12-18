---
type: dbms-v2
title: FIRST
weight: 240
toc: true
hiddenNav: true
funcgroup: 集約関数
description: 並べ替えの基準で先頭になる行から、指定した別の列の値を選びます。
original: /ja/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard での実行例**

[初回のみ測定値 5 件を準備](/assets/dbms-v2/functions/setup.sql)・[入力値と結果を確認](/ja/dbms-v2/sql/functions/sample-data/)

次のクエリは `V2_FN` から ID 順に 10、20、20、50、NULL を読み取ります。

```sql
SELECT FIRST(id, v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**この入力の結果型**  `DOUBLE`

**期待される結果**  `10`

関連項目 · [LAST](/ja/dbms-v2/sql/functions/last/)

## 構文と使用条件 {#reference}

{{< v2-cut >}}

各グループを基準値でソートしたとき、最初または最後のレコードの特定の値を返す集約関数です。

* FIRST はソート順で最初のレコードの値を返します。
* LAST はソート順で最後のレコードの値を返します。

```sql
FIRST(sort_expr, return_expr)
LAST(sort_expr, return_expr)
```

### 複合ソートキー {#composite-sort-keys}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 複合キーの FIRST/LAST とソート付き EXTENSION ROLLUP は、8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応します。以下のエディション別制約を確認してください。

```text
FIRST((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
LAST ((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
```

第 1 引数に 2 つ以上のキーを括弧で囲んで指定します。左から順に比較し、同じ値なら次のキーを比較します。方向を省略すると ASC になります。FIRST は指定順の先頭行、LAST は末尾行で戻り値の式を評価します。キーは 3 つを超えて指定することもできます。

- 先頭キーが NULL の行は候補から除外します。補助キーの NULL は、その型の ORDER BY の規則に従って比較します。
- 選択行の返却値が NULL なら、そのまま NULL を返します。
- 全キーが同じ場合、特定行の選択は保証されません。確定的な選択には一意の業務キーが必要です。
- 整数型、FLOAT/DOUBLE、DECIMAL、DATETIME、VARCHAR、IPV4/IPV6 のキーをサポートします。
  BINARY キーと複合キー形式の DISTINCT はサポートしません。
- 通常の SELECT のキーは BASETIME に限定されず、`seq + 1` のような比較可能な式も使用できます。ソート付き EXTENSION の定義と ROLLUP 照会では元の列だけを使用します。
- 外側の ORDER BY は出力行を並べ替えるもので、関数内部の選択基準を変更しません。
- キーの読み取り・比較・コピー・状態保持に追加コストがあり、性能が変わらない保証はありません。

time と seq が同じ行を event_id で区別します。time を ASC のまま event_id のみ DESC にすることもできます。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

```sql
SELECT code,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM V2F_RAW_TAB
 GROUP BY code;
```

SELECT と ORDER BY でキー方向が異なる場合、それぞれ別の候補を選びます。表示した集約値で並べ替える場合は出力別名を使用します。

```sql
SELECT code, FIRST((time, seq, event_id), price) AS first_price
  FROM V2F_RAW_TAB
 GROUP BY code
 ORDER BY FIRST((time, seq, event_id DESC), price);
```

8.7.3 Standard では `FIRST((time, ROWID), price)` のように、2 番目以降の明示的な補助キーに公開 ROWID を使えます。これは保存された元の行を識別する値で、業務上の順序や入力順を示すものではありません。Cluster では公開 ROWID をキーに使えません。[ROWID の例と制約](/ja/dbms-v2/tables/rollup/extension-rollup/#standard-rowid-key)を確認してください。

[完全なデータとソート付き ROLLUP の例](/ja/dbms-v2/tables/rollup/extension-rollup/#composite-first-last).


### 単一キーの例 {#single-key-example}

```sql
Mach> create table firstlast_table (id integer, name varchar(20), group_no integer);
Created successfully.
Mach> insert into firstlast_table values (1, 'John', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (2, 'Grey', 1);
1 row(s) inserted.
Mach> insert into firstlast_table values (5, 'Ryan', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (4, 'Andrew', 0);
1 row(s) inserted.
Mach> insert into firstlast_table values (7, 'Kyle', 1);
1 row(s) inserted.
Mach> insert into firstlast_table values (6, 'Ross', 1);
1 row(s) inserted.

Mach> select group_no, first(id, name) from firstlast_table group by group_no;
group_no    first(id, name)
-------------------------------------
1           Grey
0           John
[2] row(s) selected.


Mach> select group_no, last(id, name) from firstlast_table group by group_no;
group_no    last(id, name)
-------------------------------------
1           Kyle
0           Ryan
```
