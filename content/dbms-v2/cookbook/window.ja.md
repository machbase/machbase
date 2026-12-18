---
type: dbms-v2
toc: true
title: 設備アラーム直前 1 分間の平均を求める
weight: 90
description: 直前の 1 点だけでなく、直前 1 分間の平均と件数を調べるには、イベントごとに時間窓を設定します。
nextstep: cookbook/horizon
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

`TS13_` テーブルのない空の実習用 DB で[時系列共通の準備 SQL](/assets/dbms-v2/ja/9.0/time-series-sql/setup.sql) を一度だけ実行します。[測定値と基準時刻](/ja/dbms-v2/query/#exercise-setup)を確認してください。以下の秒数は基準時刻からの経過時間です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/window.sql)

```sql
SELECT e.ID AS event_id, COUNT(*) AS n, AVG(m.VALUE) AS mean_v
FROM TS13_EVENT e WINDOW JOIN TS13_MOTOR m
ON e.NAME = m.NAME
RANGE BETWEEN 60s PRECEDING AND CURRENT ROW
WHERE e.ID = 2 ORDER BY e.ID;
```

## 結果の解釈 {#reading-the-result}

| イベント ID | 観測数 | 平均 |
|---:|---:|---:|
| 2 | 7 | 約 129.143 |

両端を含む 60 秒の窓内の観測の合計は 904 です。904 を 7 で割ると平均になります。この例ではイベントごとの時間窓自体が集計範囲です。

{{< v2-lab "join" "同じイベントで JOIN を切り替える" "window" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

測定値が NULL の場合と観測自体がない場合を区別するには、COUNT(*) と測定列の COUNT を両方確認します。

[WINDOW JOIN](/ja/dbms-v2/query/joins/window/)

このデータを使う実習をすべて終えてから[共通の時系列テーブルを削除](/assets/dbms-v2/ja/9.0/time-series-sql/cleanup.sql)してください。
