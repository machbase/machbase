---
type: dbms-v2
toc: true
title: アラーム前後の一定間隔で状態を比較する
weight: 100
description: イベント 2 の 1 分前、発生時、1 分後の各時点で分かる直近の値を比較します。
nextstep: cookbook/downsample
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

`TS13_` テーブルのない空の実習用 DB で[時系列共通の準備 SQL](/assets/dbms-v2/ja/9.0/time-series-sql/setup.sql) を一度だけ実行します。[測定値と基準時刻](/ja/dbms-v2/query/#exercise-setup)を確認してください。以下の秒数は基準時刻からの経過時間です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/horizon.sql)

```sql
SELECT e.ID, h.offset, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e HORIZON JOIN TS13_MOTOR m
ON e.NAME = m.NAME LIST(-1m,0,1m) AS h
WHERE e.ID = 2 ORDER BY h.offset;
```

## 結果の解釈 {#reading-the-result}

`h.offset` の単位はナノ秒です。たとえば 60,000,000,000 は 1 分です。表では分単位に置き換え、イベントの 21 秒に加算した検索時刻を併記します。

| 基準との差 | 検索時刻 | 選択されたモーター ID | 値 |
|---|---:|---:|---:|
| −1 分 | −39 秒 | NULL | NULL |
| 発生時 | 21 秒 | 107 | 324 |
| +1 分 | 81 秒 | 118 | 2,500 |

イベントごとに 3 つの時刻を作り、それぞれの時点までの直近の観測を選びます。81 秒に新しい測定がないため、50 秒の最後の値を引き継ぎます。

{{< v2-lab "join" "同じイベントで JOIN を切り替える" "horizon" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

照会のオフセットと実測時刻との差を区別します。応答が遅れている機器を正常と誤認しないよう、元の観測時刻も表示してください。

[HORIZON JOIN](/ja/dbms-v2/query/joins/horizon/)

このデータを使う実習をすべて終えてから[共通の時系列テーブルを削除](/assets/dbms-v2/ja/9.0/time-series-sql/cleanup.sql)してください。
