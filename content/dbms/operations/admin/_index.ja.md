---
type: dbms
title: "サーバーの管理と復旧"
weight: 30
toc: true
description: "サービスの稼働確認、設定変更、復旧後の検証など、作業に合った手順を選びます。"
aliases:
  - /dbms/operations-configuration-recovery/
  - /dbms-9.0/operations-configuration-recovery/
---

{{< dbms_since >}}

**サーバー運用**ではインスタンスが要求を受け付け、データを保存しているか確認します。**復旧**では障害後にサーバーと保存先を正常な状態に戻します。起動後は対象 DB に接続し、最後の記録まで読み出せるか確認します。

[サーバーの起動失敗](/ja/dbms/troubleshooting/server-connection/) · [ライセンスエラー](/ja/dbms/troubleshooting/express-3038/) · [復元失敗](/ja/dbms/troubleshooting/recovery-backup/#restore-failed)

<a id="procedures-by-task-ref"></a>

## 作業別の運用ガイド {#procedures-by-task}

{{< dbms-cards >}}
operations/admin/server-database|インスタンスの起動と停止|サーバープロセスと物理データベースを区別し、接続を確認
operations/admin/diagnosis-observability|サーバーの点検と診断|ログ、セッション、実行中の SQL、メモリとディスクの状態を照合
operations/admin/multi-database|論理データベースの分離|同一インスタンス内で工場ごとにデータと権限を分離
operations/admin/configuration|サーバー設定の変更|実際の適用値、適用範囲、再起動の要否を確認
operations/admin/alter-system|実行中の処理の制御|文のキャンセル、チェックポイント、キャッシュの消去と影響の確認
operations/admin/checklist-schema-alter|スキーマの変更|DDL 実行前後のデータ、インデックス、保持ポリシー、ロックを確認
operations/admin/policy-data-retention|履歴の保持と自動削除|保持期間と実際の削除時刻を照合し、再起動後のスケジュールを確認
backup|バックアップと復元|DISK、S3、整合性検証と自動実行
operations/admin/cluster|クラスタの運用|ノードの役割、可用性、レプリケーション、フェイルオーバーの確認
operations/license|ライセンス管理|適用中のライセンスと Express の容量基準を確認
{{< /dbms-cards >}}

## サービスが停止した場合 {#if-the-service-has-stopped}

ホスト名、`MACHBASE_HOME`、ポート、障害発生時刻を記録します。一つのホストで複数のインスタンスを運用する場合は、環境変数と管理コマンドが同じホームを指しているかを照合します。[サーバーの起動・接続の失敗](/ja/dbms/troubleshooting/server-connection/)または[診断情報を集める手順](/ja/dbms/troubleshooting/troubleshooting/)から確認してください。

{{< callout type="warning" >}}
起動に失敗しても、DB の初期化や内部データファイルの削除は行わないでください。復元に失敗した場合は、そのホームからの自動起動も停止し、[復元先とログ](/ja/dbms/troubleshooting/recovery-backup/#restore-failed)を確認します。
{{< /callout >}}

## データ整理前の容量確認 {#check-storage-before-deleting-data}

| 確認したいこと | 確認方法 |
|---|---|
| ファイルシステムの空き容量は十分か | [実際の DBS パスとファイルシステム](/ja/dbms/operations/admin/diagnosis-observability/#capacity-disk) |
| Express で引き続き検索できるか | [直近のライセンス確認結果](/ja/dbms/troubleshooting/express-3038/) |
| どの記録を削除してよいか | [バックアップの検証](/ja/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist)と[保持期間](/ja/dbms/operations/admin/policy-data-retention/) |

<a id="dfe--copy"></a>

### ファイル処理用の一時領域 {#temporary-space-for-file-operations}

{{< dbms_since "v9.0.0" >}}

`READ_REMOTE_MAX_SPOOL_BYTES` は、1 文が同時に使用できる一時領域の上限です。既定値は 1,000,000,000,000 バイトです。`DBS_PATH` 配下のリモート READ 入力、NPY・NPZ・HDF5 の作業ファイル、HTTPS 出力を合算します。バックアップやエクスポート先のファイルシステムの空き容量も別途確認します。

[出力権限と運用](/ja/dbms/files/export/operations/) · [COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-to)
