---
type: dbms
title: ALIGN TO · 区間の開始点とタイムゾーン
weight: 50
toc: true
description: 最初の観測時刻を基準にするか、暦の区切りに合わせるかを選びます。
aliases:
  - /dbms/time-series-sql/sample/alignment/
  - /dbms-9.0/time-series-sql/sample/alignment/
---

午前 9 時 2 分に収集が始まった場合、5 分間隔の最初の区間は 9 時ちょうどからでも 9 時 2 分からでも開始できます。複数の機器を同じ時刻で比較するには、タイムゾーンと整列基準をそろえます。

{{< dbms_since "v9.0.0" >}}

日別集計では、まず **1 日がいつ始まるか** を決めます。ソウルの午前 0 時とバンコクの午前 0 時は同じ瞬間ではありません。どちらを基準にするかで同じデータでも集計結果が変わります。`ALIGN TO` はこのバケットの起点を決めます。

既定の `CALENDAR` は **セッションの UTC オフセット** を使います。接続するクライアントの設定によって結果が変わる場合があります。実行環境によらず境界をそろえるには、`ALIGN TO CALENDAR TIME ZONE 'UTC'` のように地域を **明示** してください。特にバッチ集計やレポートでは明示しておくと確実です。

`SAMPLE BY` の `TIME ZONE` が変えるのは **バケットの境界だけ** です。`WHERE` の日付文字列の解釈や、DATETIME の表示タイムゾーンは変わりません。

最初の 3 例のモーターの観測は、**ソウルの 2027 年 1 月 1 日 0 時** から 50 秒間に収まります。同じ 18 行がどの日付で集計されるかを比較してください。

