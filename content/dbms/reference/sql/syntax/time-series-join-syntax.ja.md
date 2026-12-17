---
type: docs
title: '時系列JOIN / TIMESTAMP / TIE'
weight: 81
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/time-series-join-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Editionで使用します。BNFのεは省略を表します。expression、column、alias、
sourceは、それぞれSELECTの式、列、別名、テーブルまたは派生クエリです。
型、値の範囲、組み合わせの制約は、BNFに続く説明も確認してください。

## 入力の時間軸とキー

```bnf
<time_source> ::= <source> <alias_opt> <timestamp_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<key_condition> ::= <left_key> "=" <right_key>
                  | <key_condition> "AND" <left_key> "=" <right_key>
<column_list> ::= <column> | <column_list> "," <column>
```

TAGで省略するとBASETIMEです。自動的に時間軸が決まらない入力にはDATETIME列を指定します。
計算した時刻は派生SELECTの列として公開してから指定します。ONでは両側の等値比較を
ANDでつなぎます。NULLキーは等値一致しません。入力のWHEREは候補を絞り、最終WHEREは
選択後の結果を絞ります。最終WHEREで行が除外されても別の候補は探し直しません。
WITH SOURCEは時間軸の後に置きます。[出所の宣言](../source-provenance-syntax/)を参照してください。

