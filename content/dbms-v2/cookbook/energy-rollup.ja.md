---
type: dbms-v2
toc: true
title: 繰り返し照会する電力統計を ROLLUP で管理する
weight: 140
description: 1 分おきに観測する電力を監視画面で 2 分単位に繰り返し照会します。元の観測値を保持し、区間統計を利用します。
nextstep: cookbook/building
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "rollup" >}}

上図は区間によって件数が異なる例です。以下では各区間が 2 件ずつの単純な場合から確認します。

## 入力データと実行条件 {#inputs-and-prerequisites}

[電力の準備 SQL](/assets/dbms-v2/cookbook/energy-setup.sql) を一度実行します。`EDGE_POWER` には 10 時から 1 分ごとに LINE1 の平均電力 10、16、12、14 kW が入ります。表示時刻は各 1 分間の開始時刻です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/energy-rollup.sql)

```sql
CREATE ROLLUP EDGE_RU ON EDGE_POWER(value) INTERVAL 1 MIN;
ALTER ROLLUP EDGE_RU FORCE;
SELECT name, ROLLUP('min', 2, time) AS bucket, COUNT(value) AS n,
       AVG(value) AS mean_kw
FROM EDGE_POWER
GROUP BY name, bucket
ORDER BY name, bucket;
```

## 結果の解釈 {#reading-the-result}

| 区間の開始 | 有効な電力値の件数 | 平均（kW） |
|---|---:|---:|
| 10:00 | 2 | 13 |
| 10:02 | 2 | 13 |

`COUNT(value)` は NULL を除きます。ここでは 4 件とも電力値があります。10 時と 10 時 1 分の 10 と 16 の平均は 13、次の 12 と 14 の平均も 13 です。平均が同じでもピークは異なるので、ピークを調べる場合は最大値の統計や原本も確認します。

## 自分のデータに適用するには {#apply-this-to-your-data}

結果がまだなければ、集計の進捗を確認します。後片付けでは[先に `EDGE_RU` を削除](/assets/dbms-v2/cookbook/rollup-cleanup.sql)し、その後で元の `EDGE_POWER` を削除します。

[ROLLUP の照会](/ja/dbms-v2/tables/rollup/query-syntax-rollup/)

同じデータを使う実習を終えてから[電力テーブルを削除](/assets/dbms-v2/cookbook/energy-cleanup.sql)してください。
