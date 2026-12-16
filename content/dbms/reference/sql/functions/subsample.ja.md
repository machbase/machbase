---
type: docs
title: '選択ウィンドウ関数 / SUBSAMPLE'
weight: 25
toc: true
aliases:
  - /dbms-9.0/reference/sql/functions/subsample/
---

{{< dbms_since "v9.0.0" >}}

元の各行に、選択するかどうかをBOOLで返すウィンドウ関数です。句形式のSUBSAMPLEでは
時刻引数を省略し、選択された行だけを返します。以下はウィンドウ関数の呼び出し形式です。


## LTTB {#lttb}

```bnf
<lttb_call> ::= "LTTB" "(" <timestamp> "," <value> "," <target> ")"
                | "LTTB" "(" <timestamp> "," <value> "," <target> "," <gap> ")"
```

入力が多い場合は MinMax で絞った候補を面積で比較します。 [LTTB](../../../../time-series-sql/subsample/lttb/#preselection)

三角形の面積で曲線の形状を保つ点を選びます。gapで分かれた区間の両端を残すため、targetを超える場合があります。
呼び出しの後にOVER (ORDER BY ...)を記述します。返却型はBOOLです。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,LTTB(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択されるIDは0、3、4、7です。


## MINMAX {#minmax}

```bnf
<minmax_call> ::= "MINMAX" "(" <timestamp> "," <value> "," <target> ")"
```

時間区間ごとの最小値と最大値の元の行を選びます。最後の観測を必ず残すわけではありません。
呼び出しの後にOVER (ORDER BY ...)を記述します。返却型はBOOLです。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,MINMAX(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択されるIDは0、3、4、5です。


## M4 {#m4}

```bnf
<m4_call> ::= "M4" "(" <timestamp> "," <value> "," <target> ")"
```

重複を除き時刻順に件数を制限するため末尾が外れる場合があります。 [M4](../../../../time-series-sql/subsample/m4/#target-cap)

区間ごとの先頭、末尾、最小値、最大値の行を選び、重複する行は1回だけ残します。
呼び出しの後にOVER (ORDER BY ...)を記述します。返却型はBOOLです。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,M4(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択されるIDは0、3、4、7です。


## UNIFORM {#uniform}

```bnf
<uniform_call> ::= "UNIFORM" "(" <target> ")"
```

値に関係なく行位置を均等に選びます。入力がtarget以下なら全行を返し、それ以外では両端を含めます。
呼び出しの後にOVER (ORDER BY ...)を記述します。返却型はBOOLです。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,UNIFORM(4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択されるIDは0、2、5、7です。

全体から抽出した後で絞るには外側の SELECT に `WHERE KEEP AND ID < 5` を指定します。[条件の位置と結果](../../../../time-series-sql/sampling-advanced/#keep-filter)

## CADENCE {#cadence}

```bnf
<cadence_call> ::= "CADENCE" "(" <stride> ")"
                | "CADENCE" "(" <stride> "," <seed> ")"
```

一定の行間隔で選びます。seed省略時のoffsetは0で、最後の行も保持します。strideが入力行数を超える場合は先頭行だけを選びます。
呼び出しの後にOVER (ORDER BY ...)を記述します。返却型はBOOLです。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,CADENCE(3) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択されるIDは0、3、6、7です。


## SDT {#sdt}

```bnf
<sdt_call> ::= "SDT" "(" <timestamp> "," <value> "," <compdev> ")"
```

正の `compdev` に対する線形復元の誤差上限は `2 × compdev` です。 [SDT](../../../../time-series-sql/subsample/sdt/#linear-error)

値と同じ単位の許容偏差で直線区間の観測を減らします。既定値はRESPECT NULLSで、IGNORE NULLSも指定できます。
呼び出しの後にOVER (ORDER BY ...)を記述します。返却型はBOOLです。引数範囲と
NULL・ソートの制約は[共通規則](#subsample-function-rules)に従います。

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID FROM (
    SELECT ID,SDT(TIME,V,0) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB
) Q WHERE KEEP ORDER BY ID;
```

選択されるIDは0〜7の全行です。


## 共通規則 {#subsample-function-rules}

targetは2〜2147483647、strideは1〜2147483647の整数文定数、または対応するbindです。
gapは`'2s'`のような正の整数とs/m/h/d単位の文字列です。compdevは有限の0以上の定数で、
bindは使えません。seedは整数です。NULLリテラルは実行ごとの選択、NULL bindはエラーです。
LTTB、MINMAX、M4、SDTのtimestampは明示的な時刻引数で、ソートはすべてASCです。
PARTITION BYとRESPECT/IGNORE NULLSはSDTに使います。別途ROWS/RANGEフレームは
指定できません。値を基準とするアルゴリズムのDECIMAL引数は使えません。
LTTB、MINMAX、M4はNULL時刻とNULL、NaN、Inf値を候補から除外します。
UNIFORMとCADENCEは値に関係なく行を数えます。選択結果を絞るWHEREは外側のSELECTに置きます。

[SUBSAMPLE句とウィンドウ形式の全BNF](../../syntax/subsample-syntax/)を参照してください。

## 実行例

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```
