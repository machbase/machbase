---
type: dbms
title: PIVOT でカテゴリ別の集計を列に変換する
weight: 70
toc: true
description: 比較軸と残すグループを決めます。空のセルで COUNT が 0、SUM が NULL になる場合と、結合相手の行自体がない場合を区別します。
aliases:
  - /dbms/reference/sql/syntax/pivot-syntax/
  - /dbms-9.0/reference/sql/syntax/pivot-syntax/
---

{{< dbms_since "v8.5.0" >}}

同じ時刻の各軸のトルクを並べて比較するには、内側の `SELECT` で時刻、軸名、測定値を取得し、軸名ごとに結果列を作成します。

| 決めること | トルク比較の例 |
|---|---|
| 1 行にまとめる基準 | 測定時刻 `regtime` |
| 結果列にする基準 | 軸名を指定する `FOR tagid` |
| 比較する軸と列順 | `IN ('FRONT_AXIS_TORQUE', 'REAR_AXIS_TORQUE', …)` |
| 同じ時刻・軸に複数の値があるとき | 合計 `SUM(dvalue)` または平均 `AVG(dvalue)` |

> PIVOT は Machbase 5.6 から対応しています。

## 構文 {#syntax}

{{< sql_syntax name="pivot" >}}

{{< dbms_since "v9.0.0" >}} 単一の集約と固定の IN リストは 8.5 系でも使えます。複数の集約、別名、明示的な GROUP BY、IN (SELECT ...) は 9.0 系から対応しています。

```text
SELECT *
  FROM (inline_view)
 PIVOT (aggregate_expr [AS agg_alias] [, ...]
        FOR category_col IN ('val1' AS col1, 'val2' AS col2, ...)
        [GROUP BY group_expr, ...])
[WHERE ...]
```

- GROUP BY を明示しない場合、入力の集約引数と FOR キー以外の列でグループ化します。
- `FOR category_col IN (...)` に、基準列と列に展開する値を指定します。
- 複数の集計を指定すると、IN キーの順、次に集計式の順に列が作成され、`INの別名_集計の別名` という列名が付きます。
- GROUP BY を明示すると、その式だけがグループキーになります。
- IN には 1 列を返す SELECT も指定できます。結果スキーマは準備時に固定されます。新しいキーを結果列に加えるには、ステートメントを準備し直します。
- 存在するグループの空の COUNT セルは 0 です。重複 IN キーは ERR-02385 です。

複数集約、集約結果を使う式、動的な列、グループ構成の実行例は[PIVOT で時系列を比較する](/ja/dbms/query/pivot/)を参照してください。

### PIVOT の全 BNF {#pivot-bnf}

{{< dbms_since "v9.0.0" >}}

以下のεは省略を示します。expression_list はカンマで区切った 1 つ以上の SQL 式です。

```bnf
<pivot_clause> ::= "PIVOT" "(" <cell_list> "FOR" <column>
                   "IN" "(" <palette> ")" <group_opt> ")"
<cell_list> ::= <cell> | <cell_list> "," <cell>
<cell> ::= <aggregate_expression> <alias_opt>
<alias_opt> ::= ε | "AS" <alias> | <alias>
<palette> ::= <pivot_values> | <single_column_select>
<pivot_values> ::= <pivot_value> | <pivot_values> "," <pivot_value>
<pivot_value> ::= <constant_expression> <alias_opt>
<group_opt> ::= ε | "GROUP" "BY" <expression_list>
```

セルには集約式または集約結果を使うスカラー式を指定します。セル内に OVER や SUBSAMPLE は使用できません。IN キーごとに集約式の順で結果列を作ります。GROUP BY を明示すると指定したキーだけを使用し、省略すると FOR キーと集約引数を除いた入力列が暗黙のグループキーになります。動的な IN SELECT は 1 列を返し、準備時にスキーマを確定するためバインドを受け付けません。同じプリペアドステートメントの再実行では列構成を維持します。新しい列を反映するには文を準備し直し、保存した VIEW は再定義します。空の IN、重複キー、重複した列名はエラーです。SQL NULL と文字列'NULL'は別のキーです。動的 IN が JSON、ARRAY、VECTOR を返すと拒否されるので、先に対応するスカラー値を抽出してください。既存グループの空セルは COUNT では 0 になります。OUTER JOIN で PIVOT 行全体が一致しない場合は NULL です。

