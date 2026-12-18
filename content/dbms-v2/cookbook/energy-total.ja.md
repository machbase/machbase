---
type: dbms-v2
toc: true
title: 1 分平均電力から累積使用量を求める
weight: 130
description: 電力の単位は kW、電力量の単位は kWh です。1 分ごとの平均電力を電力量に換算し、累積します。
nextstep: cookbook/energy-rollup
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "meter" "写真の電力量計は積算値を表示しています。以下の実習は 1 分間の平均電力を電力量に換算する例です。" >}}

## 入力データと実行条件 {#inputs-and-prerequisites}

[電力の準備 SQL](/assets/dbms-v2/cookbook/energy-setup.sql) を一度実行します。`EDGE_POWER` には 10 時から 1 分ごとに LINE1 の平均電力 10、16、12、14 kW が入ります。表示時刻は各 1 分間の開始時刻です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/energy-total.sql)

```sql
SELECT time, value,
       SUM(value) OVER (ORDER BY time ROWS BETWEEN
           UNBOUNDED PRECEDING AND CURRENT ROW) / 60.0 AS kwh
FROM EDGE_POWER WHERE name = 'LINE1'
ORDER BY time;
```

## 結果の解釈 {#reading-the-result}

| 区間の開始 | 1 分平均電力（kW） | この区間までの累積電力量（kWh） |
|---|---:|---:|
| 10:00 | 10 | 0.1667 |
| 10:01 | 16 | 0.4333 |
| 10:02 | 12 | 0.6333 |
| 10:03 | 14 | 0.8667 |

10 時 3 分の 14 kW は 10 時 4 分直前までの 1 分平均です。最後の累積値は (10 + 16 + 12 + 14) ÷ 60 で、約 0.8667 kWh です。この例は欠けた区間がなく、各行が同じ長さの区間を表します。

## 自分のデータに適用するには {#apply-this-to-your-data}

測定間隔が異なる場合は各値に実際の区間長を時間単位で掛けます。電力量計の積算値は合算せず、検針時点間の差とメーター交換の有無を確認します。

[累積合計](/ja/dbms-v2/query/rows/)

同じデータを使う実習を終えてから[電力テーブルを削除](/assets/dbms-v2/cookbook/energy-cleanup.sql)してください。
