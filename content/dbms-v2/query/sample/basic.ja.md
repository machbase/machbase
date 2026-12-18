---
type: dbms-v2
title: SAMPLE BY · 区間ごとの観測の集計
weight: 10
toc: true
original: /ja/dbms/time-series-sql/sample/basic/
description: 1 時間分の元データを 5 分ごとの統計に変換し、各結果がどの区間を表すかを確認します。
---

5 分間に入ったすべての値を平均すると、1 つの統計値になります。[元データから一部の点を選ぶ方法](/ja/dbms-v2/query/subsample/)と比較し、画面で必要な意味に応じて最新値、最大値、平均のいずれかを選びます。

{{< dbms_since "v9.0.0" >}}

機器ごとに値をまとめ、`AVG`、`MIN`、`MAX`、`SUM`、`COUNT` から必要な集計を選びます。区間の始点を含み終点を除くので、終点ちょうどの観測は次の区間に入ります。集計結果に表示される時刻は **区間の開始時刻** です。

[共通実習](/ja/dbms-v2/query/#exercise-setup)の `TS13_FILL` で、機器 A は 0 秒に 20、2 秒に 24、5 秒に 30 を送信しました。[例 3](#example-3) のように 2 秒単位でまとめると次のようになります。

| 集計する区間 | 測定時刻 | 表示時刻 | 平均 |
|---|---|---|---:|
| 0 秒以上 2 秒未満 | 0 秒 | 0 秒 | 20 |
| 2 秒以上 4 秒未満 | 2 秒 | 2 秒 | 24 |
| 4 秒以上 6 秒未満 | 5 秒 | 4 秒 | 30 |

最後の行の時刻だけを見て、センサーが 4 秒時点に送信したと判断しないでください。実際の測定時刻を残すには[元の行の選択](/ja/dbms-v2/query/subsample/)を参照します。同じバケットに複数の機器が値を送っても、`NAME` を集計しないキーとして含めると機器別に分かれます。

## 間隔 {#interval}

間隔は正の数と単位 1 つを空白なしで記述します。単位には `ns`、`us`、`ms`、`s`、`m`、`h`、`d`、`w`、`mo`、`y` を使います。`15m` は 15 分、`1mo` は暦上の 1 か月です。`SAMPLE BY` の間隔と [FILL の上限期間](/ja/dbms-v2/query/sample/fill/)では役割と指定可能な単位が異なります。

TAG の既定の時間軸は BASETIME です。LOG と派生入力では `TIMESTAMP(TM)` で DATETIME の軸を指定します。WHERE は集計前、FILL は集計後に適用します。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYS の BNF](/ja/dbms-v2/sql/syntax/sample-fill-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms-v2/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [観測があるバケットだけを返す](#example-1) | 正常終了 |
| 2 | [COUNT でバケット内の観測数を求める](#example-2) | 正常終了 |
| 3 | [2 秒バケットで集計する](#example-3) | 正常終了 |
| 4 | [全観測を 1 つの 10 秒バケットにまとめる](#example-4) | 正常終了 |
| 5 | [バケットごとの合計を求める](#example-5) | 正常終了 |
| 6 | [機器ごとにバケットを分ける](#example-6) | 正常終了 |
| 7 | [間隔に 0 を指定した場合のエラー](#example-7) | エラーの確認 |
| 8 | [数値と単位の間に空白を入れた場合のエラー](#example-8) | エラーの確認 |

## 1. 観測があるバケットだけを返す {#example-1}

1 秒間隔なので、観測がある 0、2、5 秒のバケットだけが 3 行返ります。FILL を指定していないため、観測のない 1、3、4 秒のバケットには行が作られません。各バケットに観測が 1 件しかないため AVG は元の実測値と一致します。空の区間も 0 や直前の値で埋めるには [FILL](/ja/dbms-v2/query/sample/fill/) を使います。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/01.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/01.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |


## 2. COUNT でバケット内の観測数を求める {#example-2}

同じ 1 秒バケットに COUNT を適用すると 3 つとも 1 になります。元の観測が各バケットに 1 件ずつしか入っていないということです。AVG や MAX だけでは何件に基づく集計か分からないので、標本の少ない区間を探すときは COUNT も一緒に取得してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/02.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,COUNT(*) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 1 |
| A | 2 | 1 |
| A | 5 | 1 |


## 3. 2 秒バケットで集計する {#example-3}

間隔を 2 秒にするとバケットは `[0,2)`、`[2,4)`、`[4,6)` です。5 秒の測定は `[4,6)` に入るため、BUCKET には **4** と表示されます。この 4 秒はバケットの開始時刻です。グラフの横軸に使う場合も、区間の始まりを指すことに注意してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/03.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |


## 4. 全観測を 1 つの 10 秒バケットにまとめる {#example-4}

10 秒間隔では 3 件すべてが `[0,10)` に入り、1 行になります。値は `(20 + 24 + 30) / 3 = 24.66666667` です。間隔を広げると行数は減りますが、区間内の変化は平均に混ざって見えなくなります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/04.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 10s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **1 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 24.66666667 |


## 5. バケットごとの合計を求める {#example-5}

2 秒バケットに SUM を適用しましたが、結果は例 3 の AVG と同じ 20、24、30 です。バケットごとに観測が 1 件なので合計と平均が一致します。1 つのバケットに複数の観測が入ると差が出ます。集計関数を選ぶときは、例 2 の COUNT でバケットごとの件数を先に確認してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/05.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,SUM(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 2s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **3 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 4 | 30 |


## 6. 機器ごとにバケットを分ける {#example-6}

NAME は集計対象ではなく系列キーなので、A と B のバケットは混ざりません。A は 0、2、5 秒の 3 行、B は 1、4 秒の 2 行で、合計 5 行です。系列ごとに観測があるバケットだけが返るため、A には 1 秒、B には 0 秒の行がありません。機器ごとに共通のバケット集合を用意するには、[FILL](/ja/dbms-v2/query/sample/fill/)と [EXPECT KEYS](/ja/dbms-v2/query/sampling-advanced/)を使ってください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/06.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME IN('A','B')
SAMPLE BY 1s   ALIGN TO CALENDAR TIME ZONE 'UTC'
) s ORDER BY NAME,B;
```

結果は **5 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 2 | 24 |
| A | 5 | 30 |
| B | 1 | 10 |
| B | 4 | 16 |


## 7. 間隔に 0 を指定した場合のエラー {#example-7}

間隔は 0 より大きい値が必要です。`0s` は幅がなく区間を作れないため拒否されます。エラーメッセージには、利用できる単位と指定例も表示されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/07.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 0s
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```


## 8. 数値と単位の間に空白を入れた場合のエラー {#example-8}

数値と単位は必ず続けて書きます。`1 s` のように空白を入れると 1 つの間隔として認識できません。`1s`、`15m`、`1mo` のように指定します。例 7 と同じ診断が返ります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/basic/08.sql) · [全結果 JSON](/assets/dbms-v2/ja/9.0/time-series-sql/sample/basic/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1 s
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2380 - SAMPLE BY requires a positive interval with one unit: ns, us, ms, s, m, h, d, w, mo, or y. Examples: 1ns, 1mo.
```
