---
type: dbms-v2
toc: true
title: 生産ラインの温度変化を求める
weight: 20
description: 現在の温度だけでは急変したか判断しにくいため、モーターごとに直前の測定値を引いて変化量を求めます。
nextstep: cookbook/spike
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

空の実習用 DB で[モーターの準備 SQL](/assets/dbms-v2/cookbook/motors-setup.sql) を一度実行します。`EDGE_MOTOR` に M1 の温度 3 件（25、27、36°C）と M2 の 2 件（80、85°C）が入ります。同じテーブルを使う別の実習では再入力しません。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/temperature-delta.sql)

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
FROM EDGE_MOTOR ORDER BY name, time;
```

## 結果の解釈 {#reading-the-result}

| モーター | 測定時刻 | 温度 | 変化量 |
|---|---|---:|---:|
| M1 | 10:00:00 | 25 | NULL |
| M1 | 10:00:10 | 27 | +2 |
| M1 | 10:00:20 | 36 | +9 |
| M2 | 10:00:04 | 80 | NULL |
| M2 | 10:00:14 | 85 | +5 |

M1 の 27°C から引く値は M1 の 25°C です。モーター別に分けないと、4 秒に記録された別のモーターの 80°C が直前の値として混ざります。

## 自分のデータに適用するには {#apply-this-to-your-data}

各モーターの先頭行には前の値がないので、変化量は NULL です。照会区間直前の値も必要な場合は、内側の検索範囲を広げ、外側で表示期間を絞ります。

[LAG の結果を算術式に使う](/ja/dbms-v2/sql/syntax/window-function-over-syntax/#window-expressions)

このデータを使う実習をすべて終えてから[モーターテーブルを削除](/assets/dbms-v2/cookbook/motors-cleanup.sql)してください。
