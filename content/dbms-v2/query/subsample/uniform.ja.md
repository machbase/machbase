---
type: dbms-v2
title: UNIFORM · 目標数に合わせて均等に選択
weight: 40
toc: true
original: /ja/dbms/time-series-sql/subsample/uniform/
description: 全体を均等に見渡したい場合に使います。目標の点数を減らすと短い異常信号が落ちることがあります。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "元の 8 行から UNIFORM で選んだ点" "uniform" >}}

点線は元のデータ、実線は選ばれた観測を結んだ線です。次の SQL は[共通実習ファイル](/ja/dbms-v2/query/#exercise-setup)の `TS13_SUB` を使用します。

UNIFORM は値を見ず、**行の順序上の位置**だけで均等に間引きます。大まかな傾向を確認したい場合や、値にかかわらず一定件数を受け取りたい場合に使います。

値を使わないため、最高点と最低点が外れることもあります。例 1 では最高の ID 3（V=7）と最低の ID 4（V=−1）がどちらも選ばれません。極値が必要なら[MINMAX](/ja/dbms-v2/query/subsample/minmax/)または[M4](/ja/dbms-v2/query/subsample/m4/)を使ってください。

行位置で選ぶため、収集間隔が不規則なら結果の時間間隔も均等になりません。時間間隔をそろえるには [SAMPLE BY](/ja/dbms-v2/query/sample/) で集計します。

残す点の数を `uniform(target)` で指定します。

## 動作 {#how-it-works}

グラフの目標を 4 にすると、入力 8 行の先頭位置 0 と最後の位置 7 の間を 3 等分します。各位置を最も近い整数に丸めます。

| 手順 | 計算した位置 | 選んだ ID | 値 |
|---|---:|---:|---:|
| 最初の点 | 0 | 0 | 0 |
| 2 番目 | 7 ÷ 3 | 2 | 2 |
| 3 番目 | 14 ÷ 3 | 5 | 5 |
| 最後の点 | 7 | 7 | 3 |

この実習では ID が 0 から連続するため、位置と ID が一致します。実際のデータで ID に欠番があっても、選択の基準は並べた入力の中での位置です。入力行数が `target` 以下なら全行をそのまま返します（[例 3](#example-3)）。

## 引数と制約 {#arguments-and-restrictions}

| 項目 | 内容 |
|---|---|
| `target` | 2〜2147483647 の整数。value 引数はありません。 |
| 数える行 | 値によらず行を数え、NULL や NaN の値も候補に含めます。 |
| 保持する列 | 選択した行の DECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使う [LTTB](/ja/dbms-v2/query/subsample/lttb/)、[MINMAX](/ja/dbms-v2/query/subsample/minmax/)、[M4](/ja/dbms-v2/query/subsample/m4/) は、時刻が NULL の行と値が NULL、NaN、Inf の行を候補から外します。記述順序と引数の制約は [SUBSAMPLE 句とウィンドウ形式の BNF 全文](/ja/dbms-v2/sql/syntax/subsample-syntax/)を参照してください。

句形式では、指定した時刻列を SELECT に直接含める必要があります（例 5）。以下の TIME_NS は、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号と UNIFORM の選択点](/assets/dbms-v2/ja/9.0/time-series-sql/plots/uniform.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [共通データから均等な位置の 4 行を選ぶ](#example-1) | 正常終了 |
| 2 | [両端を含める](#example-2) | 正常終了 |
| 3 | [入力が目標数より少ない場合](#example-3) | 正常終了 |
| 4 | [目標行数が 1 ではエラーになる理由](#example-4) | エラーの確認 |
| 5 | [SELECT から時刻列を省略した場合のエラー](#example-5) | エラーの確認 |

## 1. 共通データから均等な位置の 4 行を選ぶ {#example-1}

8 行から 4 行を選ぶと、両端 ID 0 と ID 7 に、中間位置の ID 2 と ID 5 が加わります。値を見ないため、最高点 ID 3（V=7）と最低点 ID 4（V=−1）は外れます。同じデータの[M4 の例 1](/ja/dbms-v2/query/subsample/m4/#example-1)は ID 0、3、4、7 です。結果を比べると、位置で選ぶ場合と形を重視する場合の違いが分かります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/uniform/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/uniform/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4) ORDER BY TIME;
```

結果は **4 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 2 | 2027-01-01 00:00:02 | 2 | 1798729202000000000 |
| 5 | 2027-01-01 00:00:05 | 5 | 1798729205000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 両端を含める {#example-2}

target=2 では最初と最後の行だけが残ります。UNIFORM は両端を必ず含めるため、照会区間の開始時刻と終了時刻を確認できます。ただし、その間の変化はすべて失われます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/uniform/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/uniform/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(2) ORDER BY TIME;
```

結果は **2 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. 入力が目標数より少ない場合 {#example-3}

target=12 は入力 8 行より大きく、間引く必要がないため 8 行すべてが返ります。行数を減らすには実際の件数より小さい target を指定してください。画面の横幅ピクセル数などの固定値では、データが少ない区間では間引かれません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/uniform/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/uniform/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(12) ORDER BY TIME;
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


## 4. 目標行数が 1 ではエラーになる理由 {#example-4}

target は 2 以上で、両端を保持できない 1 は拒否されます。UNIFORM、LTTB、MINMAX、M4 の target は 2 以上、CADENCE の stride は 1 以上、SDT の許容偏差は有限の 0 以上です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/uniform/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/uniform/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(1);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. SELECT から時刻列を省略した場合のエラー {#example-5}

TIMESTAMP()で指定した時刻列が SELECT にないためエラーになります。結果から選択時刻を確認できないためです。例 1 のように TIME を SELECT に含めてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/uniform/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/uniform/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE uniform(4);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```
