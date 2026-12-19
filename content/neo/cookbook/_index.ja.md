---
title: "現場の課題から演習を選ぶ"
linkTitle: "産業別 Cookbook"
weight: 110
toc: true
---

ポンプの例は前の演習用テーブルを使います。他の 3 例は TQL に標本を含むのでテーブルは不要です。
例全体を新しいタブに貼り付け、結果を確認してからしきい値を変えます。

| 現場の課題 | ツール | 期待する結果 |
|---|---|---|
| [ポンプの振動が最大になった時刻は？](/ja/neo/cookbook/pump/) | SQL、TQL、Tag Analyzer | 開始 3 秒後に 7.8 mm/s |
| [1 分平均の電力から電力量を求めるには？](/ja/neo/cookbook/power/) | TQL、区間集計 | 3 分間で 0.30 kWh |
| [モーター電流が基準を超えた測定は？](/ja/neo/cookbook/motor/) | TQL のフィルター | 2 件 |
| [設備が停止した時刻は？](/ja/neo/cookbook/stops/) | 状態イベント | 08:02 |

## 現場への応用 {#adapt}

[チュートリアル](/ja/neo/tutorials/)で収集やアプリ構成、[ショーケース](/ja/neo/showcases/)で設備やロボットの事例を確認します。
保存した行を SQL で分析するには [DBMS Cookbook](/ja/dbms/cookbook/) に進みます。
