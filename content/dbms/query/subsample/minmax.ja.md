---
type: dbms
title: MINMAX · 区間別の最小値と最大値
weight: 20
toc: true
description: 区間内の小さい値と大きい値を一緒に確認します。選んだ値の時刻には元の行の時刻が残ります。
aliases:
  - /dbms/time-series-sql/subsample/minmax/
  - /dbms-9.0/time-series-sql/subsample/minmax/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "samples" "元の 8 行から MINMAX で選んだ点" "minmax" >}}

点線は元のデータ、実線は選ばれた観測を結んだ線です。次の SQL は[共通実習ファイル](/ja/dbms/query/#exercise-setup)の `TS13_SUB` を使用します。

振動や電流の短い急上昇をグラフで確認するときは、区間ごとに最小値と最大値を記録した **実際の行** を選びます。最初は目標行数が 4 で、ID 0、3、4、5 が残ります。2 に変え、ID 3 と 4 だけが残ることを確認してください。

| 目標行数 | 区間 | 選んだ ID と値 |
|---:|---|---|
| 2 | 入力全体 | ID 3 の 7 と ID 4 の −1 |
| 4 | 前半の ID 0～3 | ID 0 の 0 と ID 3 の 7 |
| 4 | 後半の ID 4～7 | ID 4 の −1 と ID 5 の 5 |

MINMAX は両端を別途追加しません。上の目標 4 の場合、先頭行は区間の最小値なので残りますが、最終行の 3 は極値でないため落ちます。両端も候補に入れるには [M4](/ja/dbms/query/subsample/m4/#target-cap) を検討してください。M4 でも目標が小さい場合は最後の候補が落ちることがあります。

構文は `minmax(value, target)` です。値の列と目標数を指定します。

## 動作 {#how-it-works}

有効な入力が `target` 以下ならすべて残します。多い場合は時間範囲全体を **`target / 2` 個の区間** に分け、区間ごとに最小値と最大値の行を選びます。整数商だけを使い、0 なら 1 区間とします。同じ行が最小値と最大値を兼ねる場合は 1 回だけ残します。目標数が奇数の場合や同じ値が続く場合は、結果が目標数より少なくなることがあります。

分割は行数ではなく時刻に基づきます。収集間隔が不規則なら、区間ごとの行数も異なります。

## 引数と制約 {#arguments-and-restrictions}

| 項目 | 内容 |
|---|---|
| `value` | 大小を比較する数値式。DECIMAL 引数はサポートしません。 |
| `target` | 2〜2147483647 の整数。 |
| 除外する入力 | NULL 時刻と、NULL、NaN、Inf の値は候補から除外します。 |
| 保持する列 | 選択した行の DECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使わない[UNIFORM](/ja/dbms/query/subsample/uniform/)と[CADENCE](/ja/dbms/query/subsample/cadence/)は、値にかかわらず行を数えるため、NULL や NaN の行も候補に含めます。句の順序と引数の制約は、 [SUBSAMPLE 句とウィンドウ形式の BNF](/ja/dbms/sql/syntax/subsample-syntax/)を参照してください。

句形式では、指定した時刻列を SELECT に直接含める必要があります（例 5）。以下の TIME_NS は、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号と MINMAX の選択点](/assets/dbms/ja/9.0/time-series-sql/plots/minmax.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [2 区間の最小値と最大値](#example-1) | 正常終了 |
| 2 | [全範囲の最高点と最低点を選ぶ](#example-2) | 正常終了 |
| 3 | [3 区間に分けて選ぶ](#example-3) | 正常終了 |
| 4 | [目標行数が 1 ではエラーになる理由](#example-4) | エラーの確認 |
| 5 | [SELECT から時刻列を省略した場合のエラー](#example-5) | エラーの確認 |

## 1. 2 区間の最小値と最大値 {#example-1}

`target` が 4 なら区間は 2 つです（4 / 2）。7 秒間を半分に分けると、前半には ID 0～3、後半には ID 4～7 が入ります。前半では最小値の ID 0（V=0）と最大値の ID 3（V=7）、後半では最小値の ID 4（V=−1）と最大値の ID 5（V=5）が選ばれます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/minmax/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/minmax/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4) ORDER BY TIME;
```

結果は **4 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |


## 2. 全範囲の最高点と最低点を選ぶ {#example-2}

target=2 では 1 区間なので、全体の最大 ID 3（V=7）と最小 ID 4（V=−1）だけが残ります。先頭の ID 0 と末尾の ID 7 はありません。MINMAX は両端を保持しないため、この結果で線を描くと 3 秒から 4 秒までしか表示されません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/minmax/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/minmax/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,2) ORDER BY TIME;
```

結果は **2 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |


## 3. 3 区間に分けて選ぶ {#example-3}

`target` が 6 なら 3 区間です（6 / 2）。各区間の最小値と最大値を選び、ID 0 と 1、ID 3 と 4、ID 5 と 6 の計 6 行になります。区間を増やすと値の変化をより細かく追えますが、この場合も最後の ID 7 は落ちます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/minmax/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/minmax/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,6) ORDER BY TIME;
```

結果は **6 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:01 | 4 | 1798729201000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 6 | 2027-01-01 00:00:06 | 1 | 1798729206000000000 |


## 4. 目標行数が 1 ではエラーになる理由 {#example-4}

target は 2 以上です。1 では最小と最大を指定できずエラーになります。MINMAX、M4、LTTB の target は 2 以上、CADENCE の stride は 1 以上、SDT の許容偏差は有限の 0 以上です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/minmax/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/minmax/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,1);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. SELECT から時刻列を省略した場合のエラー {#example-5}

TIMESTAMP()で指定した時刻列が SELECT にないためエラーになります。結果から選択時刻を確認できないためです。例 1 のように TIME を SELECT に含めてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/minmax/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/subsample/minmax/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE minmax(V,4);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
