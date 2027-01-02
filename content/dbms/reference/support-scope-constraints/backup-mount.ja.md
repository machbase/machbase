---
type: dbms
title: "バックアップ、復元、マウントの対応範囲"
weight: 80
toc: true
description: "インスタンス全体の復旧、論理データベース一つの復元、データの一部の確認など、目的に合ったバックアップイメージを選びます。"
aliases:
  - /dbms-9.0/reference/support-scope-constraints/backup-mount/
---

{{< dbms_since >}}

先月の履歴を 1 件だけ確認する場合は、運用 DB をそのまま維持し、対応するイメージを読み取り専用でマウントします。インスタンス障害からサービスを再開する場合は、復元先とバックアップチェーンを別途用意し、復元結果を照合します。

1. 以下のエディション表で、**バックアップを作成するサーバーと読み取るサーバー** をそれぞれ確認します。
2. [イメージの種類](#image-type)で、DB 全体か特定のテーブルか、どの時点まで含まれるかを確認します。
3. [物理形式](/ja/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)が一致しない場合は、直接マウントや復元を行わず、元の形式に対応するバージョンで[論理エクスポート](/ja/dbms/operations/install/upgrade/#storage-format-migration)を検討してください。

{{< dbms-path "復旧方法の選択" "復元元の保全" "イメージの種類を確認" "エディションの照合" "隔離環境で検証" >}}

## Edition 別のサポート可否 {#support-by-edition}

| 機能 | Standard | Cluster | 備考 |
|------|:--------:|:-------:|------|
| 複数の論理データベース | O | X | 8.7.0 以降の Standard Edition で使用 |
| BACKUP DATABASE | O | O | データベース全体のバックアップ |
| [DISK + S3](/ja/dbms/backup/) · MOUNT TABLE · BACKUP POLICY | O | X | 9.0 Standard 統合バックアップ |
| BACKUP TABLE | O | O | 特定テーブルのみのバックアップ |
| MOUNT DATABASE / TABLE | O | X | [Standard](/ja/dbms/backup/mount/) |
| UMOUNT DATABASE | O | X | Cluster Edition では非対応 |
| `RESTORE DATABASE` | O | X | 8.7.0 以降の Standard Edition で、対応する論理バックアップに使用 |
| `machadmin -r` による復元 | O | X | 空の物理 DB パスにインスタンスを復元 |

### イメージごとの利用方法 {#image-type}

{{< dbms_since "v9.0.0" >}} Standard Edition

論理復元は現在のステージと権限を維持します。全体復元では個人・Internal は空になり External は無効になります。ファイルは別途保管してください。マウント時はアクセスできません。[復元後の確認](/ja/dbms/stage/restore/#verify)

以下は Standard での利用方法です。Cluster でバックアップを作成できても、そのイメージに以下の Standard 専用のマウント・復元コマンドを適用できるとは限りません。

| 範囲 | マウント | 復元 |
|---|---|---|
| INSTANCE | — | machadmin -r |
| DATABASE | MOUNT DATABASE / TABLE | RESTORE DATABASE |
| TABLE | MOUNT DATABASE / TABLE | — |

[範囲の選択](/ja/dbms/backup/scope/)。既定 DB の名前省略はインスタンス全体です。マウントやオンライン復元には DB 名を指定します。

[増分](/ja/dbms/backup/incremental/)は同じ親の共有オブジェクトを参照します。復元は最終時点を 1 回指定し、コピーは [COPY_PATH](/ja/dbms/backup/transfer/) 全体、削除は [DROP BACKUP](/ja/dbms/backup/cleanup/) を使います。

[期間指定](/ja/dbms/backup/range/)は両端を含みます。どの型も期間指定の時点を増分の基準にできません。

一般ユーザーがマウントしたデータを読むには、マウントした DB の `USAGE` と対象テーブルの `SELECT` が必要です。`USE` で移動したり、書き込んだりすることはできません。マウント時の別名を含めた `別名.所有者.テーブル` で読み取ります。

**照会だけが目的なら元の DB を削除しないでください。** 復元先に物理 DB がすでにある場合やバックアップチェーンが不完全な場合は、次の作業に進みません。[復元失敗時のチェックリスト](/ja/dbms/troubleshooting/recovery-backup/#restore-failed)で必要な資料を確認してください。

## テーブルタイプ別のバックアップサポート {#backup-support-by-table-type}

まず最初の表で該当するエディションが操作に対応するかを確認してください。以下の「MOUNT 後の照会」は、マウント可能な Standard のイメージが対象です。

| テーブルタイプ | BACKUP のサポート | MOUNT 後の照会 | 備考 |
|------------|:-----------:|:------------:|------|
| TAG テーブル | O | O | |
| LOG テーブル | O | O | |
| LOOKUP テーブル | O | O | |
| TRANSACTION テーブル | O | O | |
| VOLATILE テーブル | X | X | メモリ上のデータ行はバックアップやマウントの対象外 |

サーバーを再起動すると VOLATILE テーブルは定義が残っても行は消えます。[元データから状態を再構築する方法](/ja/dbms/tables/volatile/operations-lifecycle/)を準備してください。

期間バックアップと最終増分を比較するときは **期待する値も異なります**。[復元確認の実習](/ja/dbms/cookbook/check-restore/)では、1 月の期間イメージは 2 行で合計 21、その後の全体バックアップと増分は 4 行で合計 46 です。結果が違う場合は最初に復元したイメージの種類と終了時点を照合し、元データを保持してください。


<a id="procedures-by-task-ref"></a>

## 目的別の詳しい手順 {#procedures-by-task}

- [BACKUP、RESTORE、MOUNT の構文と実行条件](/ja/dbms/sql/syntax/backup-restore-mount-syntax/)
- [TAG 期間バックアップから全体・増分復旧まで](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)
- [TRANSACTION のデータと一意キーの復旧検証](/ja/dbms/tables/transaction/backup-restore-mount/)

## Retention スケジュールの保存 {#retention-schedule-preservation}

{{< dbms_since "v9.0.0" >}}

物理バックアップおよび復元には、START AT 作業の最初の基準と次回の予定時刻が含まれます。復元後に次回の予定が過ぎていれば一度実行し、元の周期の次の未来のスロットに戻ります。 MOUNT は Retention の worker を実行しません。Retention の作業が含まれたイメージに対する既存の論理 RESTORE の制限はそのままで、MOUNT でメタを自動アップグレードすることはありません。

[スケジュールの復元と点検の手順](/ja/dbms/operations/admin/backup-restore-mount/#retention-backup-schedule)を参照してください。
