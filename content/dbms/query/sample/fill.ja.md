---
type: dbms
title: FILL · 空の区間の処理
weight: 20
toc: true
description: センサーからの受信が途切れた区間を 0 で表示するか、欠測のままにするか、直前の状態を引き継ぐかを決めます。
aliases:
  - /dbms/time-series-sql/sample/fill/
  - /dbms-9.0/time-series-sql/sample/fill/
---

| 状況 | 候補 | 注意点 |
|---|---|---|
| データをまったく収集できなかった | NULL | 実測値 0 と区別する |
| 運転状態を維持する | PREV | 有効時間の上限が必要 |
| 連続的な物理量 | LINEAR | 補間が妥当な区間に限定する |
| 測定がある行だけを分析する | 空のバケットを省略する | 機器ごとに行数が異なる場合がある |

{{< dbms_since "v9.0.0" >}}

センサーの停止やネットワーク切断があると、その時間帯のバケットには観測がありません。SAMPLE BY だけでは空のバケットが**結果から消える**ため、チャートの線が途切れたり、データがなかった事実そのものが分からなくなったりします。FILL は空のバケットをどの値で出力するかを指定します。実際の観測の集計値が NULL のバケットと、観測そのものがないバケットは区別されます。

| 方針 | 空のバケットの扱い |
|---|---|
| 省略または NONE | 行を出力しない |
| NULL | NULL で出力する |
| 定数 | 集計出力の型で検査した値を使う |
| PREV MAX AGE 2s | 元の観測バケットから 2 秒以内なら直前値を使う |
| LINEAR MAX GAP 3s | 前後の観測バケット間隔が 3 秒以内なら線形補間する |

指定した規則が 1 つならすべての集計列に適用されます。複数指定するときは集計列の順に合わせます。`AVG(VALUE), COUNT(*)` に `FILL(NULL,0)` を指定すると、空の区間の平均は NULL、件数は 0 です。時刻と機器名は規則の数に含めません。`NONE` はほかの規則と併用できません。

### 3 つの欠測を 6 通りに表示する {#six-ways-to-display-three-missing-readings}

`TS13_FILL` の A は 0 秒に 20、2 秒に 24、5 秒に 30 を送信しました。0 秒から 6 秒直前までを 1 秒間隔で表示し、元の測定が **ない** 1、3、4 秒だけを比べます。

