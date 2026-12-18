---
type: dbms-v2
toc: true
title: Cluster の要求処理と管理の役割
weight: 20
description: 分散環境の接続先、データの保存場所、管理経路を切り分けて診断します。
---

{{< dbms_since >}}

{{< v2-figure "cluster" >}}

| 役割 | 知りたいこと | 最初に確認する項目 |
|---|---|---|
| Broker | アプリから接続して結果を受け取れるか | 接続先アドレス、ポート、クエリの実行状態 |
| Warehouse | ノードでデータの保存と処理が進んでいるか | データへのアクセス、ノードの状態、分散と複製の状況 |
| Coordinator | どのノードが構成メンバーか | ノードの登録と状態、クラスターメタデータ |
| Deployer | 構成したソフトウェアが実際に動作しているか | デプロイ結果とプロセス |
| Lookup | マスターデータを参照できるか | マスターデータと照会経路の状態 |

## 1 台のノードだけ照会が遅い場合 {#when-only-one-node-is-slow}

- 同じ SQL の全体の応答時間と各ノードの負荷を比べます。データが 1 台に偏っていたり、復旧処理が進行中だったりする可能性があります。
- アプリの接続先 Broker と実際にデータを処理したノードを記録します。1 台のログだけで処理全体の成功を判断しないでください。
- Standard Edition 用の実習を使う前に、TRANSACTION、再帰 CTE、ファイル照会などの対応状況を[エディション別対応表](/ja/dbms-v2/reference/support-scope-constraints/edition/)で確認します。

[インストールとデプロイ](/ja/dbms-v2/operations/install/cluster-edition/) · [ノード運用](/ja/dbms-v2/operations/admin/cluster/) · [障害診断](/ja/dbms-v2/troubleshooting/cluster/)