| 境界の基準 | 観測が属する現地の日付 | その日の開始を UTC で表示 |
|---|---|---|
| [UTC](#example-1) | 2026-12-31 | 2026-12-31 00:00 |
| [ソウル](#example-2) | 2027-01-01 | 2026-12-31 15:00 |
| [バンコク](#example-3) | 2026-12-31 | 2026-12-30 17:00 |

3 つのクエリはいずれも 18 件です。ソウル基準では元日ですが、バンコク基準ではまだ前日です。

ソウルの午前 0 時は UTC では前日の 15 時、バンコクの午前 0 時は前日の 17 時です。そのため **日別** の集計結果は地域で変わります。一方、両地域の時差は整数時間なので **1 時間** のバケットの境界は一致することがあります。ほかの地域を比較するときは、時差が集計間隔の整数倍かを確認してください。

整列方法は 3 つあります。

| 指定 | バケットの原点 |
|---|---|
| `ALIGN TO CALENDAR TIME ZONE '地域名'` | その地域の暦の区切り（午前 0 時、毎正時など） |
| `... WITH OFFSET '00:30'` | 暦境界を 30 分移動 |
| `ALIGN TO FIRST OBSERVATION` | **系列ごと**の最小観測時刻 |

`FIRST OBSERVATION` では系列ごとに起点が異なるので、バケットの時刻がずれます（例 6）。複数の設備を共通の時間軸で比較するには `CALENDAR` を使ってください。`FIRST OBSERVATION` の基準は `WHERE` を通過した観測のうち最も早い時刻です。明示的な `FROM`、`TO` との併用はできません。

`CALENDAR` で `FROM` を明示すると、その時刻が **出力開始時刻とバケットの起点** になります（例 7）。暦の区切りとは異なる起点が必要な場合に使います。

現地の暦の 1 日は常に 24 時間とは限りません。ベルリンでは 2024 年 3 月 31 日の午前 0 時から翌日の午前 0 時までは 23 時間、10 月 27 日は 25 時間です（[例 8](#example-8)、[例 9](#example-9)）。各結果の 2 番目のバケットから次のバケットまでの時間差をナノ秒で求め、`3,600,000,000,000` で割ると実際の時間数が分かります。`MAX AGE` と `MAX GAP` の `1d` は 24 時間固定なので、現地の暦の 1 日と区別してください。

`TIME ZONE` には製品が収録している IANA 地域名を指定します。例では `Asia/Seoul`、`Asia/Bangkok`、`Europe/Berlin`、`UTC` を使います。`'+09:00'` のような数値オフセットは地域名ではなく、夏時間の情報を持たないため使えません（例 10）。境界を少しずらすには `WITH OFFSET` を使用します。

以下の 1 日バケットの例では結果を絶対時刻のナノ秒値で表示します。値の差から各地域の午前 0 時の境界を確認できます。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYS の BNF](/ja/dbms/sql/syntax/sample-fill-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [UTC の午前 0 時](#example-1) | 正常終了 |
| 2 | [ソウルの午前 0 時](#example-2) | 正常終了 |
| 3 | [バンコクの午前 0 時](#example-3) | 正常終了 |
| 4 | [OFFSET で午前 0 時の境界を 30 分移動](#example-4) | 正常終了 |
| 5 | [暦に合わせて共通の 2 秒バケットを作る](#example-5) | 正常終了 |
| 6 | [各系列の最初の測定から 2 秒ごとに区切る](#example-6) | 正常終了 |
| 7 | [FROM で 1 秒時点を起点に 2 秒ごとに区切る](#example-7) | 正常終了 |
| 8 | [夏時間の開始による 23 時間の日](#example-8) | 正常終了 |
| 9 | [夏時間の終了による 25 時間の日](#example-9) | 正常終了 |
| 10 | [TIME ZONE に数値オフセットを指定した場合](#example-10) | エラーの確認 |
| 11 | [OFFSET に無効な時刻を指定した場合](#example-11) | エラーの確認 |

## 1. UTC の午前 0 時 {#example-1}

`TIME ZONE 'UTC'` で 1 日のバケットを作ると、境界は UTC の午前 0 時です。実習の基準時刻 2027-01-01 00:00 +09:00 は UTC では 2026-12-31 15:00 です。したがってバケットの開始は 2026-12-31 00:00 UTC に当たる `1798675200000000000` です。観測 18 件はすべてこの 1 日に入ります。以降の例とこの値を比較してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/01.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY BUCKET;
```

結果は **1 行** です。

| BUCKET_NS | N |
| --- | --- |
| 1798675200000000000 | 18 |


## 2. ソウルの午前 0 時 {#example-2}

`Asia/Seoul` に変更すると、バケットの開始は `1798729200000000000` です。例 1 より 15 時間遅く、基準時刻と一致します。同じデータでも 1 日の起点が変わります。地域ごとに日別集計の結果が変わる理由です。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/02.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul'
) s ORDER BY BUCKET;
```

結果は **1 行** です。

| BUCKET_NS | N |
| --- | --- |
| 1798729200000000000 | 18 |


## 3. バンコクの午前 0 時 {#example-3}

`Asia/Bangkok`（UTC+7）の午前 0 時の境界は `1798650000000000000` です。バンコクの午前 0 時はソウルより 2 時間遅く来るため、基準時刻が含まれる日はソウル基準より 22 時間前から始まっています。レポートの 1 日をどの地域で区切るか、あらかじめ関係者と決めてください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/03.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR
 WHERE NAME='edu27_main' SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Bangkok'
) s ORDER BY BUCKET;
```

結果は **1 行** です。

| BUCKET_NS | N |
| --- | --- |
| 1798650000000000000 | 18 |


## 4. OFFSET で午前 0 時の境界を 30 分移動 {#example-4}

`WITH OFFSET '00:30'` はソウルの午前 0 時の境界を 30 分遅らせます。1 日の境界が 00:30 になると、基準時刻 00:00 は **前日の 00:30 に始まったバケット** に入ります。そのため開始は例 2 より 23 時間 30 分早い `1798644600000000000` です。交代勤務が 00:30 に始まる工場のように、業務上の 1 日の区切りが午前 0 時と異なる場合に使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/04.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_MOTOR WHERE NAME='edu27_main'
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Asia/Seoul' WITH OFFSET '00:30'
) s ORDER BY BUCKET;
```

結果は **1 行** です。

| BUCKET_NS | N |
| --- | --- |
| 1798644600000000000 | 18 |


## 5. 暦に合わせて共通の 2 秒バケットを作る {#example-5}

A と B を一緒に 2 秒バケットで集計しています。`CALENDAR` に合わせるので両系列が **共通の境界**（0、2、4 秒）を使います。A は 0、2、4 秒に 20、24、30、B は 0、4 秒に 10、16 です。バケット時刻が一致するので 2 台の値を同じ行に置いて比較できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **5 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 0 | 10 |
| B | 4 | 16 |


## 6. 各系列の最初の測定から 2 秒ごとに区切る {#example-6}

`ALIGN TO FIRST OBSERVATION` に変えると結果が変わります。A の最初の観測は 0 秒で、バケットは例 5 と同じ 0、2、4 秒です。B の最初の観測は 1 秒なので、バケットは**1 秒と 3 秒**になります。

系列ごとに起点が違うとバケット時刻がずれ、横に並べて比較できません。複数の設備を同時に見る場合は `CALENDAR`、1 台の設備の稼働開始から区間を数える場合は `FIRST OBSERVATION` を使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 2s   ALIGN TO FIRST OBSERVATION
) s ORDER BY NAME,B;
```

結果は **5 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |
| B | 1 | 10 |
| B | 3 | 16 |


## 7. FROM で 1 秒時点を起点に 2 秒ごとに区切る {#example-7}

FROM を 1 秒にすると、原点が 1 秒となり `[1,3)`、`[3,5)`、`[5,7)` に分かれます。 `[1,3)` には 2 秒の観測が入り 24、`[3,5)` は空で NULL、`[5,7)` は 5 秒の 30 になります。0 秒の観測は原点より前なので出力されません。暦境界とは異なる原点が必要な場合は、このように FROM で直接指定できます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/07.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s FROM FROM_TIMESTAMP(1798729201000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(NULL) ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 1 | 24 |
| A | 3 | NULL |
| A | 5 | 30 |


## 8. 夏時間の開始による 23 時間の日 {#example-8}

`Europe/Berlin` の春の夏時間切り替えです。バケットの開始値の差を計算すると最初の 1 日は 86,400 秒（24 時間）、次は 82,800 秒、つまり **23 時間** です。時計を 1 時間進めるので 1 日が短くなります。日別の計算で分母を一律 24 時間とすると、この日に誤差が出ます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/08.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/08.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1711670400000000000) AND TIME<FROM_TIMESTAMP(1712016000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

結果は **3 行** です。

| BUCKET_NS | N |
| --- | --- |
| 1711753200000000000 | 1 |
| 1711839600000000000 | 1 |
| 1711922400000000000 | 1 |


## 9. 夏時間の終了による 25 時間の日 {#example-9}

秋の切り替えでは 90,000 秒、つまり **25 時間** の日が現れます。時計を 1 時間戻すので同じ時刻を 2 回通るためです。暦を基準に集計するときは `ALIGN TO CALENDAR` を使い、正確に 24 時間ごとに区切る場合は固定の期間を使う方法を選びます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/09.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/09.json)

```sql
SELECT TO_TIMESTAMP(BUCKET) AS BUCKET_NS,N FROM (
 SELECT TIME AS BUCKET,COUNT(*) AS N FROM TS13_CAL TIMESTAMP(TIME)
 WHERE TIME>=FROM_TIMESTAMP(1729814400000000000) AND TIME<FROM_TIMESTAMP(1730160000000000000)
 SAMPLE BY 1d ALIGN TO CALENDAR TIME ZONE 'Europe/Berlin'
) s ORDER BY BUCKET;
```

結果は **3 行** です。

| BUCKET_NS | N |
| --- | --- |
| 1729893600000000000 | 1 |
| 1729980000000000000 | 1 |
| 1730070000000000000 | 1 |


## 10. TIME ZONE に数値オフセットを指定した場合 {#example-10}

`'+09:00'` は地域名ではなく数値オフセットなので拒否されます。夏時間の切り替え情報がなく、暦境界を決める指定には使えません。 `'Asia/Seoul'` のような IANA 地域名、または `'UTC'` を使ってください。境界を一定量動かすには WITH OFFSET を指定します。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/10.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/10.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE '+09:00'
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2229 - Invalid argument value for function (TIME ZONE).
```


## 11. OFFSET に無効な時刻を指定した場合 {#example-11}

`WITH OFFSET` には有効な時刻を `HH:MI` で指定します。25 時は無効です。境界を 30 分遅らせるには [例 4](#example-4) のように `00:30` を使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/alignment/11.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/alignment/11.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR WITH OFFSET '25:00'
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2229 - Invalid argument value for function (SAMPLE WITH OFFSET).
```
