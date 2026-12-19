---
type: dbms
title: CADENCE · 一定の行間隔で選択
weight: 50
toc: true
description: 3 行に 1 行ずつ残すように、行間隔を固定します。測定時刻が不規則な場合、時間間隔まで等しくなるわけではありません。
aliases:
  - /dbms/time-series-sql/subsample/cadence/
  - /dbms-9.0/time-series-sql/subsample/cadence/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "samples" "元の 8 行から CADENCE で選んだ点" "cadence" >}}

点線は元のデータ、実線は選ばれた観測を結んだ線です。次の SQL は[共通実習ファイル](/ja/dbms/query/#exercise-setup)の `TS13_SUB` を使用します。

ログから 3 行に 1 行ずつ取得するには `CADENCE(3)` を使います。**行位置は 0 から** 数えます。測定が不規則な場合、3 行分の時間差は毎回変わります。全体で残す点の数を決めるには [UNIFORM](/ja/dbms/query/subsample/uniform/) を使います。

## 動作 {#how-it-works}

`cadence(stride[, seed])` の `stride` は行間隔、`seed` は開始位置を決めるための値です。グラフの間隔を変え、入力 8 行での結果を比較してください。

| 行間隔 | 残る ID | 確認事項 |
|---:|---|---|
| 2 | 0, 2, 4, 6, 7 | ID 6 に続けて最後の ID 7 も含める |
| 3 | 0, 3, 6, 7 | 3 行間隔でも最後の 2 点が隣り合う場合がある |
| 4 | 0, 4, 7 | 最後の間隔は 3 行 |
| 8 | 0, 7 | 間隔と入力行数が等しいため両端だけを選択 |

1. 入力があれば先頭行を残します。**行間隔が入力行数より大きければ、ここで終了します。**
2. 行間隔が入力行数以下なら、`stride + 開始位置の補正値` から始めて `stride` 行ずつ進めて選びます。
3. 最後の行が選ばれていなければ追加します。同じ行を二重に出力することはありません。

`seed` を省略するか 0 を指定すると補正値は 0 です。それ以外の整数では、その値と間隔から補正値を求めるため、`seed` 自体が読み飛ばす行数を示すわけではありません。同じ入力順と同じ整数設定なら同じ行が選ばれます。SQL に `NULL` を直接指定すると実行ごとに開始位置が変わる場合があります。パラメーターに NULL をバインドするとエラーになります。

## 引数と制約 {#arguments-and-restrictions}

| 項目 | 内容 |
|---|---|
| `stride` | 1〜2147483647 の整数。 |
| `seed` | 選択位置を決める整数です。省略した場合、先頭行を残した後、位置 `stride` から選択を始めます。 |
| 数える行 | 値によらず行を数え、NULL や NaN の値も候補に含めます。 |
| 保持する列 | 選択した行の DECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使う [LTTB](/ja/dbms/query/subsample/lttb/)、[MINMAX](/ja/dbms/query/subsample/minmax/)、[M4](/ja/dbms/query/subsample/m4/) は、時刻が NULL の行と値が NULL、NaN、Inf の行を候補から外します。記述順序と引数の制約は [SUBSAMPLE 句とウィンドウ形式の BNF 全文](/ja/dbms/sql/syntax/subsample-syntax/)を参照してください。

句形式では、指定した時刻列を SELECT に直接含める必要があります（例 5）。以下の TIME_NS は、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号と CADENCE の選択点](/assets/dbms/ja/9.0/time-series-sql/plots/cadence.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [3 行間隔と最後の行](#example-1) | 正常終了 |
| 2 | [明示的な seed 0 と 2 行間隔](#example-2) | 正常終了 |
| 3 | [1 行間隔で全行を残す](#example-3) | 正常終了 |
| 4 | [stride に 0 を指定した場合のエラー](#example-4) | エラーの確認 |
| 5 | [SELECT から時刻列を省略した場合のエラー](#example-5) | エラーの確認 |
| 6 | [stride 3 と seed 1 で開始位置をずらす](#example-6) | 正常終了 |

## 1. 3 行間隔と最後の行 {#example-1}

先頭の ID 0 を残し、3 行間隔で ID 3、ID 6 を選びます。次の位置 9 は 0～7 の範囲外です。間隔 3 は入力の 8 行より小さいため、最後の ID 7 も追加します。そのため ID 6 と ID 7 は隣り合って出力されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/cadence/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/cadence/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3) ORDER BY TIME;
```

結果は **4 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 明示的な seed 0 と 2 行間隔 {#example-2}

seed=0 は省略時と同じです。2 行ごとに ID 0、2、4、6 を選び、最後の ID 7 も加わって 5 行になります。stride を小さくすると結果の件数は増えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/cadence/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/cadence/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(2,0) ORDER BY TIME;
```

結果は **5 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. 1 行間隔で全行を残す {#example-3}

`stride` が 1 なら 1 行ずつ選ぶので、入力 8 行がすべて残ります。間引きは行われず、結果の行数は減りません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/cadence/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/cadence/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(1) ORDER BY TIME;
```

結果は **8 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 4. stride に 0 を指定した場合のエラー {#example-4}

stride は 1 以上です。0 では間隔がなく、エラーになります。CADENCE の stride は 1 以上、LTTB、MINMAX、M4、UNIFORM の target は 2 以上、SDT の許容偏差は有限の 0 以上です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/cadence/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/cadence/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(0);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. SELECT から時刻列を省略した場合のエラー {#example-5}

TIMESTAMP()で指定した時刻列が SELECT にないためエラーになります。結果から選択時刻を確認できないためです。例 1 のように TIME を SELECT に含めてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/cadence/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/cadence/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. stride 3 と seed 1 で開始位置をずらす {#example-6}

`stride=3`、`seed=1` では補正値は 1 です。ID 0 を残した後、位置 4 の 5 行目（ID 4）を選択します。次の位置 7 がすでに最後の行なので、追加の行はなく ID 0、4、7 の 3 行が返ります。例 1 と比べると `seed` による選択位置のずれを確認できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/cadence/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/cadence/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE cadence(3,1) ORDER BY TIME;
```

結果は **3 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |
