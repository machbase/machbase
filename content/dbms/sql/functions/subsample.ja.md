---
type: dbms
title: 選択ウィンドウ関数と SUBSAMPLE 句
weight: 25
toc: true
description: 元の全行に代表点を示す印を付けるか、選択した行だけを返すかを決めます。
aliases:
  - /dbms/reference/sql/functions/subsample/
  - /dbms-9.0/reference/sql/functions/subsample/
---

[6 つの選択方法](/ja/dbms/query/subsample/)で同じ信号からどの点が返るかを比較できます。選択の有無が必要なアプリでは BOOL を、送信する行数を減らしたいグラフでは SUBSAMPLE 句を検討してください。

{{< dbms_since "v9.0.0" >}}

元の各行に、選択するかどうかを BOOL で返すウィンドウ関数です。句形式の SUBSAMPLE では時刻引数を省略し、選択された行だけを返します。以下はウィンドウ関数の呼び出し形式です。

## 同じ 8 行で選択結果を比較する {#compare-selections-on-the-same-eight-rows}

[時系列の共通データ](/ja/dbms/query/#exercise-setup)の `TS13_SUB` を使います。次の最初のクエリは選択フラグ付きで**全 8 行**を返します。2 番目は同じ基準で**選択された 4 行だけ**を返します。

```sql
SELECT id, v, LTTB(time, v, 4) OVER (ORDER BY time) AS keep
FROM TS13_SUB ORDER BY time;

SELECT id, time, v FROM TS13_SUB TIMESTAMP(time)
SUBSAMPLE LTTB(v, 4) ORDER BY time;
```

| 確認する値 | 結果 |
|---|---|
| `keep` が真の ID | 0, 3, 4, 7 |
| `keep` が偽の ID | 1, 2, 5, 6 |
| `SUBSAMPLE` が返した ID | 0, 3, 4, 7 |

元の信号の上に選択点を強調表示するには最初のクエリが便利です。グラフに送る行だけが必要なら 2 番目を使います。ソートキーが同じ場合や入力を複数の区間に分ける場合は、選択の基準や件数が変わることがあります。[共通の規則](#subsample-function-rules)も確認してください。

{{< dbms-lab "samples" "同じデータで選択基準を変える" >}}

## LTTB {#lttb}

```bnf
<lttb_call> ::= "LTTB" "(" <timestamp> "," <value> "," <target> ")"
                | "LTTB" "(" <timestamp> "," <value> "," <target> "," <gap> ")"
```

入力が多い場合は MinMax で絞った候補を面積で比較します。[LTTB](/ja/dbms/query/subsample/lttb/#preselection)

三角形の面積で曲線の形状を保つ点を選びます。gap で分かれた区間の両端を残すため、target を超える場合があります。呼び出しの後に OVER (ORDER BY ...) を記述します。返却型は BOOL です。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,LTTB(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択される ID は 0、3、4、7 です。

## MINMAX {#minmax}

```bnf
<minmax_call> ::= "MINMAX" "(" <timestamp> "," <value> "," <target> ")"
```

時間区間ごとの最小値と最大値の元の行を選びます。最後の観測を必ず残すわけではありません。呼び出しの後に OVER (ORDER BY ...) を記述します。返却型は BOOL です。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,MINMAX(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択される ID は 0、3、4、5 です。

## M4 {#m4}

```bnf
<m4_call> ::= "M4" "(" <timestamp> "," <value> "," <target> ")"
```

重複除去後に時刻順で最大 `target` 行まで返すため、末尾の行が含まれない場合があります。[M4](/ja/dbms/query/subsample/m4/#target-cap)

各区間の先頭、末尾、最小、最大の行を選び、同じ行は 1 回だけ残します。呼び出しの後に OVER (ORDER BY ...) を指定します。戻り値の型は BOOL です。引数の範囲、NULL、並べ替えの制約は[共通の規則](#subsample-function-rules)に従います。

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,M4(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択される ID は 0、3、4、7 です。

## UNIFORM {#uniform}

```bnf
<uniform_call> ::= "UNIFORM" "(" <target> ")"
```

値に関係なく行位置を均等に選びます。入力が target 以下なら全行を返し、それ以外では両端を含めます。呼び出しの後に OVER (ORDER BY ...) を記述します。返却型は BOOL です。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,UNIFORM(4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択される ID は 0、2、5、7 です。

全体から抽出した後で絞るには外側の SELECT に `WHERE KEEP AND ID < 5` を指定します。[条件の位置と結果](/ja/dbms/query/sampling-advanced/#keep-filter)

## CADENCE {#cadence}

```bnf
<cadence_call> ::= "CADENCE" "(" <stride> ")"
                | "CADENCE" "(" <stride> "," <seed> ")"
```

一定の行間隔で選びます。seed 省略時の offset は 0 で、最後の行も保持します。stride が入力行数を超える場合は先頭行だけを選びます。呼び出しの後に OVER (ORDER BY ...) を記述します。返却型は BOOL です。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,CADENCE(3) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択される ID は 0、3、6、7 です。

## SDT {#sdt}

```bnf
<sdt_call> ::= "SDT" "(" <timestamp> "," <value> "," <compdev> ")"
```

正の `compdev` に対する線形復元の誤差上限は `2 × compdev` です。[SDT](/ja/dbms/query/subsample/sdt/#linear-error)

値と同じ単位の許容偏差で直線区間の観測を減らします。既定値は RESPECT NULLS で、IGNORE NULLS も指定できます。呼び出しの後に OVER (ORDER BY ...) を記述します。返却型は BOOL です。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,SDT(TIME,V,0) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択される ID は 0～7 の全行です。

## 共通規則 {#subsample-function-rules}

target は 2～2147483647、stride は 1～2147483647 の整数文定数、または対応する bind です。
gap は `'2s'` のような正の整数と s/m/h/d 単位の文字列です。compdev は有限の 0 以上の定数で、
bind は使えません。seed は整数です。NULL リテラルは実行ごとの選択、NULL bind はエラーです。
LTTB、MINMAX、M4、SDT の timestamp は明示的な時刻引数で、ソートはすべて ASC です。
PARTITION BY と RESPECT/IGNORE NULLS は SDT に使います。別途 ROWS/RANGE フレームは指定できません。値を基準とするアルゴリズムの DECIMAL 引数は使えません。
LTTB、MINMAX、M4 は NULL 時刻と NULL、NaN、Inf 値を候補から除外します。
UNIFORM と CADENCE は値に関係なく行を数えます。選択結果を絞る WHERE は外側の SELECT に置きます。

[SUBSAMPLE 句とウィンドウ形式の全 BNF](/ja/dbms/sql/syntax/subsample-syntax/)を参照してください。

## 実行例 {#runnable-examples}

[共通の実習準備](/ja/dbms/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```
