---
type: dbms
title: SUBSAMPLE による観測点の選択
weight: 84
toc: true
description: 元の時刻と値を保ちながらグラフに表示する点を選びます。目標行数、選択間隔、許容偏差はそれぞれ別の引数です。
aliases:
  - /dbms/reference/sql/syntax/subsample-syntax/
  - /dbms-9.0/reference/sql/syntax/subsample-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition で選択した行だけを表示するには `SUBSAMPLE` 句を使います。どの行が選ばれるかを先に確認するには、[ウィンドウ関数の形式](#the-window-function-form)で元の行と選択フラグを一緒に表示します。

| 求める結果 | 選択基準 |
|---|---|
| グラフ上の大きな変化を残す | [LTTB](/ja/dbms/query/subsample/lttb/)の目標件数と省略可能な間隔 |
| 区間の極値や先頭・末尾の値 | [MINMAX](/ja/dbms/query/subsample/minmax/), [M4](/ja/dbms/query/subsample/m4/) |
| 行番号に基づき元の行を均等に選ぶ | [UNIFORM](/ja/dbms/query/subsample/uniform/)の目標件数と[CADENCE](/ja/dbms/query/subsample/cadence/)の行間隔 |
| 許容偏差に基づいて選択 | [SDT](/ja/dbms/query/subsample/sdt/)の偏差 |

BNF の `ε` は省略を表します。

## BNF {#bnf}

{{< sql_syntax name="subsample" >}}

```bnf
<subsample_opt> ::= ε | "SUBSAMPLE" <method> <null_mode_opt>
<method> ::= "lttb" "(" <value> "," <target> <gap_opt> ")"
            | "minmax" "(" <value> "," <target> ")"
            | "m4" "(" <value> "," <target> ")"
            | "uniform" "(" <target> ")"
            | "cadence" "(" <stride> <seed_opt> ")"
            | "sdt" "(" <value> "," <compdev> ")"
<gap_opt> ::= ε | "," <gap_string>
<seed_opt> ::= ε | "," <integer_seed> | "," "NULL"
<null_mode_opt> ::= ε | "RESPECT" "NULLS" | "IGNORE" "NULLS"
```

SELECT 文では `SUBSAMPLE` を `HAVING` の後、`WITH PROVENANCE`、最終 `ORDER BY`、`LIMIT` の前に置きます。入力の絞り込み、集計、ウィンドウ計算を経てサンプルを選択します。

句形式では、基準時刻列を SELECT に直接含める必要があります。SAMPLE の後ではバケット時刻を使います。選択した元の値と NULL を保持し、補間した値を新しく作ることはありません。

| 引数 | 範囲と意味 |
|---|---|
| value | 整数、FLOAT、DOUBLE の数値式。値を基準とするアルゴリズムでは DECIMAL 引数を使えない |
| target | 文の実行中に変化しない 2～2147483647 の整数定数、または対応する整数バインド |
| stride | 文の実行中に変化しない 1～2147483647 の整数定数、または対応する整数バインド |
| gap_string | `'2s'` のように正の整数に s、m、h、d のいずれか 1 文字を付けた文字列。ms、us、ns は不可 |
| compdev | 0 以上の有限の数値定数。バインドは不可 |
| seed | 結果を再現するための整数のシード値。省略時のオフセットは 0。NULL リテラルは実行ごとに選択されますが、バインドによる NULL はエラーになります。|

RESPECT NULLS、IGNORE NULLS、PARTITION BY は SDT に適用します。既定は RESPECT NULLS です。SDT は同じクエリ階層の JOIN、GROUP BY、SAMPLE BY、DISTINCT と併用できないため、先に派生入力を作ります。LTTB の gap で区間が分かれたり、MINMAX や M4 で選択行が重複したりすると、返される件数が target と異なる場合があります。LTTB、MINMAX、M4 は時刻が NULL の行や値が NULL、NaN、Inf の行を除外します。UNIFORM と CADENCE は値にかかわらず行を数えます。選択された行にある他の DECIMAL 値や ARRAY 値はそのまま返ります。

## ウィンドウ関数形式 {#the-window-function-form}

```bnf
<keep_expression> ::= <window_method> <null_mode_opt> "OVER" "("
                      <partition_opt> "ORDER" "BY" <sort_list> ")"
<window_method> ::= "lttb" "(" <timestamp> "," <value> "," <target> <gap_opt> ")"
                   | "minmax" "(" <timestamp> "," <value> "," <target> ")"
                   | "m4" "(" <timestamp> "," <value> "," <target> ")"
                   | "uniform" "(" <target> ")"
                   | "cadence" "(" <stride> <seed_opt> ")"
                   | "sdt" "(" <timestamp> "," <value> "," <compdev> ")"
<partition_opt> ::= ε | "PARTITION" "BY" <expression_list>
```

元の行ごとに、選択するかどうかを BOOL で返します。ORDER BY は必須です。
lttb/minmax/m4/sdt では、すべてのソートキーを ASC にします。ROWS/RANGE フレームは併用しません。ウィンドウ結果の絞り込みは外側の SELECT で行います。partition とソートリストの記法は[OVER 構文](/ja/dbms/sql/syntax/window-function-over-syntax/#rows-bnf)に従います。

## 実行例 {#runnable-examples}

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```
上のクエリは選択された行だけを返します。次の例は各行の選択結果を `KEEP` として計算し、外側のクエリで真の行だけを残します。

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

どちらのクエリも `(ID, V)` として `(0, 0)`、`(3, 7)`、`(4, -1)`、`(7, 3)` を返します。[アルゴリズム別の図と全結果](/ja/dbms/query/subsample/)および[ウィンドウ関数形式の応用](/ja/dbms/query/sampling-advanced/)を参照してください。
