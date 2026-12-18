---
type: dbms-v2
toc: true
title: 変化の大きいセンサーを抽出する
weight: 30
description: 前回から温度が 5°C 以上上昇または低下した箇所を点検候補とします。しきい値は一例であり、実際のアラーム基準は機器ごとに異なります。
nextstep: cookbook/averages
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "foundry" "同じ温度変化でも工程によって意味が変わります。変化幅を見つけてから、設備の状態と照合してください。" >}}

## 入力データと実行条件 {#inputs-and-prerequisites}

空の実習用 DB で[モーターの準備 SQL](/assets/dbms-v2/cookbook/motors-setup.sql) を一度実行します。`EDGE_MOTOR` に M1 の温度 3 件（25、27、36°C）と M2 の 2 件（80、85°C）が入ります。同じテーブルを使う別の実習では再入力しません。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/spike.sql)

```sql
SELECT name, time, delta
FROM (
    SELECT name, time,
           value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time) AS delta
    FROM EDGE_MOTOR
) D
WHERE ABS(delta) >= 5
ORDER BY time;
```

## 結果の解釈 {#reading-the-result}

| モーター | 時刻 | 変化量 |
|---|---|---:|
| M2 | 10:00:14 | 5 |
| M1 | 10:00:20 | 9 |

`ABS` を使うので同じ幅の低下も選択します。`>=` は境界の 5 も含みます。内側の SELECT で各モーターの先頭行の変化量は NULL となり、条件を満たしません。

## 自分のデータに適用するには {#apply-this-to-your-data}

しきい値を変更する前に欠測時間とセンサーの測定間隔を確認します。10 秒間の変化と 1 時間の変化に同じ基準を当てはめると誤判定につながります。

[ABS と変化量](/ja/dbms-v2/sql/functions/abs/)

このデータを使う実習をすべて終えてから[モーターテーブルを削除](/assets/dbms-v2/cookbook/motors-cleanup.sql)してください。
