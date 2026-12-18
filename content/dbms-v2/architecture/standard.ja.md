---
type: dbms-v2
toc: true
title: 単一サーバーでの収集と照会の流れ
weight: 10
description: 現場の 1 インスタンスで SQL、連続入力、管理要求がどのように資源を共有するか確認します。
nextstep: architecture/storage
---

{{< dbms_since >}}

{{< v2-figure "standard" >}}

## 1 件の測定値の流れ {#follow-one-reading}

1. 収集アプリが機器 ID、測定時刻、決められた単位の値を記録します。
2. 1 行の確認には INSERT、連続収集には [SDK の Append](/ja/dbms-v2/connect/data-input-load-export/) を検討します。
3. サーバーはセッションの権限とスキーマを確認します。入力エラーは通信失敗と格納先の列の形式エラーに分けて記録します。
4. [TAG の名前と時刻](/ja/dbms-v2/tables/tag/)で必要な区間を探します。長期統計には目的に応じて元データか集計データを使います。

## SELECT を実行したときの流れ {#what-happens-when-you-run-select}

{{< v2-path "SQL の処理経路" "SQL の解析" "オブジェクト・権限・型の確認" "実行計画の選択" "絞り込みと集計" "結果の返却" >}}

照会が遅い場合は、返された行数と実際に読み取った範囲を区別します。平均値を 1 行返すだけでも、区間内の全件を読む場合があります。[実行計画を確認](/ja/dbms-v2/operations/tuning/performance-query-tuning/)し、入力範囲を絞り、ソートや結合で増える処理を調べます。

## DBMS が担当する範囲 {#what-does-the-dbms-handle}

| 必要な機能 | 担当する構成要素 |
|---|---|
| テーブル保存、SQL、アクセス制御 | Machbase DBMS |
| 機器ごとの通信プロトコル変換と再試行 | 現場の収集プログラムまたは収集アプリ |
| ブラウザー SQL とダッシュボード | [Machbase Neo](/ja/neo/) |
| 複数拠点に集計結果を送信 | アプリケーションと[ファイル出力処理](/ja/dbms-v2/files/export/) |

1 台に負荷が集中する場合は、入力件数、同時照会、バックアップ時刻を同じ時間軸で比較します。[エディションの選択](/ja/dbms-v2/concepts/concepts-edition/)では分散する処理と単一サーバーに残す機能を分けて考えてください。
