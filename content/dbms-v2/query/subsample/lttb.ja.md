---
type: dbms-v2
title: LTTB · 波形の曲がりを示す点の選択
weight: 10
toc: true
original: /ja/dbms/time-series-sql/subsample/lttb/
description: 少数の実測点で折れ線の形を近似します。目標数を変え、山と谷が残るかを確認します。
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "samples" "元の 8 行から LTTB で選んだ点" "lttb" >}}

点線は元のデータ、実線は選ばれた観測を結んだ線です。次の SQL は[共通実習ファイル](/ja/dbms-v2/query/#exercise-setup)の `TS13_SUB` を使用します。

LTTB はグラフの曲がりがよく分かる元の行を残します。Largest Triangle Three Buckets の略で、3 つの区間から作る三角形の面積を比較する方法です。

グラフで目標行数を 4 から 3 に下げてください。

| 目標行数 | 選択した ID | 最大値 7 | 最小値 −1 |
|---:|---|---|---|
| 4 | 0, 3, 4, 7 | 含む | 含む |
| 3 | 0, 3, 7 | 含む | 除外 |

両端には最初と最後の有効な観測を置きます。目標を減らすと中間に残せる点も減ります。振動が下限を下回ったかを判定する場合は、元データを確認するか、[MINMAX](/ja/dbms-v2/query/subsample/minmax/) の区間ごとの極値も比較します。[M4](/ja/dbms-v2/query/subsample/m4/) は両端と極値を一緒に候補とします。

## 動作 {#how-it-works}

`lttb(value, target[, gap])`

1. 有効な観測数 `N` が `target` 以下なら全点を返します。多ければ両端を残し、`target=2` ならここで終了します。
2. 中間点の数 `N - 2` が `8 × (target - 2)` を超える場合、まず MinMax で候補を絞ります。それ以下ならすべての中間点を使います。
3. 中間候補を `target - 2` 区間に分けます。直前に選んだ点、現在の候補、次の区間の平均点で作る三角形の面積が最大になる候補を区間ごとに選びます。

### MinMax による候補の絞り込み {#preselection}

事前選択では中間点を順に `2 × (target - 2)` 区間に分けます。各区間で最小値と最大値の元の行を順序どおりに残し、同じ行は 1 回だけ使います。`gap` がある場合は、分割された区間ごとに割り当てられた目標数を使って判定します。

以下はグラフとは別の `DOC_LTTB` の 12 行を使った独立した例です。同名のテーブルがないことを先に確認します。作成や入力に失敗したら中断してください。共通の 8 行の例だけを試すには[目標 4 行](#example-1)から実行します。

```sql
CREATE LOG TABLE DOC_LTTB (id INTEGER, tm DATETIME, v DOUBLE);
INSERT INTO DOC_LTTB VALUES (0, FROM_TIMESTAMP(0), 44);
INSERT INTO DOC_LTTB VALUES (1, FROM_TIMESTAMP(1000000000), 43);
INSERT INTO DOC_LTTB VALUES (2, FROM_TIMESTAMP(2000000000), 15);
INSERT INTO DOC_LTTB VALUES (3, FROM_TIMESTAMP(3000000000), 31);
INSERT INTO DOC_LTTB VALUES (4, FROM_TIMESTAMP(4000000000), 4);
INSERT INTO DOC_LTTB VALUES (5, FROM_TIMESTAMP(5000000000), 40);
INSERT INTO DOC_LTTB VALUES (6, FROM_TIMESTAMP(6000000000), 13);
INSERT INTO DOC_LTTB VALUES (7, FROM_TIMESTAMP(7000000000), 17);
INSERT INTO DOC_LTTB VALUES (8, FROM_TIMESTAMP(8000000000), 48);
INSERT INTO DOC_LTTB VALUES (9, FROM_TIMESTAMP(9000000000), 27);
INSERT INTO DOC_LTTB VALUES (10, FROM_TIMESTAMP(10000000000), 43);
INSERT INTO DOC_LTTB VALUES (11, FROM_TIMESTAMP(11000000000), 9);
SELECT id, tm, v FROM DOC_LTTB TIMESTAMP(tm) SUBSAMPLE LTTB(v, 3) ORDER BY tm;
```

`N=12`、`target=3` なら、中間点 10 個が基準の 8 個を超えます。2 区間の候補は次のとおりです。

| ID | 最小 ID（値） | 最大 ID（値） |
|---|---|---|
| 1–5 | 4 (4) | 1 (43) |
| 6–10 | 6 (13) | 8 (48) |

全体で面積が最大の ID 10 は事前選択で落ちます。残った候補 1、4、6、8 の中では ID 8 の面積が最大なので、**0、8、11** が返ります。結果を確認したら、この例で作成したテーブルだけを削除してください。

```sql
DROP TABLE DOC_LTTB;
```

## gap: 途切れた区間を分ける {#gap-splitting-at-breaks}

収集が途切れた区間を直線でつなぐと、存在しないデータがあるように見えます。省略可能な引数 `gap` は、隣り合う有効な観測の時間差が指定値を超えると区間を分けます。描画時も同じ時間差を確認し、長い空白を実線でつながないようにします。各区間の両端を残すため、最終行数が `target` を超えることがあります（例 7）。

`'2s'` のように正の整数に `s`、`m`、`h`、`d` のいずれか 1 文字の単位を付けた文字列で指定します。`ms`、`us`、`ns` は使用できません。SAMPLE BY とは使える単位が異なります（例 8）。

## 引数と制約 {#arguments-and-restrictions}

| 項目 | 内容 |
|---|---|
| `value` | 大小を比較する数値式。DECIMAL 引数はサポートしません。 |
| `target` | 2〜2147483647 の整数。 |
| `gap` | 省略可能。正の整数と s/m/h/d を続けた文字列。 |
| 除外する入力 | NULL 時刻と、NULL、NaN、Inf の値は候補から除外します。 |
| 保持する列 | 選択した行の DECIMAL、ARRAY、文字列のペイロード列はそのまま保持します。 |

値の大きさを使わない[UNIFORM](/ja/dbms-v2/query/subsample/uniform/)と[CADENCE](/ja/dbms-v2/query/subsample/cadence/)は、値にかかわらず行を数えるため、NULL や NaN の行も候補に含めます。句の順序と引数の制約は、 [SUBSAMPLE 句とウィンドウ形式の BNF](/ja/dbms-v2/sql/syntax/subsample-syntax/)を参照してください。

句形式では、指定した時刻列を SELECT に直接含める必要があります（例 5）。以下の TIME_NS は、表示タイムゾーンに左右されず元の時刻を確認するための列です。

![元の信号と LTTB の選択点](/assets/dbms-v2/ja/9.0/time-series-sql/plots/lttb.svg)

灰色の線は元の信号、色付きの点は選択した観測です。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [共通データから 4 点を選ぶ](#example-1) | 正常終了 |
| 2 | [両端の 2 点だけを残す](#example-2) | 正常終了 |
| 3 | [入力行数より大きな目標を指定する](#example-3) | 正常終了 |
| 4 | [目標行数が 1 ではエラーになる理由](#example-4) | エラーの確認 |
| 5 | [SELECT から時刻列を省略した場合のエラー](#example-5) | エラーの確認 |
| 6 | [目標数を減らして選択位置の変化を確認](#example-6) | 正常終了 |
| 7 | [1 秒を超える間隔で信号を区切る](#example-7) | 正常終了 |
| 8 | [gap にミリ秒を指定できない理由](#example-8) | エラーの確認 |

## 1. 共通データから 4 点を選ぶ {#example-1}

両端の ID 0、ID 7 に加え、最高点 ID 3（V=7）と最低点 ID 4（V=−1）を選びます。このデータでは[M4 の例 1](/ja/dbms-v2/query/subsample/m4/#example-1)と同じ結果ですが、選び方は異なります。M4 は区間の先頭・末尾・最小・最大を選び、LTTB は三角形の面積が最大の点を探します。より緩やかなデータでは結果が異なります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/01.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4) ORDER BY TIME;
```

結果は **4 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 4 | 2027-01-01 00:00:04 | -1 | 1798729204000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 2. 両端の 2 点だけを残す {#example-2}

`target` が 2 の場合、中間区間が 0 個（`2 - 2`）なので両端だけが残ります。LTTB に指定できる最小値で、この場合は波形の曲がりの情報がすべて失われます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/02.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,2) ORDER BY TIME;
```

結果は **2 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 3. 入力行数より大きな目標を指定する {#example-3}

target の 12 は入力 8 行より大きく、間引く必要がないため 8 行すべてを返します。行数を減らすには、target を実際の入力件数より小さく指定してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/03.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,12) ORDER BY TIME;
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

`target` は 2 以上です。両端の 2 行を含められない 1 はエラーになります。下限は LTTB、MINMAX、M4、UNIFORM の `target` が 2、CADENCE の `stride` が 1 です。SDT の許容偏差は有限の 0 以上の値です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/04.json)

```sql
SELECT ID,TIME,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,1);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```


## 5. SELECT から時刻列を省略した場合のエラー {#example-5}

TIMESTAMP()で指定した時刻列が SELECT にないためエラーになります。結果から選択時刻を確認できないためです。例 1 のように TIME を SELECT に含めてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/05.json)

```sql
SELECT ID,V FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4);
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_TS_REQUIRED).
```


## 6. 目標数を減らして選択位置の変化を確認 {#example-6}

`target` を 3 にすると、中間区間は 1 つ（`3 - 2`）で、1 点だけ選べます。最高点の ID 3（V=7）が選ばれ、例 1 で一緒に残っていた最低点 ID 4（V=−1）は落ちます。`target` を減らしたときにどの特徴が先に消えるか確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/06.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,3) ORDER BY TIME;
```

結果は **3 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 3 | 2027-01-01 00:00:03 | 7 | 1798729203000000000 |
| 7 | 2027-01-01 00:00:07 | 3 | 1798729207000000000 |


## 7. 1 秒を超える間隔で信号を区切る {#example-7}

同じ値を 2 秒間隔に配置し直した入力に gap=1 秒を指定します。隣接観測はすべて 2 秒離れており、各地点で区間が途切れます。区間ごとに両端を残すので、target=4 でも 8 行すべてが返ります。gap を通常の収集周期より小さくすると間引けなくなるため、正常な収集間隔より余裕のある値を選んでください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/07.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM (SELECT ID,FROM_TIMESTAMP(1798729200000000000+ID*2000000000) AS TIME,V FROM TS13_SUB) S TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'1s') ORDER BY TIME;
```

結果は **8 行** です。

| ID | TIME | V | TIME_NS |
| --- | --- | --- | --- |
| 0 | 2027-01-01 00:00:00 | 0 | 1798729200000000000 |
| 1 | 2027-01-01 00:00:02 | 4 | 1798729202000000000 |
| 2 | 2027-01-01 00:00:04 | 2 | 1798729204000000000 |
| 3 | 2027-01-01 00:00:06 | 7 | 1798729206000000000 |
| 4 | 2027-01-01 00:00:08 | -1 | 1798729208000000000 |
| 5 | 2027-01-01 00:00:10 | 5 | 1798729210000000000 |
| 6 | 2027-01-01 00:00:12 | 1 | 1798729212000000000 |
| 7 | 2027-01-01 00:00:14 | 3 | 1798729214000000000 |


## 8. gap にミリ秒を指定できない理由 {#example-8}

gap で使える単位は s/m/h/d だけで、`500ms` は拒否されます。1ms や 1ns を受け付ける SAMPLE BY とは、単位の範囲が異なります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/subsample/lttb/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/subsample/lttb/08.json)

```sql
SELECT ID,TIME,V,TO_TIMESTAMP(TIME) AS TIME_NS FROM TS13_SUB TIMESTAMP(TIME) SUBSAMPLE lttb(V,4,'500ms') ORDER BY TIME;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2010 - Syntax error: near token (E_SUBSAMPLE_TARGET).
```
