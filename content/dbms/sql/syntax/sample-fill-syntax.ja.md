---
type: dbms
title: SAMPLE BY の区間境界と FILL
weight: 83
toc: true
description: 観測値を等間隔の時間区間にまとめ、観測のない区間の表示方法を選びます。実測値だけを表示するグラフでは SUBSAMPLE も比較してください。
aliases:
  - /dbms/reference/sql/syntax/sample-fill-syntax/
  - /dbms-9.0/reference/sql/syntax/sample-fill-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition で区間統計が必要なときに使用します。[元の観測点を選ぶ方法](/ja/dbms/sql/syntax/subsample-syntax/)とは異なり、時間区間ごとに新しい集計結果を作ります。BNF では `ε` が省略を示します。

{{< dbms-path "区間集計の句を記述する順序" "SAMPLE BY の間隔" "FROM と TO" "FILL" "ALIGN TO" "EXPECT KEYS" >}}

間隔の後は必要な句だけを順番に選択します。`FROM` と `TO` は一緒に使います。

## BNF {#bnf}

{{< sql_syntax name="sample" >}}

```bnf
<sample_opt> ::= ε | "SAMPLE" "BY" <interval> <bounds_opt> <fill_opt>
                    <align_opt> <expected_opt>
<bounds_opt> ::= ε | "FROM" <datetime_expression> "TO" <datetime_expression>
<fill_opt> ::= ε | "FILL" "(" <fill_list> ")"
<fill_list> ::= <fill_policy> | <fill_list> "," <fill_policy>
<fill_policy> ::= "NONE" | "NULL" | <typed_constant>
                | "PREV" "MAX" "AGE" <positive_fixed_duration>
                | "PREV" "(" <aggregate_alias> ")" "MAX" "AGE" <positive_fixed_duration>
                | "LINEAR" "MAX" "GAP" <positive_fixed_duration>
<align_opt> ::= ε
              | "ALIGN" "TO" "CALENDAR" <timezone_opt> <offset_opt>
              | "ALIGN" "TO" "FIRST" "OBSERVATION"
<timezone_opt> ::= ε | "TIME" "ZONE" <zone_name_expression>
<offset_opt> ::= ε | "WITH" "OFFSET" <offset_expression>
<expected_opt> ::= ε | "EXPECT" "KEYS" "(" <key_list> ")"
<key_list> ::= <key_value> | <key_list> "," <key_value>
<interval> ::= <positive_count_with_unit> | <unit>
<unit> ::= "ns" | "us" | "ms" | "s" | "m" | "h" | "d" | "w" | "mo" | "y"
```

`SAMPLE BY` は `WHERE` と `LATEST ON` の後、`GROUP BY` の前に書きます。期間内の観測だけを集計するには WHERE で元の範囲を制限します。期間外の実測値も補完に使う場合は、FROM と TO で出力範囲だけを絞ります。

## 間隔、範囲、整列 {#interval-range-and-alignment}

- 間隔は `1s`、`15m`、`1mo` のように数値と単位を続けて書き、単一の単位を使います。集約しないキーで系列を分け、指定時刻にはバケットの開始時刻を出力します。
- WHERE は入力範囲、FROM/TO は出力範囲 `[FROM,TO)` を指定します。入力から除外しなかった範囲外の実測値は、FILL の根拠にできます。FROM=TO では 0 行、逆順ではエラーになります。
- 既定の CALENDAR はセッションの UTC オフセットを基準にします。TIME ZONE には製品が対応する IANA 名を指定します。結果表示と入力文字列の解釈はセッション設定に従います。WITH OFFSET '00:30'は区間の境界を移動します。夏時間の切り替えにより、現地の暦上の 1 日が 23 時間や 25 時間になることがあります。
- FIRST OBSERVATION は系列ごとの最初の実測時刻を原点とし、FROM/TO とは併用できません。
  CALENDAR で FROM を明示すると、その値が出力の原点になります。
- EXPECT KEYS は観測されたキーに期待キーを追加します。系列キーは 1 つで、FROM と TO の明示が必要です。期待キーに NULL は指定できません。FILL(NONE) では期待キーであっても空の行を生成しません。

バケット時刻をナノ秒で表示するには `SELECT TO_TIMESTAMP(TM), COUNT(*), AVG(X)` のように時刻列を直接変換します。
境界から 1 秒間隔で 10、20、30、40 が入ると、変換後も `SAMPLE BY 2s` は各 2 件、平均 15 と 35 の 2 区間を返します。

## 補完と型 {#filling-and-types}

| ポリシー | 空のバケットに出力する値 |
|---|---|
| 省略または NONE | 行を省略 |
| NULL または定数 | NULL、または出力型で検査した定数 |
| PREV | 元の観測バケットから MAX AGE 以内にある前の値 |
| PREV(alias) | 同じ SELECT 内の別の集約別名の前の値 |
| LINEAR | 両側の実測バケットの間隔が MAX GAP 以内なら線形補間 |

期間は正の固定長とし、ns、us、ms、s、m、h、d、w または 1h30m のような複合期間で指定します。固定長の期間には月と年は使えません。上限と等しい場合も対象です。PREV では補完値で元の値の経過時間を更新せず、LINEAR は外挿せず実測の NULL を上書きしません。ポリシーが 1 つなら集約全体に適用します。複数なら公開する集約の順に 1 つずつ対応させ、時刻、系列キー、出典列は数に含めません。NONE は他のポリシーと混在させないでください。別の集約からの PREV では元と先の型が一致する必要があり、文字列型は使えません。LINEAR は数値を DOUBLE 系に昇格し、DECIMAL は整数部の桁数を保って拡張します。LINEAR で使える系列キーは非表示の GROUP キーを含めて最大 1 つです。

期間の省略は ERR-02369、不正な期間は ERR-02370、ポリシー数の不一致は ERR-02373 です。
FROM/TO と FIRST OBSERVATION の併用は ERR-02384 になります。

## 実行例 {#runnable-examples}

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

実習で A の実測値は 0 秒が 20、2 秒が 24、5 秒が 30 です。前後の実測間隔はそれぞれ 2 秒と 3 秒で、どちらも `MAX GAP 4s` 以内です。6 秒は出力範囲の終端なので除外されます。

| 区間の開始（秒） | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---:|---:|---:|---:|---:|---:|
| 集計値 | 20 | 22 | 24 | 26 | 28 | 30 |
| 根拠 | 実測 | 補間 | 実測 | 補間 | 補間 | 実測 |

[範囲、補完、タイムゾーン](/ja/dbms/query/sample/)と[期待キーと列をまたぐ PREV](/ja/dbms/query/sampling-advanced/)を参照してください。
