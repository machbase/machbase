---
type: dbms-v2
toc: true
title: 欠けたモーター測定値を補間する
weight: 70
description: 21 秒の値がなく、18 秒に 324、22 秒に 484 が記録されています。区間内の変化が直線的だったと仮定します。
nextstep: cookbook/splice
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

`TS13_` テーブルのない空の実習用 DB で[時系列共通の準備 SQL](/assets/dbms-v2/ja/9.0/time-series-sql/setup.sql) を一度だけ実行します。[測定値と基準時刻](/ja/dbms-v2/query/#exercise-setup)を確認してください。以下の秒数は基準時刻からの経過時間です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/interpolation.sql)

```sql
SELECT e.ID AS event_id, m.VALUE
FROM TS13_EVENT e WITH SOURCE(ID(ID))
INTERPOLATE JOIN TS13_MOTOR m WITH SOURCE(ID(ID))
ON e.NAME = m.NAME COLUMNS(m.VALUE) MAX GAP 4s
WHERE e.ID = 2;
```

## 結果の解釈 {#reading-the-result}

| 基準時刻 | 前の実測値 | 後の実測値 | 補間結果 |
|---|---|---|---:|
| 21 秒 | 18 秒、324 | 22 秒、484 | 444 |

時間の比率は (21−18) ÷ (22−18) = 0.75 です。増加量 160 の 75% を 324 に足すと 444 になります。MAX GAP は前後の測定の間隔 **4 秒全体**を検査するため、3 秒に短縮すると結果は NULL です。

{{< v2-lab "join" "同じイベントで JOIN を切り替える" "interpolate" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

急停止や状態変化があった場合は線形補間が適切か検討し、報告書には推定値と明記してください。

[INTERPOLATE JOIN](/ja/dbms-v2/query/joins/interpolate/)

このデータを使う実習をすべて終えてから[共通の時系列テーブルを削除](/assets/dbms-v2/ja/9.0/time-series-sql/cleanup.sql)してください。
