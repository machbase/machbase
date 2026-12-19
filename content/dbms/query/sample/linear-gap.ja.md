---
type: dbms
title: LINEAR · 補間できる間隔の制限
weight: 30
toc: true
description: 連続信号の短い欠測を推定し、センサーの停止区間に長い直線が引かれないようにします。
aliases:
  - /dbms/time-series-sql/sample/linear-gap/
  - /dbms-9.0/time-series-sql/sample/linear-gap/
---

{{< dbms_since "v9.0.0" >}}

たとえば機器 A の 1 秒集計値が 0 秒に 20、2 秒に 24、5 秒に 30 だった場合、測定がない 1、3、4 秒には何を表示すればよいでしょうか。`LINEAR` は **観測がある 2 つのバケットの間** を直線で結びます。長い収集中断まで埋めないよう、`MAX GAP` で両端の間隔を制限します。

| 空の区間 | 計算に使うバケット | 間隔 | 上限 2 秒 | 上限 3 秒以上 |
|---|---|---:|---:|---:|
| 1 秒 | 0 秒、2 秒 | 2 秒 | 22 | 22 |
| 3 秒 | 2 秒、5 秒 | 3 秒 | NULL | 26 |
| 4 秒 | 2 秒、5 秒 | 3 秒 | NULL | 28 |

3 秒のバケットは直前の実測から 1 秒しか離れていませんが、両端の間隔は 3 秒です。そのため `MAX GAP 2s` では補完されません。上限がちょうど 3 秒なら `24 + (30 − 24) × (3 − 2) ÷ (5 − 2) = 26` が表示されます。

1 区間に複数の観測がある場合、`LINEAR` は集計後の値で計算します。アラーム発生時刻の前後の **元の測定値** を探して計算するには [INTERPOLATE JOIN](/ja/dbms/query/joins/interpolate/) を使います。

片側の端点がない場合や端点が NULL の場合は補間せず、両端の外側へ外挿もしません（例 5）。実際の観測があって値が NULL のバケットは、空のバケットとして上書きしません（例 6）。未測定と NULL の測定結果を区別して保持します。NULL の例では、NULL 測定値を許可する LOG テーブル TS13_NULL を使います。

数値と数値配列を補間できます。整数と浮動小数点数は DOUBLE 系の型に変換します。DECIMAL は整数部の桁数を保持し、小数部の桁数を拡張します。

`MAX GAP` には `ns`、`us`、`ms`、`s`、`m`、`h`、`d`、`w` と複合期間を使用できます。長さが一定しない `mo` と `y` は使えません（例 8）。LINEAR の系列キーは、暗黙のグループキーを含めて最大 1 つです。

以下の A の観測は 0、2、5 秒の 20、24、30 で、出力バケットは 0〜5 秒です。

句の順序と引数の制約は、[SAMPLE、FILL、ALIGN、EXPECT KEYS の BNF](/ja/dbms/sql/syntax/sample-fill-syntax/)を参照してください。

