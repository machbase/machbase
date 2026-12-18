---
type: dbms-v2
toc: true
title: 最も近い時刻のセンサー値を選ぶ
weight: 60
description: 2 つの収集プログラムで記録時刻が少しずれています。イベントの前後を問わず最も近い実測値を使い、センサーの状態を照合します。
nextstep: cookbook/interpolation
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

`TS13_` テーブルのない空の実習用 DB で[時系列共通の準備 SQL](/assets/dbms-v2/ja/9.0/time-series-sql/setup.sql) を一度だけ実行します。[測定値と基準時刻](/ja/dbms-v2/query/#exercise-setup)を確認してください。以下の秒数は基準時刻からの経過時間です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/nearest.sql)

```sql
SELECT e.ID AS event_id, m.ID AS motor_id, m.VALUE
FROM TS13_EVENT e NEAREST JOIN TS13_MOTOR m
ON e.NAME = m.NAME TOLERANCE 5s
WHERE e.ID = 2;
```

## 結果の解釈 {#reading-the-result}

| イベント時刻 | 前の観測 | 後の観測 | 選んだ行と値 |
|---|---|---|---|
| 21 秒 | 18 秒、3 秒前 | 22 秒、1 秒後 | ID 108、値 484 |

時刻が完全に一致しなくても、前後 5 秒の許容範囲に候補があれば、最も近い実測値を 1 件取得します。候補がない場合、右側の観測値は NULL です。2 点間の補間は行いません。

{{< v2-lab "join" "同じイベントで JOIN を切り替える" "nearest" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

事故原因の分析で発生後の値を含めたくない場合は、[直前の状態](/ja/dbms-v2/cookbook/before-stop/)を使います。

[NEAREST JOIN](/ja/dbms-v2/query/joins/nearest/)

このデータを使う実習をすべて終えてから[共通の時系列テーブルを削除](/assets/dbms-v2/ja/9.0/time-series-sql/cleanup.sql)してください。