| 方針 | 1 秒 | 3 秒 | 4 秒 | 総行数 |
|---|---:|---:|---:|---:|
| [NONE](#example-1) | 行なし | 行なし | 行なし | 3 |
| [NULL](#example-2) | NULL | NULL | NULL | 6 |
| [定数 0](#example-3) | 0 | 0 | 0 | 6 |
| [PREV MAX AGE 2s](#example-4) | 20 | 24 | 24 | 6 |
| [PREV MAX AGE 1s](#example-5) | 20 | 24 | NULL | 6 |
| [LINEAR MAX GAP 4s](#example-6) | 22 | 26 | 28 | 6 |

`PREV` の有効時間は **直前の実測バケット** から計算します。3 秒を埋めても 4 秒の基準は 2 秒です。`LINEAR` は **両側の実測バケットの間隔全体** を比較します。どちらも上限と等しい場合は許可されます。

`PREV` には `MAX AGE`、`LINEAR` には `MAX GAP` が必要です。期間を省くと `ERR-02369`、0 や月・年のように固定期間として使えない単位を指定すると `ERR-02370` になります。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYS の BNF](/ja/dbms/sql/syntax/sample-fill-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [空のバケットを省略する](#example-1) | 正常終了 |
| 2 | [空のバケットを NULL で表す](#example-2) | 正常終了 |
| 3 | [空のバケットを 0 で埋める](#example-3) | 正常終了 |
| 4 | [実測値を最大 2 秒間引き継ぐ](#example-4) | 正常終了 |
| 5 | [補完で有効期間が延長されないことを確認](#example-5) | 正常終了 |
| 6 | [バケットの集計値の間を線形補間する](#example-6) | 正常終了 |
| 7 | [集計列ごとに補完規則を指定する](#example-7) | 正常終了 |
| 8 | [PREV の MAX AGE を省略した場合](#example-8) | エラーの確認 |
| 9 | [LINEAR の最大間隔に 0 を指定した場合](#example-9) | エラーの確認 |

## 1. 空のバケットを省略する {#example-1}

`FILL(NONE)` は FILL の省略と同じで、観測のある 0、2、5 秒の 3 行だけを返します。1、3、4 秒には行が作られないため、結果だけでは未観測なのか照会範囲外なのかを区別できません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NONE)
) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. 空のバケットを NULL で表す {#example-2}

`FILL(NULL)` は空のバケットも行として作り、値を NULL にします。6 行すべてが返ります。1、3、4 秒に測定がなかったことが分かるため、欠測区間を確認する場合に適しています。値を推測せず、バケットの集合を埋める方法です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL)
) s ORDER BY NAME,B;
```

結果は **6 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | NULL |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |


## 3. 空のバケットを 0 で埋める {#example-3}

`FILL(0)` は空のバケットを 0 で埋めます。件数や発生量のように「なければ 0」が妥当な値に適しています。温度や圧力に使うと、実際に 0 を測定した区間と区別できません。この例で表示された 6 個の値の平均は `74 ÷ 6` で、観測 3 件の平均 `74 ÷ 3` とは異なります。負の測定値だけなら、0 で埋めると逆に平均が高くなることもあります。定数は集計結果の型に対して検査されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(0)
) s ORDER BY NAME,B;
```

結果は **6 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 0 |
| A | 2 | 24 |
| A | 3 | 0 |
| A | 4 | 0 |
| A | 5 | 30 |


## 4. 実測値を最大 2 秒間引き継ぐ {#example-4}

`FILL(PREV MAX AGE 2s)` は直前の観測値を最大 2 秒先まで引き継ぎます。1 秒では 0 秒の 20、3 秒と 4 秒では 2 秒の 24 を引き継ぎます。4 秒は実測バケットの 2 秒からちょうど 2 秒後ですが、**境界を含む** ので補完されます。バルブの状態のように次の変化まで値が維持される信号に適しています。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 2s)
) s ORDER BY NAME,B;
```

結果は **6 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | 24 |
| A | 5 | 30 |


## 5. 補完で有効期間が延長されないことを確認 {#example-5}

最大経過時間を 1 秒にすると、4 秒は NULL になります。3 秒は 2 秒の値 24 で埋まりますが、その**埋めた値は新しい基準点になりません**。4 秒の経過時間は 3 秒ではなく元の観測バケットの 2 秒から測り、2 秒になるため `MAX AGE 1s` を超えます。この規則により、PREV が無期限に連鎖することはありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV MAX AGE 1s)
) s ORDER BY NAME,B;
```

結果は **6 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 20 |
| A | 2 | 24 |
| A | 3 | 24 |
| A | 4 | NULL |
| A | 5 | 30 |


## 6. バケットの集計値の間を線形補間する {#example-6}

`FILL(LINEAR MAX GAP 4s)` は前後の観測バケットを直線で結び、中間の値を計算します。1 秒は 20 と 24 の中間の 22、3 秒と 4 秒は 24 から 30 への直線上の 26、28 になります。2 秒と 5 秒の間隔は 3 秒で、MAX GAP の 4 秒以内なので補間できます。実測値と計算値を区別するには、[SOURCE と PROVENANCE](/ja/dbms/query/provenance/)を併用してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は **6 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |


## 7. 集計列ごとに補完規則を指定する {#example-7}

`AVG(VALUE), COUNT(*)` に `FILL(NULL,0)` を指定すると、集計出力の順序で対応します。空のバケットの平均は NULL、件数は 0 です。観測がなければ平均は不明ですが、件数は 0 と判断できるためです。方針の個数に時刻列と系列キーは含めません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/07.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/07.json)

```sql
SELECT CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V,N FROM (
 SELECT TIME AS B,AVG(VALUE) AS V,COUNT(*) AS N FROM TS13_FILL
 WHERE NAME='A' SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(NULL,0)
) s ORDER BY B;
```

結果は **6 行** です。

| BUCKET | V | N |
| --- | --- | --- |
| 0 | 20 | 1 |
| 1 | NULL | 0 |
| 2 | 24 | 1 |
| 3 | NULL | 0 |
| 4 | NULL | 0 |
| 5 | 30 | 1 |


## 8. PREV の MAX AGE を省略した場合 {#example-8}

PREV には `MAX AGE` の期間を必ず指定します。省略すると、いつまで保持してよいか決められずエラーになります。無期限に直前値を保持する既定値はありません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/08.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(PREV)
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2369 - Specify a duration in the FILL policy, for example FILL(PREV MAX AGE 2s).
```


## 9. LINEAR の最大間隔に 0 を指定した場合 {#example-9}

MAX GAP は 0 より大きい値が必要です。0 では補間を許可する区間がなく、指定は拒否されます。 `2s` や `1m30s` のような正の固定期間を使ってください。月と年は長さが一定でないため使えません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/fill/09.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/fill/09.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 0s)
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
