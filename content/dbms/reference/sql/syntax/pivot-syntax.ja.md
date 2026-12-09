---
type: docs
title: 'PIVOT'
weight: 70
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/pivot-syntax/
---

{{< dbms_since "v8.5.0" >}}

PIVOTは行方向の値を列方向へ展開する構文です。GROUP BYの集計結果を列に並べ、
比較しやすいレポートを作れます。

> PIVOTはMachbase 5.6から対応しています。

## 構文

{{< dbms_since "v8.9.0" >}} 単一の集約と固定のINリストは8.5系でも利用できます。複数の集約、別名、明示的なGROUP BY、IN (SELECT ...)は8.9系から利用できます。

```sql
SELECT *
  FROM (inline_view)
 PIVOT (aggregate_expr [AS agg_alias] [, ...]
        FOR category_col IN ('val1' AS col1, 'val2' AS col2, ...)
        [GROUP BY group_expr, ...])
[WHERE ...]
```

- GROUP BYを明示しない場合、入力の集約引数とFORキー以外の列でグループ化します。
- `FOR category_col IN (...)`に、基準列と列に展開する値を指定します。
- 複数集約ではINキー順、集約式順に列を作り、列名は`IN別名_集約別名`です。
- GROUP BYを明示すると、その式だけをグループキーに使います。
- INには1列を返すSELECTも指定できます。prepare時に結果スキーマが固定されます。
  新しいキーを列に追加するには再prepareします。
- 存在するグループの空のCOUNTセルは0です。重複INキーはERR-02385です。

複数集約、集約結果の式、動的列、グループ構成の全実行例は、
[13.8 PIVOTで時系列を比較する](../../../../time-series-sql/pivot/)を参照してください。

### PIVOTの全BNF {#pivot-bnf}

{{< dbms_since "v8.9.0" >}}

εは省略、expression_listはカンマで区切った1つ以上のSQL式です。

```bnf
<pivot_clause> ::= "PIVOT" "(" <cell_list> "FOR" <column>
                   "IN" "(" <palette> ")" <group_opt> ")"
<cell_list> ::= <cell> | <cell_list> "," <cell>
<cell> ::= <aggregate_expression> <alias_opt>
<alias_opt> ::= ε | "AS" <alias>
<palette> ::= <pivot_values> | <single_column_select>
<pivot_values> ::= <pivot_value> | <pivot_values> "," <pivot_value>
<pivot_value> ::= <constant_expression> <alias_opt>
<group_opt> ::= ε | "GROUP" "BY" <expression_list>
```

セルには集約式または集約結果を使うスカラー式を指定します。セル内にOVERやSUBSAMPLEは
入れられません。INキー順の中で集約式順に列を作ります。GROUP BYを明示するとそのキー
だけを使い、省略するとFORキーと集約引数以外の入力列が暗黙のグループキーになります。
動的IN SELECTは1列を返し、prepareでスキーマを確定するためbindを使えません。
同じ準備文の再実行では列構成を維持します。新しい列には再prepare、保存VIEWには
再定義が必要です。空のIN、重複キー、重複列名はエラーです。SQL NULLと文字列`'NULL'`は
異なるキーです。動的INでJSON、ARRAY、VECTORそのものを返すことはできず、
対応するスカラーを先に抽出します。存在するグループの空のCOUNTセルは0ですが、
OUTER JOINでPIVOT行全体が未一致になった場合はNULLです。

## 例

<a id="センサー別集計を列へ変換"></a>

### センサー別の集計を列に展開する

```sql
-- 인라인 뷰를 사용한 PIVOT
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
     WHERE regtime BETWEEN TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
                       AND TO_DATE('2024-01-02 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
) PIVOT (
    SUM(dvalue) FOR tagid IN ('FRONT_AXIS_TORQUE', 'REAR_AXIS_TORQUE', 'HOIST_AXIS_TORQUE', 'SLIDE_AXIS_TORQUE')
)
WHERE FRONT_AXIS_TORQUE >= 40 AND REAR_AXIS_TORQUE >= 20;
```

<a id="case文より簡潔な表現"></a>

### CASE式との比較

```sql
-- PIVOT 없이 CASE 사용
SELECT regtime,
       SUM(CASE WHEN tagid = 'SENSOR_A' THEN dvalue ELSE 0 END) AS sensor_a,
       SUM(CASE WHEN tagid = 'SENSOR_B' THEN dvalue ELSE 0 END) AS sensor_b
  FROM result_d
 GROUP BY regtime;

-- PIVOT으로 간결하게 표현
SELECT * FROM (
    SELECT regtime, tagid, dvalue FROM result_d
) PIVOT (SUM(dvalue) FOR tagid IN ('SENSOR_A', 'SENSOR_B'));
```

<a id="tagテーブルとpivotの組み合わせ"></a>

### TAGテーブルとPIVOTを組み合わせる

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

## 制約

- PIVOTはインラインビュー（サブクエリ）と併用します。
- GROUP BYを省略した場合に限り、集約引数とFORキー以外の入力列をグループキーに使います。
- INは静的な値リストまたは1列のSELECTを受け付けます。動的リストの結果列はprepare時に確定します。

## 関連ドキュメント

- [SELECTヒント構文](../select-hint-syntax/) — ヒントの構文と使用例
