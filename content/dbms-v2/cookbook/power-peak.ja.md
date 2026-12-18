---
type: dbms-v2
toc: true
title: 電力のピーク時刻を調べる
weight: 120
description: ピーク負荷とその時刻を同じ結果で取得します。各測定値は、記録時刻から 1 分間の平均電力です。
nextstep: cookbook/energy-total
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-photo "wind" "発電設備ごとの最大出力も同じ方法で調べられます。例では 1 回線の平均電力を使います。" >}}

## 入力データと実行条件 {#inputs-and-prerequisites}

[電力の準備 SQL](/assets/dbms-v2/cookbook/energy-setup.sql) を一度実行します。`EDGE_POWER` には 10 時から 1 分ごとに LINE1 の平均電力 10、16、12、14 kW が入ります。表示時刻は各 1 分間の開始時刻です。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms-v2/cookbook/power-peak.sql)

```sql
SELECT name, ARG_MAX(time, value) AS peak_time, MAX(value) AS peak_kw
FROM EDGE_POWER WHERE name = 'LINE1'
GROUP BY name;
```

## 結果の解釈 {#reading-the-result}

| 回線 | ピーク区間の開始 | 平均電力 |
|---|---|---:|
| LINE1 | 10:01 | 16 kW |

`MAX(value)` は 16、`ARG_MAX(time, value)` は同じ行の時刻を返します。1 分平均の最大値なので、1 分以内の瞬間最大電力とは異なる場合があります。

## 自分のデータに適用するには {#apply-this-to-your-data}

最大値が複数回現れる場合はどの時刻を代表値にするか決めます。全候補が必要なら、最大値に一致する元の行を再度検索します。

[ARG_MAX](/ja/dbms-v2/sql/functions/arg-max/)

同じデータを使う実習を終えてから[電力テーブルを削除](/assets/dbms-v2/cookbook/energy-cleanup.sql)してください。
