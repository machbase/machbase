---
type: dbms-v2
toc: true
title: 波形の 8 点をグラフ用の 4 点に減らす
weight: 110
description: 区間平均では短い急上昇や急降下が隠れることがあります。元の行の一部を選び、グラフに表示します。
nextstep: cookbook/power-peak
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

`TS13_` テーブルのない空の実習用 DB で[時系列共通の準備 SQL](/assets/dbms-v2/ja/9.0/time-series-sql/setup.sql) を一度だけ実行します。[測定値と基準時刻](/ja/dbms-v2/query/#exercise-setup)を確認してください。以下の秒数は基準時刻からの経過時間です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/downsample.sql)

```sql
SELECT id, time, v FROM TS13_SUB TIMESTAMP(time)
SUBSAMPLE lttb(v,4)
ORDER BY time;
```

## 結果の解釈 {#reading-the-result}

| 選択順 | 元の ID | 観測値 |
|---:|---:|---:|
| 1 | 0 | 0 |
| 2 | 3 | 7 |
| 3 | 4 | −1 |
| 4 | 7 | 3 |

この入力では LTTB が両端と 3 秒・ 4 秒の変化点を選びます。値が変わると選択位置も変わる場合があります。

{{< v2-lab "samples" "信号の標本数を変える" "lttb" >}}

## 自分のデータに適用するには {#apply-this-to-your-data}

グラフ用に選んだ行を入力全体の統計計算に使わないでください。区間ごとの極値を確認するときは MINMAX の結果と比較します。

[標本の選択基準](/ja/dbms-v2/query/subsample/)

このデータを使う実習をすべて終えてから[共通の時系列テーブルを削除](/assets/dbms-v2/ja/9.0/time-series-sql/cleanup.sql)してください。
