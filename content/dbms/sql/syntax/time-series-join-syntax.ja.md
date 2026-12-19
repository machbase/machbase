---
type: dbms
title: 時系列 JOIN での時間軸と観測値の選択
weight: 81
toc: true
description: 同じ設備のイベントとセンサー値が別の時刻に記録された場合に、実測値、補間値、区間集計のどれが必要かを決めます。
aliases:
  - /dbms/reference/sql/syntax/time-series-join-syntax/
  - /dbms-9.0/reference/sql/syntax/time-series-join-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition の[共通例](/ja/dbms/query/joins/)では、21 秒にアラームが発生します。同じモーターの直前の実測値は 18 秒の 324、次の実測値は 22 秒の 484 です。時刻条件を変えると、同じ入力で異なる問いに答えられます。

| 必要な結果 | 構文の選択 | 例で確認する点 |
|---|---|---|
| イベント時点の直近の観測 | [ASOF / LT](#asof--lt--nearest) | ASOF は同一時刻を含み、LT は除外 |
| 前後で最も近い実測値 | [NEAREST](#asof--lt--nearest) | 21 秒より後の 22 秒の観測値 484 も選択可能 |
| 21 秒の推定値 | [INTERPOLATE](#interpolate) | 両側の値を線形補間した結果は 444 |
| イベント前後の複数の観測の平均 | [WINDOW](#window) | 実測の件数と NULL でない値の件数を照合 |
| イベントの 1 秒前・発生時・1 秒後の状態 | [HORIZON](#horizon) | オフセットごとにその時刻までの最新の実測を選択 |
| どちら側の変化も記録 | [SPLICE](#splice) | 変わらなかった側の直前の状態が引き継がれる場合あり |

BNF の `source` はテーブルまたは派生クエリ、`alias` はその別名で、`ε` は省略を示します。

## 入力の時間軸とキー {#input-time-axis-and-keys}

{{< sql_syntax name="timestamp" >}}

{{< sql_syntax name="tie" >}}

```bnf
<time_source> ::= <source> <alias_opt> <timestamp_opt>
<alias_opt> ::= ε | <alias> | "AS" <alias>
<timestamp_opt> ::= ε | "TIMESTAMP" "(" <column> ")"
<key_condition> ::= <left_key> "=" <right_key>
                  | <key_condition> "AND" <left_key> "=" <right_key>
<column_list> ::= <column> | <column_list> "," <column>
```

`TIMESTAMP(列)` で、この入力の時刻比較に使う**DATETIME 列**を指定します。TAG では省略時に BASETIME を使います。自動的に時間軸が決まらない入力には時刻列を指定します。[タイムゾーンのない日時型](/ja/dbms/sql/types/local-timestamp/)の宣言とは区別してください。計算した時刻は派生 SELECT の列として公開してから指定します。ON には両側の等値条件を AND で連結して指定します。NULL キーは等値では一致しません。入力側の WHERE は候補を、最後の WHERE は選択済みの結果を絞ります。最後の WHERE で行が除外されても、次の候補を探し直すことはありません。WITH SOURCE は時間軸の後に置きます。[出典の宣言](/ja/dbms/sql/syntax/source-provenance-syntax/)を参照してください。

同時刻の代表を決められない場合は `ERR-02391` が発生します。`TIE ERROR` で検出するか、`TIE FIRST BY` または `TIE LAST BY` で NULL
を含まない一意な順序キーを指定します。連番も重複する場合は ID を追加します。
[同順位の解消方法](/ja/dbms/troubleshooting/tie-conflict/#tie-policies)

## ASOF / LT / NEAREST {#asof--lt--nearest}

{{< sql_syntax name="asof" >}}

{{< sql_syntax name="lt" >}}

{{< sql_syntax name="nearest" >}}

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

左側の行を残し、一致しないときは右側が NULL になります。TOLERANCE は境界を含み、省略すると無制限です。リテラルには `5s`、`200ms`、`1h30m` のような固定期間、括弧で囲んだ式には整数のナノ秒数を使います。21 秒のイベントに `TOLERANCE 2s` を適用すると、3 秒前の 18 秒の観測は ASOF の候補から外れます。NEAREST では 1 秒後の 22 秒を選べます。0 は完全一致だけを許すため、LT の 0 では一致しません。TIE の既定は ERROR です。FIRST と LAST には同一時刻の候補を一意に区別できる、NULL を含まない BY キーが必要です。連続した時系列 JOIN では最初の左側の時刻を基準にします。

## INTERPOLATE {#interpolate}

{{< sql_syntax name="interpolate" >}}

```bnf
<interpolate_join> ::= <time_source> "INTERPOLATE" "JOIN" <time_source>
                      "ON" <key_condition>
                      "COLUMNS" "(" <column_list> ")"
                      "MAX" "GAP" <duration_value> <tie_opt>
```

`COLUMNS` に補間する右側の数値列または数値 ARRAY 列を指定します。18 秒の値 324 と 22 秒の値 484 から 21 秒の値を求めると、`324 + (484 - 324) × 3/4 = 444` です。`MAX GAP 4s` なら補間できますが、`MAX GAP 3s` では実測間隔が 4 秒なので NULL になります。任意の式は先に派生入力の列として公開します。リストにない右側の出力で取得できるのは対応する直接等値キーだけです。`MAX GAP` は正の値で、2 つの実測間の全間隔に適用されます。時刻が完全に一致する実測値があればその値を使います。なければ両端が存在し、間隔が上限以内のときだけ線形補間します。片方が存在しないか NULL なら NULL で、外挿は行いません。配列内の一部の NULL は該当要素に残ります。整数と浮動小数点は DOUBLE、数値 ARRAY は同じ長さの DOUBLE ARRAY に昇格します。DECIMAL は整数部の桁数を保って精度を拡張します。実際の配列長が異なる場合はエラーです。

左入力に `SELECT ts, 'A' AS ka` として投影したキーを `ON c.ka = s.name` で右側の TAG 名に結合できます。`MAX GAP`
は必須です。読み取り行数は実行計画とデータ分布によって変わります。
[TAG テーブルで特定のセンサーの値を補間する](/ja/dbms/query/joins/interpolate/#tag-interpolation)

通常のメモリ内探索では `ON L.factory_id = R.factory_id AND L.device_id = R.device_id`
のように整数列同士を直接比較すると、型が異なっても複合キーを利用できます。派生入力の整数出力列も対象です。ON 内での計算や浮動小数点型・DECIMAL の混在に同じ最適化は保証されません。
[異なる整数型のキーで補間する](/ja/dbms/query/joins/interpolate/#integer-keys)

## WINDOW {#window}

{{< sql_syntax name="window" >}}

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

単位は単数形でも書けます。ウィンドウは両端を含み、左側の整数式で幅を指定できます。負の幅は 0、NULL の境界は空ウィンドウとして扱います。逆順のウィンドウと UNBOUNDED はエラーです。右側は集約して返し、空の場合は COUNT(*) も COUNT(expr) も 0 です。既定は EXCLUDE PREVAILING です。INCLUDE では下限ちょうどに適格な観測がなければ、下限直前の状態を 1 行追加します。TIE はこの追加候補の重複を処理します。ウィンドウ内は同じ時刻も全行を集計します。空なら両方の COUNT が 0 ですが、行は存在し測定値だけが NULL の場合は、`COUNT(*)` は行を数え、`COUNT(測定値)` はその値を数えません。[ウィンドウ直前の状態を含める例](/ja/dbms/query/joins/window/#example-5)で違いを確認してください。

## HORIZON {#horizon}

{{< sql_syntax name="horizon" >}}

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

構文図は `LIST` 形式です。例えば 21 秒のイベントに `LIST(-1s, 0, 1s) AS h` を適用すると、20 秒、21 秒、22 秒の状態を調べます。[RANGE 形式](/ja/dbms/query/joins/horizon/)と違い、検索するオフセットを個別に指定できます。

offset の単位は ns、us、ms、s、m、h、d です。単位を省略できるのは 0 だけで、計算式、バインド、NULL、複合期間は拒否されます。LIST は重複のない昇順で指定します。RANGE では STEP が正、FROM は TO 以下で、生成する値も TO 以下です。基準時刻に各 offset を足し ASOF で選択し、一致しない場合も行を保持します。alias.offset はナノ秒数の LONG、alias.timestamp は検索時刻の DATETIME です。複数の HORIZON の後に LIST または RANGE を一度指定すると、同じ offset を共有します。

## SPLICE {#splice}

{{< sql_syntax name="splice" >}}

```bnf
<splice_join> ::= <time_source> "SPLICE" "JOIN" <time_source>
                 "ON" <key_condition> <splice_ties_opt>
<splice_ties_opt> ::= ε | <splice_tie> | <splice_tie> <splice_tie>
<splice_tie> ::= "TIE" <side> "ERROR"
               | "TIE" <side> "FIRST" "BY" <tie_keys>
               | "TIE" <side> "LAST" "BY" <tie_keys>
<side> ::= "LEFT" | "RIGHT"
```

例えば[21 秒に発生したイベント](/ja/dbms/query/joins/splice/#example-3)は次のモーター測定時刻 22 秒、24 秒、28 秒にも引き継がれ、同じイベント ID が 4 回現れます。発生件数を求める場合は元のイベントテーブルで集計します。

TIE は左右それぞれ 1 回ずつ指定します。両側のイベント時刻で最新の状態を組み合わせ、元の時刻は保持します。同時刻の行は論理順に対応付け、引き継ぐ代表行は左右それぞれ FIRST または LAST で選びます。既定の ERROR は代表が実際に曖昧なときだけ診断します。キーや時刻が NULL の元の行も反対側を NULL として保持します。

### SPLICE のキーと同時刻の処理 {#splice-key}

`ON` には両側の入力の等値条件を使います。複合キーの条件は `AND` で連結します。片方の入力の値だけを使う決定的なスカラー式を指定できますが、`RAND` のように結果が変わる式は使えません。同じ型の列 1 組を直接比較すると[単一キーの最適化](/ja/dbms/query/joins/splice/#key-cost)を利用できます。

`TIE LEFT` と `TIE RIGHT` は、余ったイベントに付ける、または次の時刻に引き継ぐ代表を各側で選びます。`FIRST` と `LAST` はその側の `BY`
順の先頭と末尾です。[重複観測の例](/ja/dbms/query/joins/splice/#splice-tie)

## 実行例 {#runnable-examples}

[共通の実習データを準備](/ja/dbms/query/#exercise-setup)してから実行します。

```sql
SELECT e.ID AS EVENT_ID,CAST((TO_TIMESTAMP(e.TIME)-1798729200000000000)/1000000000 AS LONG) AS EVENT_S,
 m.ID AS MOTOR_ID,CAST((TO_TIMESTAMP(m.TIME)-1798729200000000000)/1000000000 AS LONG) AS MOTOR_S,m.VALUE AS MOTOR_VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m ON e.NAME=m.NAME
TOLERANCE 5s
WHERE e.NAME='edu27_main' ORDER BY e.ID;
```

| イベント時刻（秒） | 選択した時刻（秒） | 値 | 理由 |
|---:|---:|---:|---|
| 10 | 10 | 100 | 同一時刻の実測値 |
| 21 | 18 | 324 | 3 秒前の直近の実測値 |
| 60 | NULL | NULL | 最後の実測の 50 秒が許容差 5 秒の範囲外 |

6 行のうち 3 行を抜粋しました。[全結果と許容範囲の境界](/ja/dbms/query/joins/asof/#example-1)を確認してください。