## 例 {#examples}

### 空のセルと数値の 0 を区別する {#distinguish-empty-cells-from-zero}

[複数集約の実習](/ja/dbms/query/pivot/#example-3)の `TS13_PIVOT` を使います。入力に `K` と `V` だけを残すと、グループを分ける他の列がないため 1 行に集計されます。

```sql
SELECT * FROM (SELECT K, V FROM TS13_PIVOT)
PIVOT (
    SUM(V) AS TOTAL, COUNT(V) AS N
    FOR K IN (1 AS K1, 2 AS K2, 3 AS K3)
);
```

| K1_TOTAL | K1_N | K2_TOTAL | K2_N | K3_TOTAL | K3_N |
|---:|---:|---:|---:|---:|---:|
| 74 | 3 | 12 | 2 | NULL | 0 |

`K3` には加算する値がないため合計は NULL、セルで数えた件数は 0 です。0 を 1 回測定していれば合計は 0、件数は 1 になります。外部結合で PIVOT の結果行が見つからなければ、件数の列も NULL になることがあります。

### センサー別の集計を列に展開する {#pivoting-sensor-aggregates-into-columns}

内側の `WHERE` で入力期間を決め、外側の `WHERE` で前軸と後軸の**集計結果**を判定します。`BETWEEN` は両端を含むため、以下の例には翌日の午前 0 時の値も入ります。

```sql
-- インラインビューを使ったPIVOT
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
     WHERE regtime BETWEEN TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                       AND TO_DATE('2024-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
) PIVOT (
    SUM(dvalue) FOR tagid IN ('FRONT_AXIS_TORQUE', 'REAR_AXIS_TORQUE', 'HOIST_AXIS_TORQUE', 'SLIDE_AXIS_TORQUE')
)
WHERE FRONT_AXIS_TORQUE >= 40 AND REAR_AXIS_TORQUE >= 20;
```

### CASE 式との比較 {#concise-alternative-to-case}

どちらの例もセンサーごとの合計を求めます。ある時刻に SENSOR_B しかない場合、最初の例では SENSOR_A の位置に `ELSE 0` で 0 を加え、2 番目の例では SENSOR_A の合計が NULL になります。欠損と実測の 0 を区別するときはこの違いに注意してください。

```sql
-- PIVOTを使わずにCASEで集計
SELECT regtime,
       SUM(CASE WHEN tagid = 'SENSOR_A' THEN dvalue ELSE 0 END) AS sensor_a,
       SUM(CASE WHEN tagid = 'SENSOR_B' THEN dvalue ELSE 0 END) AS sensor_b
  FROM result_d
 GROUP BY regtime;

-- PIVOTで簡潔に記述
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
) PIVOT (SUM(dvalue) FOR tagid IN ('SENSOR_A', 'SENSOR_B'));
```

### TAG テーブルと PIVOT を組み合わせる {#use-pivot-with-a-tag-table}

```sql
SELECT * FROM (
    SELECT name, time, value
      FROM sensor_tag
     WHERE time BETWEEN TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                    AND TO_DATE('2024-01-01 01:00:00', 'YYYY-MM-DD HH24:MI:SS')
) PIVOT (
    AVG(value) FOR name IN ('sensor-01', 'sensor-02', 'sensor-03')
);
```

## 制約 {#constraints}

- PIVOT はインラインビュー（サブクエリ）と併用します。
- GROUP BY を省略した場合に限り、集約引数と FOR キー以外の入力列をグループキーに使います。
- IN には固定の値リスト、または 1 列を返す SELECT を指定します。動的なリストの結果列は文の準備時に確定します。

## 関連ドキュメント {#related-documentation}

- [SELECT ヒント](/ja/dbms/sql/syntax/select-hint-syntax/)の構文と使用例
