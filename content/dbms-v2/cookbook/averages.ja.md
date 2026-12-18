---
type: dbms-v2
toc: true
title: 2 点移動平均で温度の変化を滑らかに表示する
weight: 40
description: モーター M1 の温度が急上昇したときに、直近 2 点の平均値を並べて表示します。
nextstep: cookbook/before-stop
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

空の実習用 DB で[モーターの準備 SQL](/assets/dbms-v2/cookbook/motors-setup.sql) を一度実行します。`EDGE_MOTOR` に M1 の温度 3 件（25、27、36°C）と M2 の 2 件（80、85°C）が入ります。同じテーブルを使う別の実習では再入力しません。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/averages.sql)

```sql
SELECT name, time, value,
       AVG(value) OVER (
           PARTITION BY name ORDER BY time
           ROWS BETWEEN 1 PRECEDING AND CURRENT ROW
       ) AS moving_avg
FROM EDGE_MOTOR
WHERE name = 'M1' ORDER BY time;
```

## 結果の解釈 {#reading-the-result}

| 時刻 | 実測値 | 平均に使った値 | 移動平均 |
|---|---:|---|---:|
| 10:00:00 | 25 | 25 | 25 |
| 10:00:10 | 27 | 25, 27 | 26 |
| 10:00:20 | 36 | 27, 36 | 31.5 |

先頭行には直前の行がないので、1 件だけを使います。3 行目では最初の 25 が計算範囲から外れます。

## 自分のデータに適用するには {#apply-this-to-your-data}

移動平均では瞬間的な上昇が小さく見えることがあります。アラームの分析では元データも確認し、一定の時間幅の観測を使う場合は WINDOW JOIN を検討します。

[ROWS フレームの調整](/ja/dbms-v2/query/rows/)

このデータを使う実習をすべて終えてから[モーターテーブルを削除](/assets/dbms-v2/cookbook/motors-cleanup.sql)してください。
