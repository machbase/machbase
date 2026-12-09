---
type: docs
title: 'SAMPLE BY / FILL / ALIGN TO / EXPECT KEYS'
weight: 83
toc: true
aliases:
  - /dbms-8.9/reference/sql/syntax/sample-fill-syntax/
---

{{< dbms_since "v8.9.0" >}}

Standard Editionで使用します。BNFのεは省略を表します。expression、column、alias、
sourceは、それぞれSELECTの式、列、別名、テーブルまたは派生クエリです。
型、値の範囲、組み合わせの制約は、BNFに続く説明も確認してください。

## BNF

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

SAMPLE句はWHEREとLATESTの後、GROUP BYの前に記述します。

## 間隔、範囲、整列

- 間隔は`1s`、`15m`、`1mo`のように数値と単位を続けて書き、単一の単位を使います。
  集約しないキーで系列を分け、指定時刻にはバケットの開始時刻を出力します。
- WHEREは入力範囲、FROM/TOは出力範囲`[FROM,TO)`を指定します。入力から除外しなかった
  範囲外の実測値は、FILLの根拠にできます。FROM=TOでは0行、逆順ではエラーになります。
- 既定のCALENDARはセッションのUTCオフセットを使います。TIME ZONEには製品が対応する
  IANA名を指定します。結果の表示と入力文字列の解釈はセッションに従います。
  `WITH OFFSET '00:30'`は境界をずらします。DST切り替え日の暦上の1日は23時間または
  25時間になる場合があります。
- FIRST OBSERVATIONは系列ごとの最初の実測時刻を原点とし、FROM/TOとは併用できません。
  CALENDARでFROMを明示すると、その値が出力の原点になります。
- EXPECT KEYSは、観測されたキーに期待するキーを追加します。系列キーは1つで、FROM/TOの
  明示が必要です。NULLの期待キーは使えません。FILL(NONE)では期待キーにも空の行を作りません。

## 補完と型

| ポリシー | 空のバケットに出力する値 |
|---|---|
| 省略またはNONE | 行を省略 |
| NULLまたは定数 | NULL、または出力型で検査した定数 |
| PREV | 元の観測バケットからMAX AGE以内にある前の値 |
| PREV(alias) | 同じSELECT内の別の集約別名の前の値 |
| LINEAR | 両側の実測バケットの間隔がMAX GAP以内なら線形補間 |

期間には正の固定期間を指定します。単位はns/us/ms/s/m/h/d/w、または`1h30m`のような
複合期間です。月と年は固定期間に使えません。限界値と同じ差も許容します。
PREVは補完値を使って経過時間をリセットしません。LINEARは外挿せず、実測のNULLも
上書きしません。

1つのポリシーは全集約に適用します。複数のポリシーは公開する集約の順に1つずつ対応し、
時刻、系列キー、出所列は数に含めません。NONEは他のポリシーと混在させないでください。
別名を参照するPREVでは、参照元と補完先の集約型が一致する必要があります。文字列系は
対応していません。LINEARは数値をDOUBLE系に昇格し、DECIMALは整数部の桁数を保って
拡張します。LINEARの系列キーは、非表示のGROUPキーを含めて最大1つです。

期間の省略はERR-02369、不正な期間はERR-02370、ポリシー数の不一致はERR-02373です。
FROM/TOとFIRST OBSERVATIONの併用はERR-02384になります。

## 実行例

[共通の実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

[13.3の範囲、補完、タイムゾーン](../../../../time-series-sql/sample/)と
[13.5の期待キー、別名参照のPREV](../../../../time-series-sql/sampling-advanced/)も参照してください。
