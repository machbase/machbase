---
type: dbms-v2
title: "Cluster ノードの障害と接続失敗"
weight: 60
toc: true
description: "ノードの状態と実際の読み書きの結果を照合し、最初に障害が発生した場所と影響を受けたサービスを特定します。"
original: /ja/dbms/troubleshooting/cluster/
---

{{< dbms_since >}}

<a id="node-state-status-abnormal-cluster"></a>

## Cluster ノードの状態が異常な場合 {#abnormal-cluster-node-state}

インストール済みの管理ツールで対象クラスタの全ノードの状態を照会します。プロセスの再起動やノードの追加・削除の前に、状態の出力と最初のエラーを保存します。`machclusterctl` を使う場合は、先にコマンドが参照する `cluster.yaml` とデプロイ先を確認します。

```bash
machcoordinatoradmin --cluster-status
machclusterctl status
```

| 観測 | 最初の確認 |
|---|---|
| 管理ツールで構成全体が見えない | 設定ファイルの対象、Coordinator の最初のエラーと応答 |
| 特定の Broker に接続するときだけ失敗 | 該当 Broker の状態、クライアントが使うアドレスとポート |
| 一部のタグや書き込みだけ失敗 | 該当 Warehouse グループの可用性、複製、ディスク状態 |
| デプロイ直後に一部のノードが起動しない | Deployer の作業履歴とノードごとのパッケージ・設定の差 |

1. どのロールで最初のエラーが発生したか確認します。
2. 対象ノードと先行する役割のログ時刻を合わせて比較します。
3. ホスト、プロセス、ディスク、ネットワーク、設定変更履歴を確認します。
4. 複製・再配置の状態とクライアントへの影響を記録します。
5. [ロール別の復旧手順](/ja/dbms-v2/operations/admin/cluster/#recovery-state-status-warehouse)に従って 1 ノードずつ対処し、変更前後の全体の状態を比較します。

ノード名やサービス・ノード間ポートを推測して start/add/remove を実行しないでください。実際の `cluster.yaml` とデプロイツールのヘルプを使います。詳細な制約は [Cluster の運用](/ja/dbms-v2/operations/admin/cluster/)を参照してください。

<a id="error-cluster-edition"></a>

## Cluster Edition の制限エラー {#cluster-edition-restriction-errors}

```sql
SELECT * FROM V$VERSION;
```

Edition の制限か判断する際は、現行 Edition と [Edition 別サポート範囲](/ja/dbms-v2/reference/support-scope-constraints/edition/)を比較します。Standard 専用機能の非公式な回避手順は使わず、同じ要件を満たす Cluster 対応機能や別の Standard 環境を検討してください。

## 復旧後の確認 {#checks-after-recovery}

正常ノードの数だけを比較すると、実際のデータを読み取れない問題を見落とす可能性があります。失敗した Broker に再接続し、同じタグと時刻範囲を照会します。書き込みの障害なら成功済みの元の行を特定し、未反映の入力と再処理の結果を照合してください。障害時刻、影響を受けたグループ、使用した復旧経路、結果を記録します。
