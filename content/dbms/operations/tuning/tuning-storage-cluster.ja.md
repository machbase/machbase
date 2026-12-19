---
type: dbms
title: "ストレージの遅延と Cluster のノード別負荷"
weight: 70
toc: true
description: "同じ時刻の記録を照合し、DB 全体が遅いのか、特定のストレージや Warehouse で遅延が生じているのかを調べます。"
aliases:
  - /dbms/performance-tuning/tuning-storage-cluster/
  - /dbms-9.0/performance-tuning/tuning-storage-cluster/
---

{{< dbms_since >}}

たとえば早朝だけファイルのロードとダッシュボードが同時に遅くなる場合は、バックアップ、チェックポイント、自動削除の実行時刻を並べて確認します。遅延と作業が重なっただけでは原因を断定できません。検索対象期間と収集量をそろえ、作業が重ならなかった時点とも比較します。

| 症状 | 比較する観測値 |
|---|---|
| 毎日同じ時刻に待ちが発生 | 予約ジョブの実際の開始・終了時刻と同じデバイスの待ち行列 |
| 1 グループの入力だけが遅延 | タグ・キー別の流入量と関連する Warehouse やディスクの負荷の偏り |
| 一部のアプリケーションだけリモート接続が遅い | アプリケーションと Broker の間の往復遅延とバッチサイズ |
| 空き容量が十分でも新しい SELECT が拒否される | エラー 3038 の全文と [Express のストレージ計測範囲](/ja/dbms/troubleshooting/express-3038/) |

<a id="tuning-storage-checkpoint"></a>

<a id="storage-and-checkpoints-ref"></a>

## ストレージとチェックポイント {#storage-and-checkpoints}

同じ時間範囲で次を比較します。

- 入力 rows/s とサーバー処理応答の遅延
- クエリ応答時間と読み出し量
- デバイス別 IOPS、スループット、キュー、遅延
- チェックポイントの開始・終了と所要時間
- メモリ・スワップの変化
- 障害後に許容する復旧時間

以下は Linux の例です。`iostat` は sysstat パッケージに含まれます。`df` でデータとバックアップが実際に置かれたファイルシステムを確認し、該当するデバイスの指標を比較します。

```bash
iostat -x 1 5
df -h
```

[設定リファレンス](/ja/dbms/reference/configuration/configuration/)で、チェックポイント間隔と I/O 関連の設定の現在値を確認します。一度に 1 項目だけ変更し、再起動の要否と元に戻す値を記録します。

## パスと容量 {#paths-and-capacity}

- データ、バックアップ、エクスポートのパスの所有者と空き容量を確認します。
- 同じ物理デバイス上でパスを分けただけで I/O が分散するとは限りません。
- 稼働中のデータファイルを手動で移動しないでください。
- データ保持ポリシーとバックアップ容量の増加を合わせて見積もります。[増分バックアップ](/ja/dbms/operations/admin/backup-restore-mount/#backup-incremental-after)にも TRANSACTION ストレージの完全なスナップショットが含まれる場合があります。
- リモートファイル用の[一時領域](/ja/dbms/operations/admin/#dfe--copy)を含め、同時に使う容量の最大値を確認します。
- ファイルシステム・マウント設定の変更は、サポート範囲と復旧手順を検証します。

古いデータの削除に、内部パーティションテーブル名を直接使わないでください。タイプ別の `DELETE ... BEFORE`、保持ポリシー、バックアップポリシーなど、公開 SQL と運用機能を使用します。

<a id="performance-considerations-cluster-edition"></a>

## Cluster の測定 {#cluster-measurements}

クライアント、Broker、Warehouse、Coordinator の指標を分けて確認します。

| 区間 | 確認対象 |
|------|------|
| クライアント → Broker | 接続、往復通信、バッチサイズ |
| Broker | セッション、ルーティング、CPU・ネットワーク |
| Warehouse | ノード別の入力・クエリ・ディスクの偏り |
| ノード間通信 | 帯域幅、パケット損失、遅延 |
| Coordinator | ノード状態と disk-full ポリシー |

負荷が特定のノードに集中する場合は、タグとキーの分布、ルーティング、Warehouse グループ、各ノードのストレージとネットワークの状態を確認します。ノードの状態に異常があれば、[クラスタの障害診断](/ja/dbms/troubleshooting/cluster/)から始めます。`TAG_PARTITION_COUNT` でクラスタのノード間の負荷分散を調整することはできません。

<a id="configuration-change-principles-ref"></a>

## 設定変更の原則 {#configuration-change-principles}

- 名前、許容範囲、既定値は、インストール済みバージョンのリファレンスで確認します。
- 任意の推奨値ではなく、現在の基準値と目標を記録します。
- バッファを増やす場合、スループットに加えてメモリとテールレイテンシーを測定します。
- 複製設定の変更前に、正常時と障害時の復旧時間を比較します。
- 境界付近で停止と再開を繰り返さないように、ディスク使用率の停止基準と再開基準の間に余裕を持たせます。
- Edition 別の非サポート機能は[サポート範囲](/ja/dbms/reference/support-scope-constraints/)で確認します。

## 変更チェックリスト {#change-checklist}

1. ノード・区間別のボトルネックの根拠があるか。
2. 現在値と出典を記録したか。
3. 検証環境で正常・障害シナリオを測定したか。
4. ノード別のデプロイ順序と再起動の要否を確認したか。
5. 結果が悪い場合に戻す値と手順があるか。
6. 変更後にバックアップ・復旧も検証したか。
