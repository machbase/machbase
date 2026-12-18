---
type: dbms-v2
toc: true
title: 異なる時系列の状態変化をまとめる
weight: 80
description: イベントはまばらで、モーターの測定はより頻繁です。どちらかの入力が変わるたびに、両方の状態を続けて確認します。
nextstep: cookbook/window
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

`TS13_` テーブルのない空の実習用 DB で[時系列共通の準備 SQL](/assets/dbms-v2/ja/9.0/time-series-sql/setup.sql) を一度だけ実行します。[測定値と基準時刻](/ja/dbms-v2/query/#exercise-setup)を確認してください。以下の秒数は基準時刻からの経過時間です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/splice.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e SPLICE JOIN TS13_MOTOR m
ON e.NAME = m.NAME
WHERE e.ID = 2 ORDER BY m.ID;
```

## 結果の解釈 {#reading-the-result}

SQL の出力は ID と測定値です。表の最初の列は 2 つの ID に対応する原本を照合して補った説明です。

| 2 つの記録のうち遅い時刻 | イベント ID | モーター ID | 計測値 |
|---|---:|---:|---:|
| 21 秒 | 2 | 107 | 324 |
| 22 秒 | 2 | 108 | 484 |
| 24 秒 | 2 | 109 | 576 |
| 28 秒 | 2 | 110 | 784 |

21 秒の時点には 18 秒の値が引き継がれます。以降はモーター値だけが変わるため、同じイベント ID が 4 回表示されます。

{{< v2-lab "join" "同じイベントで JOIN を切り替える" "splice" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

結果の 4 行をイベント 4 件として集計しないでください。イベント数は元のテーブルで数え、結合結果から状態が続く区間を探します。

[SPLICE JOIN](/ja/dbms-v2/query/joins/splice/)

このデータを使う実習をすべて終えてから[共通の時系列テーブルを削除](/assets/dbms-v2/ja/9.0/time-series-sql/cleanup.sql)してください。
