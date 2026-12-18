---
type: dbms-v2
title: 集約関数の選び方
weight: 10
toc: true
original: /ja/dbms/reference/sql/functions/aggregation/
description: 集計値だけが必要か、特定の行にある別の列の値も必要かを確認します。
---

[共通の測定データ](/ja/dbms-v2/sql/functions/sample-data/)では `MAX(v)` が 50、`ARG_MAX(id,v)` が 4 を返します。全 5 行のうち値があるのは 4 行です。

[件数](/ja/dbms-v2/sql/functions/count/)・[中央値](/ja/dbms-v2/sql/functions/median/)・[出現頻度の上位](/ja/dbms-v2/sql/functions/top-k/)・[標準偏差](/ja/dbms-v2/sql/functions/stddev/)

{{< dbms_since >}}

集約関数は複数行の値を 1 つの結果にまとめます。`GROUP BY` 句と組み合わせるとグループ別に集計できます。NULL の扱いは関数によって異なります。FIRST と LAST は、選んだ行の戻り値が NULL ならそのまま NULL を返します。

[SUM から連続区間の集計までの統計サンプルを準備](/assets/dbms-v2/ja/functions/stats.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#stats)

2 種類のデータをそれぞれ一度だけ準備します。例えば `FIRST` の複合ソートキーの例では `sensors.sql` の `V2F_RAW_TAB` を、単一キーの例では `stats.sql` の `V2F_FIRSTLAST_TABLE` を使います。`TS13_` で始まるテーブルは[時系列分析の実習](/ja/dbms-v2/query/#exercise-setup)で別に準備します。`COUNT` の例では専用のテーブルを作成します。

[設備・イベントのサンプルを準備](/assets/dbms-v2/ja/functions/sensors.sql)・[実習範囲と後片付け](/ja/dbms-v2/sql/functions/sample-data/#sensors)

## クイックリファレンス {#quick-reference}

| 関数 | 構文 | 説明 |
|------|------|------|
| COUNT | `COUNT(*) / COUNT(col)` | 全行数、または NULL でない行数 |
| SUM | `SUM(col)` | 合計 |
| KSUM | `KSUM(col)` | Kahan の補償和を DOUBLE で返す |
| NSUM | `NSUM(col)` | Neumaier の補償和を DOUBLE で返す |
| FIRST_NOT_NULL | `FIRST_NOT_NULL(value)` | 入力順で最初の NULL でない値 |
| LAST_NOT_NULL | `LAST_NOT_NULL(value)` | 入力順で最後の NULL でない値 |
| ARG_MIN | `ARG_MIN(value,key)` | 最小の有効 key を持つ行の value |
| ARG_MAX | `ARG_MAX(value,key)` | 最大の有効 key を持つ行の value |
| AVG | `AVG(col)` | 平均 |
| MIN | `MIN(col)` | 最小値 |
| MAX | `MAX(col)` | 最大値 |
| STDDEV | `STDDEV(col)` | 標本標準偏差 |
| STDDEV_POP | `STDDEV_POP(col)` | 母標準偏差 |
| VARIANCE | `VARIANCE(col)` | 標本分散 |
| VAR_POP | `VAR_POP(col)` | 母分散 |
| FIRST | `FIRST(sort_expr, return_expr)` / `FIRST((key1, key2, ...), return_expr)` | ソート基準で最初のレコードの値 |
| LAST | `LAST(sort_expr, return_expr)` / `LAST((key1, key2, ...), return_expr)` | ソート基準で最後のレコードの値 |
| SUMSQ | `SUMSQ(col)` | 二乗和 |
| MEDIAN | `MEDIAN(col)` | 中央値 |
| MODE | `MODE(col)` | 最頻値 |
| AREA | `AREA(y, x)` | 曲線の下の面積（台形積分） |
| SLOPE | `SLOPE(y, x)` | 線形回帰の傾き |
| GROUP_CONCAT | `GROUP_CONCAT(col ...)` | グループ内の値を文字列として連結 |
| TS_CHANGE_COUNT | `TS_CHANGE_COUNT(col)` | 同じ値が続く区間の数。最初の区間も含む |
| TOP_K | `TOP_K(col, k)` | 頻度上位 k 個の値 |
| PERCENTILE_CONT | `PERCENTILE_CONT(col, ratio)` | 連続分位点 |
| PERCENTILE_DISC | `PERCENTILE_DISC(col, ratio)` | 離散分位点 |
| APPROX_PERCENTILE | `APPROX_PERCENTILE(col, ratio)` | 近似分位点 |
| CUME_DIST | `CUME_DIST(value, threshold)` | 累積分布比率 |

ARG_MIN と ARG_MAX はキーが同じなら先に入力された行を選び、その行の値が NULL なら NULL を返します。FIRST_NOT_NULL と LAST_NOT_NULL では入力の並べ替え順を明示します。KSUM と NSUM は DOUBLE に変換して加算するため、厳密な十進数の計算には DECIMAL の合計を使います。両関数は NULL と非有限値を除外し、有効な入力がない場合や結果が非有限値の場合は NULL を返します。全データと結果の比較は[選択集約と補償和](/ja/dbms-v2/query/aggregates/)を参照してください。

---

## FIRST_NOT_NULL {#first_not_null}

{{< dbms_since "v9.0.0" >}}

```bnf
<first_not_null_call> ::= "FIRST_NOT_NULL" "(" <value> ")"
```

入力順で最初の NULL でない value を返します。時刻で自動ソートしません。

value の型を保持し、DECIMAL の精度と小数部の桁数、ARRAY のペイロードも維持します。入力が空の場合と、すべての value が NULL の場合は NULL を返します。FLOAT と DOUBLE の NaN や Inf は SQL の NULL と区別します。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT FIRST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT は 20 です。

## LAST_NOT_NULL {#last_not_null}

{{< dbms_since "v9.0.0" >}}

```bnf
<last_not_null_call> ::= "LAST_NOT_NULL" "(" <value> ")"
```

入力順で最後の NULL でない value を返します。結果を再現するには、ソートした派生クエリを入力にします。

value の型を保持し、DECIMAL の精度と小数部の桁数、ARRAY のペイロードも維持します。入力が空の場合と、すべての value が NULL の場合は NULL を返します。FLOAT と DOUBLE の NaN や Inf は SQL の NULL と区別します。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT LAST_NOT_NULL(V) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT は 40 です。

## ARG_MIN {#arg_min}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_min_call> ::= "ARG_MIN" "(" <value> "," <key> ")"
```

NULL と NaN を除く key が最小の行の value を返します。同じ key では先に入力された行を保持します。

value の型を保持し、DECIMAL の精度・scale と ARRAY のペイロードも維持します。空の入力は NULL です。選択した行の value が NULL なら、そのまま返します。key には整数、浮動小数点、DECIMAL、
DATETIME、VARCHAR、IPv4/IPv6 を使えます。BOOL、TEXT、BINARY、JSON、VECTOR、ARRAY key はエラーです。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ARG_MIN(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT は 20 です。

## ARG_MAX {#arg_max}

{{< dbms_since "v9.0.0" >}}

```bnf
<arg_max_call> ::= "ARG_MAX" "(" <value> "," <key> ")"
```

NULL と NaN を除く key が最大の行の value を返します。同じ key では先に入力された行を保持します。

value の型を保持し、DECIMAL の精度・scale と ARRAY のペイロードも維持します。空の入力は NULL です。選択した行の value が NULL なら、そのまま返します。key には整数、浮動小数点、DECIMAL、
DATETIME、VARCHAR、IPv4/IPv6 を使えます。BOOL、TEXT、BINARY、JSON、VECTOR、ARRAY key はエラーです。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT ARG_MAX(V,Q) AS RESULT
FROM (SELECT * FROM TS13_AGG ORDER BY ID) S;
```

RESULT は NULL です。

## KSUM {#ksum}

{{< dbms_since "v9.0.0" >}}

```bnf
<ksum_call> ::= "KSUM" "(" <value> ")"
```

Kahan アルゴリズムで浮動小数点の累積誤差を補正します。

入力の数値を DOUBLE に変換して累積し、結果も DOUBLE で返します。NULL と非有限値は除外します。有効な入力がない場合や、累積・最終結果が非有限値になる場合は NULL です。整数と DECIMAL も
DOUBLE への変換精度の制約を受けるため、すべての入力で正確な合計を保証するものではありません。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT KSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT は 0 です。

## NSUM {#nsum}

{{< dbms_since "v9.0.0" >}}

```bnf
<nsum_call> ::= "NSUM" "(" <value> ")"
```

Neumaier アルゴリズムで、大きさの異なる値を加算するときの誤差を補正します。

入力の数値を DOUBLE に変換して累積し、結果も DOUBLE で返します。NULL と非有限値は除外します。有効な入力がない場合や、累積・最終結果が非有限値になる場合は NULL です。整数と DECIMAL も
DOUBLE への変換精度の制約を受けるため、すべての入力で正確な合計を保証するものではありません。

通常の GROUP、SAMPLE 集約、対応する ROWS フレームで使えます。
[ROWS 構文](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)と
[データ、NULL、同値キー、型の実例](/ja/dbms-v2/query/aggregates/)を参照してください。

[共通の実習準備](/ja/dbms-v2/query/#exercise-setup)を済ませてから実行します。

```sql
SELECT NSUM(V) AS RESULT
FROM (SELECT * FROM TS13_SUM ORDER BY ID) S;
```

RESULT は 1 です。

## COUNT {#count}

指定列のレコード数を求めます。`COUNT(*)` は NULL を含む全行数を、`COUNT(col)` は列の値が NULL でない行数を返します。

```sql
COUNT(*)
COUNT(column_name)
```

```sql
Mach> CREATE LOG TABLE v2f_count_three (id1 INTEGER, id2 INTEGER);
Mach> INSERT INTO v2f_count_three VALUES(1, 1);
Mach> INSERT INTO v2f_count_three VALUES(2, 2);
Mach> INSERT INTO v2f_count_three VALUES(null, 4);

Mach> SELECT COUNT(*) FROM v2f_count_three;
COUNT(*)
---------
3

Mach> SELECT COUNT(id1) FROM v2f_count_three;
COUNT(id1)
-----------
2
```

`v2f_count_three` には 3 行を挿入します。[COUNT の詳細例](/ja/dbms-v2/sql/functions/count/)で使う 7 行と区別してください。3 行を確認したら、今回の実習で自分が作成したテーブルだけを削除します。

```sql
DROP TABLE v2f_count_three;
```

各行に総行数を表示するには `COUNT(*) OVER ()` を使います。センサー別の行数は `COUNT(*) OVER (PARTITION BY sensor)`、NULL
以外の測定値の件数は `COUNT(v) OVER (PARTITION BY sensor)` で求めます。
[全体件数と累積和](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#sensor-counts)

---

## SUM {#sum}

数値列の合計を返します。

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。ウィンドウ合計は式で直接使えます。結果を通常の SUM で集計する場合は外側の
SELECT を使います。[SELECT の結果式でウィンドウ関数を使う](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#window-combine)

```sql
SUM(column_name)
```

```sql
Mach> SELECT c1, SUM(c2) FROM V2F_SUM_TABLE GROUP BY c1;
c1          SUM(c2)
--------------------
1           6
2           6
3           4
```

各行を保ってセンサー別の累積和を求めるには `SUM(v) OVER (PARTITION BY sensor ORDER BY tick, id)` を使います。直近の行だけを加算する場合は
`ROWS` で範囲を指定します。[全体件数と累積和](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#window-aggregate)

---

## AVG {#avg}

数値列の平均値を返します。

Machbase 9.0 Standard Edition では SELECT 式でウィンドウ結果を直接使えます。測定値から移動平均を直接引けます。
[移動平均との差](/ja/dbms-v2/query/rows/#window-deviation)

```sql
AVG(column_name)
```

```sql
Mach> SELECT id1, AVG(id2) FROM V2F_AVG_TABLE GROUP BY id1;
id1         AVG(id2)
---------------------
1           2
2           2
NULL        4
```

---

## MIN {#min}

指定した数値列の最小値を返します。

```sql
MIN(column_name)
```

```sql
Mach> SELECT MIN(c1) FROM V2F_MIN_TABLE;
MIN(c1)
--------
1
```

---

## MAX {#max}

指定した数値列の最大値を返します。

```sql
MAX(column_name)
```

```sql
Mach> SELECT MAX(c) FROM V2F_MAX_TABLE;
MAX(c)
-------
30
```

---

## STDDEV / STDDEV_POP {#stddev--stddev_pop}

入力列の標本標準偏差（STDDEV）と母標準偏差（STDDEV_POP）を返します。

```sql
STDDEV(column)
STDDEV_POP(column)
```

```sql
Mach> SELECT c2, STDDEV(c1) FROM V2F_STDDEV_TABLE GROUP BY c2;
c2          STDDEV(c1)
-----------------------
1           0.707107
2           0.707107

Mach> SELECT c2, STDDEV_POP(c1) FROM V2F_STDDEV_TABLE GROUP BY c2;
c2          STDDEV_POP(c1)
---------------------------
1           0.5
2           0.5
```

---

## VARIANCE / VAR_POP {#variance--var_pop}

標本分散（VARIANCE）と母分散（VAR_POP）を返します。

```sql
VARIANCE(column_name)
VAR_POP(column_name)
```

```sql
Mach> SELECT VARIANCE(c1) FROM V2F_VAR_TABLE;
VARIANCE(c1)
--------------
0.333333

Mach> SELECT VAR_POP(c1) FROM V2F_VAR_TABLE;
VAR_POP(c1)
-------------
0.25
```

---

## FIRST / LAST {#first--last}

各グループを `sort_expr` でソートしたとき、最初（FIRST）または最後（LAST）のレコードの `return_expr` 値を返します。時系列データの特定時点の値を取得する場合に便利です。

```sql
FIRST(sort_expr, return_expr)
LAST(sort_expr, return_expr)
```

### 複合ソートキー {#composite-sort-keys}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 複合キーの FIRST/LAST とソート付き EXTENSION ROLLUP は、8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応します。以下のエディション別制約を確認してください。

```text
FIRST((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
LAST ((key1 [ASC | DESC], key2 [ASC | DESC], ...), return_expr)
```

第 1 引数に 2 つ以上のキーを括弧で囲んで指定します。左から順に比較し、同じ値なら次のキーを比較します。方向を省略すると ASC になります。FIRST は指定順の先頭行、LAST は末尾行で戻り値の式を評価します。キーは 3 つを超えて指定することもできます。

- 先頭キーが NULL の行は候補から除外します。補助キーの NULL は、その型の ORDER BY の規則に従って比較します。
- 選択行の返却値が NULL なら、そのまま NULL を返します。
- 全キーが同じ場合、特定行の選択は保証されません。確定的な選択には一意の業務キーが必要です。
- 整数型、FLOAT/DOUBLE、DECIMAL、DATETIME、VARCHAR、IPV4/IPV6 のキーをサポートします。
  BINARY キーと複合キー形式の DISTINCT はサポートしません。
- 通常の SELECT のキーは BASETIME に限定されず、`seq + 1` のような比較可能な式も使用できます。ソート付き EXTENSION の定義と ROLLUP 照会では元の列だけを使用します。
- 外側の ORDER BY は出力行を並べ替えるもので、関数内部の選択基準を変更しません。
- キーの読み取り・比較・コピー・状態保持に追加コストがあり、性能が変わらない保証はありません。

time と seq が同じ行を event_id で区別します。time を ASC のまま event_id のみ DESC にすることもできます。

```sql
SELECT code,
       FIRST((time, seq, event_id), price) AS first_price,
       LAST((time ASC, seq ASC, event_id DESC), price) AS last_price
  FROM V2F_RAW_TAB
 GROUP BY code;
```

SELECT と ORDER BY でキー方向が異なる場合、それぞれ別の候補を選びます。表示した集約値で並べ替える場合は出力別名を使用します。

```sql
SELECT code, FIRST((time, seq, event_id), price) AS first_price
  FROM V2F_RAW_TAB
 GROUP BY code
 ORDER BY FIRST((time, seq, event_id DESC), price);
```

8.7.3 Standard では `FIRST((time, ROWID), price)` のように、2 番目以降の明示的な補助キーに公開 ROWID を使えます。これは保存された元の行を識別する値で、業務上の順序や入力順を示すものではありません。Cluster では公開 ROWID をキーに使えません。[ROWID の例と制約](/ja/dbms-v2/tables/rollup/extension-rollup/#standard-rowid-key)を確認してください。

[完全なデータとソート付き ROLLUP の例](/ja/dbms-v2/tables/rollup/extension-rollup/#composite-first-last)

### 単一キーの例 {#single-key-example}

```sql
Mach> SELECT group_no, FIRST(id, name) FROM V2F_FIRSTLAST_TABLE GROUP BY group_no;
group_no    first(id, name)
----------------------------
0           John
1           Grey

Mach> SELECT group_no, LAST(id, name) FROM V2F_FIRSTLAST_TABLE GROUP BY group_no;
group_no    last(id, name)
---------------------------
0           Ryan
1           Kyle
```

---

## SUMSQ {#sumsq}

数値の二乗和を返します。

```sql
SUMSQ(value)
```

```sql
Mach> SELECT c1, SUMSQ(c2) FROM V2F_SUMSQ_TABLE GROUP BY c1;
c1          SUMSQ(c2)
----------------------
1           14
2           41
```

---

## MEDIAN {#median}

数値式の正確な中央値を返します。

```sql
MEDIAN(value)
```

```sql
SELECT MEDIAN(temp_c) FROM V2F_SENSOR_LOG;
```

---

## MODE {#mode}

入力集合で最も頻度の高い数値（最頻値）を返します。最頻値が複数ある場合は最小の値を返します。

```sql
MODE(value)
```

```sql
SELECT MODE(alarm_code) FROM V2F_EVENT_LOG;
```

---

## AREA {#area}

数値の `(x, y)` 点からなる曲線の下の面積を台形積分で計算します。有効な点が 2 つ未満の場合は NULL を返します。

```sql
AREA(y, x)
```

```sql
SELECT AREA(power_kw, sample_sec) FROM V2F_POWER_LOG;
```

---

## SLOPE {#slope}

数値の `(x, y)` 点に対する線形回帰直線の傾きを計算します。`x` の分散が 0、または有効なデータが不足する場合は NULL を返します。

```sql
SLOPE(y, x)
```

```sql
SELECT SLOPE(temp_c, sample_sec) FROM V2F_SENSOR_LOG;
```

---

## GROUP_CONCAT {#group_concat}

グループ内の列値を文字列として連結して返します。

{{< callout type="warning" >}}
Cluster Edition では使用できません。
{{< /callout >}}

```sql
GROUP_CONCAT(
    [DISTINCT] column
    [ORDER BY column [ASC | DESC] [, ...]]
    [SEPARATOR str_val]
)
```

```sql
Mach> SELECT GROUP_CONCAT(name) FROM V2F_CONCAT_TABLE GROUP BY id2;
G_NAMES
---------
Jack,Jack,Ram
Jill,Zara,John

Mach> SELECT GROUP_CONCAT(DISTINCT name SEPARATOR '.') FROM V2F_CONCAT_TABLE GROUP BY id2;
G_NAMES
---------
Jack.Ram
Jill.Zara.John
```

---

## TS_CHANGE_COUNT {#ts_change_count}

最初の値から、同じ値が続く区間を数えます。例えば 0、1、1、0 は 3 区間なので結果は 3 です。VARCHAR はサポートしていません。

{{< callout type="warning" >}}
Cluster Edition では使用できません。
{{< /callout >}}

```sql
TS_CHANGE_COUNT(column)
```

```sql
Mach> SELECT id, TS_CHANGE_COUNT(ip) FROM V2F_IPCOUNT_TABLE GROUP BY id;
id          TS_CHANGE_COUNT(ip)
--------------------------------
1           4
2           2
```

---

## TOP_K {#top_k}

頻度の高い `k` 個の数値を `value:count` 形式の文字列で返します。頻度の降順、頻度が同じ場合は値の昇順でソートします。

```sql
TOP_K(value, k)
```

```sql
SELECT TOP_K(alarm_code, 3) FROM V2F_EVENT_LOG;
-- アラームコード2が3回、1が2回、3が1回現れます。
-- 2:3,1:2,3:1
```

---

## PERCENTILE_CONT / PERCENTILE_DISC {#percentile_cont--percentile_disc}

正確な分位点を計算する集約関数です。`ratio` は 0.0 以上 1.0 以下の定数である必要があります。

- `PERCENTILE_CONT` はソート済みの隣接する値の間を補間します。
- `PERCENTILE_DISC` は実際に観測された値を選択します。

```sql
PERCENTILE_CONT(value, ratio)
PERCENTILE_DISC(value, ratio)
```

短縮形として `P05`、`P10`、`P90`、`P95` 関数も提供します。

```sql
SELECT PERCENTILE_CONT(latency_ms, 0.95) AS p95,
       PERCENTILE_DISC(latency_ms, 0.50) AS p50
FROM V2F_API_LOG;

-- Shorthand
SELECT P05(response_ms), P95(response_ms) FROM V2F_WEB_LOG;
```

---

## APPROX_PERCENTILE {#approx_percentile}

近似分位点関数です。データ量が非常に多く、わずかな誤差を許容できる場合に便利です。`APPROX_MEDIAN`、`APPROX_P05`、`APPROX_P10`、`APPROX_P90`、`APPROX_P95` の短縮形もあります。

```sql
APPROX_PERCENTILE(value, ratio)
APPROX_MEDIAN(value)
APPROX_P95(value)
```

```sql
SELECT APPROX_PERCENTILE(latency_ms, 0.95) AS ap95,
       APPROX_MEDIAN(latency_ms)            AS amedian
FROM V2F_API_LOG;
```

---

## CUME_DIST {#cume_dist}

`value` が `threshold` 以下の行の累積比率（0.0～1.0）を返します。ウィンドウ関数ではなく集約関数です。

```sql
CUME_DIST(value, threshold)
```

```sql
SELECT CUME_DIST(latency_ms, 100) FROM V2F_API_LOG;
```
