---
type: dbms-v2
toc: true
title: 停止アラーム直前のモーターの状態を調べる
weight: 50
description: 21 秒に停止アラームが発生しました。22 秒の観測の方が近くてもアラーム後の値です。ASOF で直前の状態を求めます。
nextstep: cookbook/nearest
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

`TS13_` テーブルのない空の実習用 DB で[時系列共通の準備 SQL](/assets/dbms-v2/ja/9.0/time-series-sql/setup.sql) を一度だけ実行します。[測定値と基準時刻](/ja/dbms-v2/query/#exercise-setup)を確認してください。以下の秒数は基準時刻からの経過時間です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/before-stop.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e ASOF JOIN TS13_MOTOR m
ON e.NAME = m.NAME TOLERANCE 5s
WHERE e.ID = 2;
```

## 結果の解釈 {#reading-the-result}

| イベント | 選択されたモーターの行 | 測定時刻 | 値 |
|---:|---:|---:|---:|
| 2 | 107 | 18 秒 | 324 |

21 秒以前の最後の測定は 18 秒です。時間差 3 秒は許容差 5 秒以内なので 324 が返ります。許容範囲を超えると右側の値は NULL になります。

{{< v2-lab "join" "同じイベントで JOIN を切り替える" "asof" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

イベントと同時刻の測定を除外するには LT を選びます。上の実習で時刻を 10 秒に変えると、2 つの違いを確認できます。

[ASOF JOIN](/ja/dbms-v2/query/joins/asof/)

このデータを使う実習をすべて終えてから[共通の時系列テーブルを削除](/assets/dbms-v2/ja/9.0/time-series-sql/cleanup.sql)してください。