[共通の準備と後片付け](/ja/dbms/query/#exercise-setup)を確認し、`setup.sql` を実行してから以下の SQL を試してください。

## 例を選ぶ {#choose-an-example}

| 番号 | 目的 | 実行 |
| --- | --- | --- |
| 1 | [端点間の間隔が 3 秒までなら許可する](#example-1) | 正常終了 |
| 2 | [最大間隔の境界を含める](#example-2) | 正常終了 |
| 3 | [許容間隔を超える区間は NULL にする](#example-3) | 正常終了 |
| 4 | [補間が必要なすべての区間が上限を超える場合](#example-4) | 正常終了 |
| 5 | [両端の外側には外挿しない](#example-5) | 正常終了 |
| 6 | [実測の NULL を上書きしない](#example-6) | 正常終了 |
| 7 | [LINEAR の MAX GAP を省略した場合](#example-7) | エラーの確認 |
| 8 | [固定期間に月を指定できない理由](#example-8) | エラーの確認 |

## 1. 端点間の間隔が 3 秒までなら許可する {#example-1}

`MAX GAP 4s` は両方の間隔を許可します。0 秒と 2 秒の間隔 2 秒では 1 秒が 22、2 秒と 5 秒の間隔 3 秒では 3 秒が 26、4 秒が 28 になり、6 行すべてが埋まります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/01.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/01.json)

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


## 2. 最大間隔の境界を含める {#example-2}

`MAX GAP 3s` は 2 秒と 5 秒の間隔 3 秒と**ちょうど同じ**です。上限を含むため結果は例 1 と同じになります。境界値の扱いを確認する基準として使えます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/02.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/02.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 3s)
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


## 3. 許容間隔を超える区間は NULL にする {#example-3}

`MAX GAP 2s` に縮めると 3 秒と 4 秒が NULL になります。2 秒と 5 秒の間隔全体が 3 秒で、上限を超えるためです。

3 秒のバケットは 2 秒の測定からわずか 1 秒の位置ですが NULL です。ここで `MAX GAP` が判定するのは **実測バケット 2 点の間隔全体** です。出力点までの距離では判定しません。一方、0 秒から 2 秒の間隔は上限内なので、1 秒には 22 が残ります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/03.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/03.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 2s)
) s ORDER BY NAME,B;
```

結果は **6 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | NULL |
| A | 4 | NULL |
| A | 5 | 30 |


## 4. 補間が必要なすべての区間が上限を超える場合 {#example-4}

実測バケットの間隔は 2 秒と 3 秒で、どちらも `MAX GAP 1s` を超えます。したがって補間される行はありません。観測がある 0、2、5 秒だけに値が入り、残りは NULL です。`MAX GAP` を収集周期より短くすると、実質的に `FILL(NULL)` と同じ結果になることがあります。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/04.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/04.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1s)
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


## 5. 両端の外側には外挿しない {#example-5}

出力範囲を −1 秒から 6 秒までに広げました。−1 秒には左端、6 秒には右端がないため、どちらも NULL です。LINEAR が埋めるのは観測 **間** だけです。外側に直線を延ばさないので、最終測定後の予測が必要な場合は別途計算してください。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/05.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/05.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729199000000000) TO FROM_TIMESTAMP(1798729207000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は **8 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| A | -1 | NULL |
| A | 0 | 20 |
| A | 1 | 22 |
| A | 2 | 24 |
| A | 3 | 26 |
| A | 4 | 28 |
| A | 5 | 30 |
| A | 6 | NULL |


## 6. 実測の NULL を上書きしない {#example-6}

TS13_NULL の 0 秒には観測がありますが、値は NULL です。この NULL を補間値で置き換えず、保持します。1 秒も左端点が NULL なので補間できず NULL になります。NULL の端点を飛び越えて、さらに遠い観測を探すことはありません。3 秒と 4 秒は 2 秒（24）と 5 秒（30）の間で、26 と 28 に補間されます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/06.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/06.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_NULL TIMESTAMP(TIME)
WHERE NAME='N'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 4s)
) s ORDER BY NAME,B;
```

結果は **6 行** です。

| NAME | BUCKET | V |
| --- | --- | --- |
| N | 0 | NULL |
| N | 1 | NULL |
| N | 2 | 24 |
| N | 3 | 26 |
| N | 4 | 28 |
| N | 5 | 30 |


## 7. LINEAR の MAX GAP を省略した場合 {#example-7}

`FILL(LINEAR)` のように MAX GAP を省略するとエラーになります。無制限に補間する既定値はなく、セッション設定で代用される値もないため、毎回明示してください。この制約により、長時間の欠測区間が意図せず補間されることを防ぎます。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/07.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/07.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR)
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2369 - Specify a duration in the FILL policy, for example FILL(LINEAR MAX GAP 2s).
```


## 8. 固定期間に月を指定できない理由 {#example-8}

MAX GAP には固定長の期間が必要なので月単位は使えません。同じ `1mo` でも月によって 28〜31 日になるためです。 `30d` のような固定期間を指定してください。SAMPLE BY の間隔は mo を受け付けますが、MAX GAP は受け付けません。

[SQL をダウンロード](/assets/dbms-9.0/time-series-sql/sample/linear-gap/08.sql) · [全結果 JSON](/assets/dbms/ja/9.0/time-series-sql/sample/linear-gap/08.json)

```sql
SELECT NAME,CAST((TO_TIMESTAMP(B)-1798729200000000000)/1000000000 AS LONG) AS BUCKET,V FROM (
SELECT NAME,TIME AS B,AVG(VALUE) AS V FROM TS13_FILL
WHERE NAME='A'
SAMPLE BY 1s FROM FROM_TIMESTAMP(1798729200000000000) TO FROM_TIMESTAMP(1798729206000000000) FILL(LINEAR MAX GAP 1mo)
) s ORDER BY NAME,B;
```

この SQL はエラーを確認する例です。次の診断が返ります。

```text
2370 - FILL(LINEAR MAX GAP) requires a positive fixed duration, such as 2s or 1m30s.
```