同時刻の代表を決められない場合は `ERR-02391` が発生します。`TIE ERROR` で検出するか、`TIE FIRST BY` または `TIE LAST BY` で NULL
を含まない一意な順序キーを指定します。連番も重複する場合は ID を追加します。
[同順位の解消方法](../../../../troubleshooting/tie-conflict/#tie-policies)

## ASOF / LT / NEAREST

```bnf
<single_time_join> ::= <time_source> <selection> "JOIN" <time_source>
                      "ON" <key_condition> <tolerance_opt> <tie_opt>
<selection> ::= "ASOF" | "LT" | "NEAREST"
<tolerance_opt> ::= ε | "TOLERANCE" <duration_value>
<duration_value> ::= <fixed_duration_literal> | "(" <integer_ns_expression> ")"
<tie_opt> ::= ε | "TIE" "ERROR"
            | "TIE" "FIRST" "BY" <tie_keys>
            | "TIE" "LAST" "BY" <tie_keys>
<tie_keys> ::= <column> | "(" <column_list> ")"
```

| 方式 | 選択する右側の観測 |
|---|---|
| ASOF | 左の時刻以下で最新の行 |
| LT | 左の時刻より厳密に前で最新の行 |
| NEAREST | 前後の絶対時間差が最小の行。同距離なら過去 |

左の行を保持し、一致する候補がなければ右側をNULLにします。TOLERANCEは境界を含み、
省略すると時間差を制限しません。リテラルには`5s`、`200ms`、`1h30m`などの固定期間を、
括弧内の式には整数ナノ秒を使います。0では同時刻だけを許可するため、LTの0は未一致です。
TIEの既定値はERRORです。FIRST/LASTのBYキーは、同時刻の候補をNULLなしで一意に
区別できる必要があります。複数の時間JOINをつなげても、基準は最初の左入力の時刻です。

## INTERPOLATE

```bnf
<interpolate_join> ::= <time_source> "INTERPOLATE" "JOIN" <time_source>
                      "ON" <key_condition>
                      "COLUMNS" "(" <column_list> ")"
                      "MAX" "GAP" <duration_value> <tie_opt>
```

COLUMNSには右側の数値スカラー列、または数値ARRAY列を指定します。式を使う場合は
派生入力の列として先に公開します。リスト外の右側出力として参照できるのは、対応する
直接の等値キーです。MAX GAPは正の値で、元の両端の観測間隔全体に適用します。
同時刻の実測があればその値を返し、それ以外は両端があり間隔が上限以内の場合だけ
線形補間します。片側がない、またはNULLならNULLとなり、外挿しません。
部分NULLは該当要素に残ります。整数と浮動小数点はDOUBLEへ、数値ARRAYは同じ長さの
DOUBLE ARRAYへ昇格します。DECIMALは整数部の桁数を保って精度を拡張します。
実際の配列長が異なればエラーです。

左入力に `SELECT ts, 'A' AS ka` として投影したキーを `ON c.ka = s.name` で右側の TAG 名に結合できます。`MAX GAP`
は必須です。読み取り行数は実行計画とデータ分布によって変わります。
[TAG テーブルで特定のセンサーの値を補間する](../../../../time-series-sql/joins/interpolate/#tag-interpolation)

通常のメモリ内探索では `ON L.factory_id = R.factory_id AND L.device_id = R.device_id`
のように整数列同士を直接比較すると、型が異なっても複合キーを利用できます。派生入力の整数出力列も対象です。ON 内での計算や浮動小数点型・DECIMAL の混在に同じ最適化は保証されません。
[異なる整数型のキーで補間する](../../../../time-series-sql/joins/interpolate/#integer-keys)

## WINDOW

```bnf
<window_join> ::= <time_source> "WINDOW" "JOIN" <time_source>
                 "ON" <key_condition>
                 "RANGE" "BETWEEN" <window_bound> "AND" <window_bound>
                 <prevailing_opt> <tie_opt>
<window_bound> ::= "CURRENT" "ROW"
                 | <integer_expression> <window_unit> <direction>
                 | <fixed_duration_literal> <direction>
<direction> ::= "PRECEDING" | "FOLLOWING"
<window_unit> ::= "nanoseconds" | "microseconds" | "milliseconds"
                | "seconds" | "minutes" | "hours" | "days"
<prevailing_opt> ::= ε | "INCLUDE" "PREVAILING" | "EXCLUDE" "PREVAILING"
```

単位は単数形でも指定できます。窓は両端を含み、左側の整数式で幅を指定できます。
負の幅は0に補正し、NULL境界は空の窓として扱います。逆順の窓とUNBOUNDEDはエラーです。
右側は集約で返し、空の窓ではCOUNT(*)もCOUNT(expr)も0です。
既定値はEXCLUDE PREVAILINGです。INCLUDEでは、下限に適格な観測がないとき、
下限直前の状態を1行追加します。TIEはこの追加する代表の重複を処理します。
窓内の行は同じ時刻であってもすべて集計します。

## HORIZON

```bnf
<horizon_chain> ::= <time_source> <horizon_joins> <horizon_offsets>
<horizon_joins> ::= <horizon_join> | <horizon_joins> <horizon_join>
<horizon_join> ::= "HORIZON" "JOIN" <time_source>
                  "ON" <key_condition> <tolerance_opt> <tie_opt>
<horizon_offsets> ::= "LIST" "(" <offset_list> ")" "AS" <alias>
                    | "RANGE" "FROM" <offset> "TO" <offset>
                      "STEP" <offset> "AS" <alias>
<offset_list> ::= <offset> | <offset_list> "," <offset>
<offset> ::= "0" | <signed_integer_with_horizon_unit>
```

offsetの単位はns/us/ms/s/m/h/dです。単位なしは0だけを許可します。計算式、bind、
NULL、複合期間は指定できません。LISTは重複のない昇順にします。RANGEのSTEPは正、
FROMはTO以下とし、TO以下まで生成します。基準時刻にoffsetを加えた時刻でASOF選択を
行い、未一致でも行を保持します。`alias.offset`はLONGのナノ秒、`alias.timestamp`は
照会時刻のDATETIMEです。複数のHORIZONの後にLIST/RANGEを1回記述すると、全入力で
同じoffsetを共有します。

## SPLICE

```bnf
<splice_join> ::= <time_source> "SPLICE" "JOIN" <time_source>
                 "ON" <key_condition> <splice_ties_opt>
<splice_ties_opt> ::= ε | <splice_tie> | <splice_tie> <splice_tie>
<splice_tie> ::= "TIE" <side> "ERROR"
               | "TIE" <side> "FIRST" "BY" <tie_keys>
               | "TIE" <side> "LAST" "BY" <tie_keys>
<side> ::= "LEFT" | "RIGHT"
```

各側のTIEは1回ずつ指定します。両側の変化時刻で最新状態を結合し、元の観測時刻を
保持します。同時刻のpeerは論理順序で組み合わせ、後続時刻へ引き継ぐ代表は各側の
FIRST/LASTで選びます。既定のERRORは、代表が実際に曖昧になる場合に診断します。
NULLキーまたはNULL時刻の元の行は、反対側をNULLにして保持します。

### SPLICE のキーと同時刻の処理 {#splice-key}

`ON` には左右入力の等価条件を指定します。複合キーは `AND` で結びます。片側の入力だけを使う決定的なスカラー式は指定できますが、`RAND`
など結果が変わる関数は使えません。同じ型の列1組を直接比較すると[単一キー最適化](../../../../time-series-sql/joins/splice/#key-cost)が利用できます。

`TIE LEFT` と `TIE RIGHT` は、余ったイベントに付ける、または次の時刻に引き継ぐ代表を各側で選びます。`FIRST` と `LAST` はその側の `BY`
順の先頭と末尾です。[重複観測の例](../../../../time-series-sql/joins/splice/#splice-tie)

## 実行例

[14章の共通実習準備](../../../../time-series-sql/#실습-준비)を済ませてから実行します。

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

[14.1のJOIN別の全結果と境界例](../../../../time-series-sql/joins/)を参照してください。
