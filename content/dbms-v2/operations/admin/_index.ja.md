---
type: dbms-v2
title: "サーバーの管理と復旧"
weight: 30
toc: true
description: "サービスの稼働確認、設定変更、復旧後の検証など、作業に合った手順を選びます。"
original: /ja/dbms/operations-configuration-recovery/
---

{{< dbms_since >}}

[サーバーの起動失敗](/ja/dbms-v2/troubleshooting/server-connection/) · [ライセンスエラー](/ja/dbms-v2/troubleshooting/express-3038/) · [復元失敗](/ja/dbms-v2/troubleshooting/recovery-backup/#restore-failed)

<a id="procedures-by-task-ref"></a>

## 作業別の運用ガイド {#procedures-by-task}

{{< v2-cards >}}
operations/admin/server-database|インスタンスの起動と停止|サーバープロセスと物理データベースを区別し、接続を確認
operations/admin/diagnosis-observability|サーバーの点検と診断|ログ、セッション、実行中の SQL、メモリとディスクの状態を照合
operations/admin/multi-database|論理データベースの分離|同一インスタンス内で工場ごとにデータと権限を分離
operations/admin/configuration|サーバー設定の変更|実際の適用値、適用範囲、再起動の要否を確認
operations/admin/alter-system|実行中の処理の制御|文のキャンセル、チェックポイント、キャッシュの消去と影響の確認
operations/admin/checklist-schema-alter|スキーマの変更|DDL 実行前後のデータ、インデックス、保持ポリシー、ロックを確認
operations/admin/policy-data-retention|履歴の保持と自動削除|保持期間と実際の削除時刻を照合し、再起動後のスケジュールを確認
operations/admin/backup-restore-mount|バックアップと復旧|期間指定バックアップ、増分の連鎖、読み取り専用の検索、復元の実習
operations/admin/cluster|クラスタの運用|ノードの役割、可用性、レプリケーション、フェイルオーバーの確認
operations/license|ライセンス管理|適用中のライセンスと Express の容量基準を確認
{{< /v2-cards >}}

## サービスが停止した場合 {#if-the-service-has-stopped}

ホスト名、`MACHBASE_HOME`、ポート、障害発生時刻を記録します。一つのホストで複数のインスタンスを運用する場合は、環境変数と管理コマンドが同じホームを指しているかを照合します。[サーバーの起動・接続の失敗](/ja/dbms-v2/troubleshooting/server-connection/)または[診断情報を集める手順](/ja/dbms-v2/troubleshooting/troubleshooting/)から確認してください。

{{< callout type="warning" >}}
起動に失敗しても、DB の初期化や内部データファイルの削除は行わないでください。復元に失敗した場合は、そのホームからの自動起動も停止し、[復元先とログ](/ja/dbms-v2/troubleshooting/recovery-backup/#restore-failed)を確認します。
{{< /callout >}}

## データ整理前の容量確認 {#check-storage-before-deleting-data}

| 確認したいこと | 確認方法 |
|---|---|
| ファイルシステムの空き容量は十分か | [実際の DBS パスとファイルシステム](/ja/dbms-v2/operations/admin/diagnosis-observability/#capacity-disk) |
| Express で引き続き検索できるか | [直近のライセンス確認結果](/ja/dbms-v2/troubleshooting/express-3038/) |
| どの記録を削除してよいか | [バックアップの検証](/ja/dbms-v2/operations/admin/backup-restore-mount/#recovery-validation-checklist)と[保持期間](/ja/dbms-v2/operations/admin/policy-data-retention/) |

<a id="dfe--copy"></a>

### ファイル処理用の一時領域 {#temporary-space-for-file-operations}

{{< dbms_since "v9.0.0" >}}

`READ_REMOTE_MAX_SPOOL_BYTES` は、1 文が同時に使用できる一時領域の上限です。既定値は 1,000,000,000,000 バイトです。`DBS_PATH` 配下のリモート READ 入力、NPY・NPZ・HDF5 の作業ファイル、HTTPS 出力を合算します。バックアップやエクスポート先のファイルシステムの空き容量も別途確認します。

[出力権限と運用](/ja/dbms-v2/files/export/operations/) · [COPY TO FILE](/ja/dbms-v2/sql/syntax/copy-syntax/#copy-to)
