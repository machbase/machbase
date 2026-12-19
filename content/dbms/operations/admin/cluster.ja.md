---
type: dbms
title: "Cluster のノード管理とサービス復旧"
weight: 90
toc: true
description: "ノード障害がどの接続やデータに影響するかを特定し、レプリケーションと業務クエリの結果を確認します。"
aliases:
  - /dbms/operations-configuration-recovery/cluster/
  - /dbms-9.0/operations-configuration-recovery/cluster/
---

{{< dbms_since >}}

| 作業 | 事前の確認事項 |
|---|---|
| 一部の接続が切断される | [ノード障害の診断](/ja/dbms/troubleshooting/cluster/)で最初に異常が出たノードと影響範囲を特定 |
| サービス稼働中のノード交換 | [停止と再起動](#node-start-cluster)の間に残りのノードが処理を担えるか確認 |
| ノードの追加・削除 | [データ移行と別名](#node-cluster)やデプロイ構成の実際のパスを確認 |
| Warehouse のサービス復帰 | [レプリケーションの状態と保管データの照合](#recovery-state-status-warehouse) |
| フェイルオーバー後の保持ジョブの確認 | [実行を担当する Broker の次回予定時刻](#retention-schedule-cluster)を照合 |

構成変更にはインストール済みバージョンの管理コマンドと検証済みの運用手順を使ってください。ノードの役割はそれぞれ異なります。一つのコマンドで全体を再起動する前に、停止による影響を確認します。

## 構成要素 {#components}

| 役割 | 確認対象 |
|------|------|
| Coordinator | ノード構成と状態 |
| Deployer | パッケージとノードのデプロイ |
| Broker | クライアント接続とクエリルーティング |
| Warehouse | データ保存とクエリ処理 |
| Lookup | 参照データサービス |

ノード数と配置は、可用性、スループット、障害ドメインの要件を基準に設計します。固定のノード数やハードウェア仕様をすべての環境に当てはめないでください。

<a id="status-check-state-cluster"></a>

## 状態確認 {#check-status}

変更前後に、Coordinator から見た全体のノード構成と、各ノードのプロセス・リソースを確認します。状態文字列とコマンドオプションは、インストール済みツールのヘルプを基準にします。

```bash
machcoordinatoradmin --help
machclusterctl --help
```

- 予定したノードがすべて登録されているか。
- ノードの役割、ホスト、ポート、グループがデプロイ記録と一致するか。
- サービスとレプリケーションは正常ですか。隔離されたノード（`scrap`）は想定どおりですか。
- ノード間で CPU・メモリ・ディスク・ネットワークの偏りがあるか。
- Broker 経由の実際の接続とクエリが成功するか。

[machcoordinatoradmin オプション](/ja/dbms/reference/command-line-tools/machcoordinatoradmin/)と [machclusterctl status](/ja/dbms/reference/command-line-tools/machclusterctl/#status) で、導入環境に対応する確認コマンドを調べます。

<a id="machclusterctl-connect-export"></a>

<a id="connect-and-export-configuration-ref"></a>

## 接続と設定のエクスポート {#connect-and-export-configuration}

`machclusterctl connect` では対象の Broker とネイティブポートを指定し、実際の `CURRENT_DATABASE()` とサンプルクエリを確認します。エクスポートした構成にはホスト、ポート、パス、運用情報が含まれる場合があります。アクセスを制限し、適用前に既存ファイルとの差分を確認します。構成ファイルに含まれるのはノード設定です。データの復旧には別途[データのバックアップ](/ja/dbms/operations/admin/backup-restore-mount/)を用意します。

<a id="node-start-cluster"></a>

<a id="start-and-stop-nodes-ref"></a>

<a id="start-and-stop-nodes-ref-2"></a>

## ノードの起動と停止 {#start-and-stop-nodes}

ノード制御の前に次を確認します。

1. 対象ノード名・別名・ホスト・役割
2. クライアント接続と進行中のクエリ・Appender
3. Warehouse グループの冗長性とデータ状態
4. ノード停止中に残る処理容量
5. 起動・停止順序とロールバック
6. メンテナンス後の正常性判定基準

強制停止は正常停止が繰り返し失敗し、データと復旧への影響を判断した場合だけ使用します。単なるタイムアウトに対して直ちに kill しないでください。

<a id="machclusterctl-start-stop-destroy"></a>

## Cluster 全体の制御と destroy {#control-the-entire-cluster-and-use-destroy}

全体の起動・停止では、Coordinator、Deployer、Broker、Warehouse、Lookup の依存順序を現行リリースの運用手順で確認します。`destroy` はノード構成とデータを削除し得る破壊的操作です。

- 対象クラスタとデプロイ設定のホスト、ポート、別名が一致することを確認
- 最新バックアップと復元の検証。
- サービス所有者の承認とクライアントの遮断。
- 外部 `DBS_PATH` を含む削除範囲の確認。
- ロールバックできない範囲の明示。
- 実行後に各ホストの残存プロセスとパスを確認。

通常の状態復旧に `destroy` を使用しないでください。

<a id="node-cluster"></a>

<a id="add-and-remove-nodes-ref"></a>

<a id="add-and-remove-nodes-ref-2"></a>

## ノードの追加と削除 {#add-and-remove-nodes}

追加前にパッケージ、バージョン、ポート、パス、ファイルシステム、ネットワークを確認します。削除前にはデータの冗長性と移行完了、ノードを参照する別名、グループ、監視設定を確認します。ノードの削除でホームやデータパスも消える場合があるため、コマンドのヘルプを読み、別の環境で削除範囲を検証してください。

<a id="state-alter-status-cluster"></a>

## 状態変更 {#change-state}

Broker の無効化、Warehouse グループの読み取り専用化、ノードの scrap は目的が異なります。問題のあるノードを隠すために状態を任意変更してはいけません。

| 目的 | 先に確認すること |
|------|-----------|
| 新規接続の遮断 | Broker のドレインと既存接続 |
| 書き込み停止 | Warehouse グループと進行中の Append |
| ノードの隔離 | 複製問題・データ破損の根拠 |
| サービス復帰 | 正常性、データ同期、サンプルクエリ |

<a id="recovery-state-status-warehouse"></a>

## Warehouse の復旧 {#recover-a-warehouse}

1. 障害時刻と最初のエラーを保存します。
2. プロセス、ディスク、ネットワーク、複製状態を確認します。
3. 残存ノードの冗長性とサービス影響を評価します。
4. 再起動、reattach、rebuild から対応する経路を選びます。
5. 復旧の進捗とエラーを監視します。
6. 完了後にノード別の行数・時間範囲とクエリ結果を比較します。

データの整合性を確認するまで、ノードを強制的に normal に戻さないでください。障害前に正常に収集していたセンサーを 2 台選び、同じ期間の行数、最終観測時刻、代表値を照合します。クライアントが実際に接続する Broker 経由でも同じ結果を確認してからトラフィックを戻します。

<a id="limitations-cluster"></a>

## 制約とチェックリスト {#constraints-and-checklist}

Edition 別の SQL、ROLLUP、バックアップ、ALTER SYSTEM の対応は [サポート範囲](/ja/dbms/reference/support-scope-constraints/)を確認してください。

- 全ノードとクライアント SDK のリリースが互換か。
- メンテナンス中に許可する読み書きの範囲が定義されているか。
- バックアップ・復元とノード復旧の訓練を完了したか。
- ホスト、ポート、パスをデプロイ記録と照合しましたか。運用環境の変更は別の担当者にも確認してもらうことを推奨します。
- 監視とアラートの設定に新しいノード構成が反映されているか。
- 変更後に Broker 接続、クエリ、Append、メタデータを検証しましたか。

<a id="retention-schedule-cluster"></a>

## 保持処理の開始時刻とフェイルオーバー {#retention-start-time-and-failover}

{{< dbms_since "v9.0.0" >}}

DBMS 9.0 の START AT では、最初の要求を処理する Broker が初回の絶対時刻を決めて配布します。ノードごとに今日か明日かを判定し直すことはありません。対応する同じバージョンのノードで構成し、旧バージョンのノードと新しいスケジュール情報を混在させないでください。

完了後の NEXT_RUN_TIME は、実際にジョブを実行した Broker ごとに管理します。開始基準が共通でも、完了と次回予定時刻が全 Broker で同期されるわけではありません。実行した Broker の `V$RETENTION_JOB` と対象データの状態をあわせて確認します。

Broker のフェイルオーバー時に完了を確認できなかった回は再実行される場合があります。DELETE と次回予定時刻の保存の間に障害が起きた場合も同様で、厳密に一度だけの実行は保証されません。過ぎた回をすべて連続実行せず、元の周期で次の予定時刻に戻ります。

[初回時刻、実行スケジュール、再起動時の規則](/ja/dbms/operations/admin/policy-data-retention/#retention-restart)

## 取り消し要求が届かない場合 {#when-cancellation-cannot-reach-the-server}

{{< dbms_since "v9.0.0" >}}

取り消しには別の TCP 接続が必要です。MAX_SESSION_COUNT の空きと Cluster の元の Broker への経路を確認します。サーバーが切断を検出すると実行中またはロック待ちの文を取り消します。

[実行の取り消し](/ja/dbms/connect/concepts-common/#cancel90)
