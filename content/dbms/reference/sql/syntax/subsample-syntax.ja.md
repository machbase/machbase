---
type: docs
title: 'SUBSAMPLE'
weight: 84
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/subsample-syntax/
---

{{< dbms_since "v8.9.0" >}}

Standard Editionで使用します。BNFのεは省略を表します。expression、column、alias、
sourceは、それぞれSELECTの式、列、別名、テーブルまたは派生クエリです。
型、値の範囲、組み合わせの制約は、BNFに続く説明も確認してください。

## BNF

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

WHERE、GROUP/SAMPLE/FILL、ウィンドウ計算の後、最終ORDER BY/LIMITの前に記述します。

句形式では、基準時刻列をSELECTに直接含める必要があります。SAMPLEの後ではバケット時刻を
使います。選択した元の値とNULLを保持し、補間した値を新しく作ることはありません。

| 引数 | 範囲と意味 |
|---|---|
| value | 整数、FLOAT、DOUBLEの数値式。値を基準とするアルゴリズムではDECIMAL引数を使えない |
| target | 2〜2147483647の整数文定数、または対応する整数bind |
| stride | 1〜2147483647の整数文定数、または対応する整数bind |
| gap_string | 正の整数とs/m/h/dの1文字単位を組み合わせた文字列。例は`'2s'`。ms/us/nsは不可 |
| compdev | 有限の0以上の数値定数。bindは不可 |
| seed | 再現可能な選択をする整数seed。省略時のoffsetは0。NULLリテラルは実行ごとに選択、NULL bindはエラー |

RESPECT/IGNORE NULLSとPARTITION BYはSDTに使います。既定はRESPECT NULLSです。
SDTは同じレベルのJOIN、GROUP BY、SAMPLE BY、DISTINCTと併用できないため、入力を
先に派生クエリで構成します。LTTBのgapで区間が分かれる場合や、MINMAX/M4で選択行が
重複する場合、返却数はtargetと異なることがあります。LTTB、MINMAX、M4はNULL時刻と
NULL、NaN、Infの値を除外します。UNIFORMとCADENCEは値に関係なく行を数えます。
選択行にある別のDECIMALやARRAYのペイロードは保持します。

## ウィンドウ関数形式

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

元の行ごとに、選択するかどうかをBOOLで返します。ORDER BYは必須です。
lttb/minmax/m4/sdtでは、すべてのソートキーをASCにします。ROWS/RANGEフレームは
併用しません。ウィンドウ結果の絞り込みは外側のSELECTで行います。partitionと
ソートリストの記法は[OVER構文](../window-function-over-syntax/#rows-bnf)に従います。

## 実行例

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```
```sql
SELECT ID,V FROM (SELECT ID,TIME,V,lttb(TIME,V,4) OVER(ORDER BY TIME) AS KEEP FROM TS13_SUB) s WHERE KEEP ORDER BY TIME;
```

[13.4のアルゴリズム別の図と結果](../../../../time-series-sql/subsample/)、
[ウィンドウ形式の追加例](../../../../time-series-sql/sampling-advanced/)を参照してください。
