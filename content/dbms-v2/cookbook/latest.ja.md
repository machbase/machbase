---
type: dbms-v2
toc: true
title: モーターごとに最新の温度を 1 件取得する
weight: 10
description: モーターごとに最後の測定時刻が異なります。共通の最新時刻だけに絞ると一方が表示されません。
nextstep: cookbook/temperature-delta
---

{{< dbms_since "v9.0.0" >}} Standard

## 入力データと実行条件 {#inputs-and-prerequisites}

空の実習用 DB で[モーターの準備 SQL](/assets/dbms-v2/cookbook/motors-setup.sql) を一度実行します。`EDGE_MOTOR` に M1 の温度 3 件（25、27、36°C）と M2 の 2 件（80、85°C）が入ります。同じテーブルを使う別の実習では再入力しません。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/latest.sql)

```sql
SELECT name, time, value
FROM EDGE_MOTOR
LATEST ON time PARTITION BY name
ORDER BY name;
```

## 結果の解釈 {#reading-the-result}

| モーター | 最終測定時刻 | 温度 |
|---|---|---:|
| M1 | 10:00:20 | 36 |
| M2 | 10:00:14 | 85 |

表示時刻が異なっても正常です。M2 の最終値 85 は 10 時 00 分 20 秒の実測値ではありません。古い状態を区別できるよう、温度と測定時刻を併記します。

## 自分のデータに適用するには {#apply-this-to-your-data}

同じ時刻の行が複数ある場合は、先に[同順位の扱い](/ja/dbms-v2/troubleshooting/tie-conflict/)を決めてください。

[LATEST ON](/ja/dbms-v2/query/latest/)

このデータを使う実習をすべて終えてから[モーターテーブルを削除](/assets/dbms-v2/cookbook/motors-cleanup.sql)してください。
