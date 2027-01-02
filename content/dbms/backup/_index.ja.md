---
type: dbms
title: "バックアップ・マウント・復元"
weight: 145
toc: true
description: "復旧目的から対象を選び、DISK と S3 のバックアップを検証します。"
nextstep: backup/first
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**何を復旧するかを先に決めます。** DISK と S3 の形式は共通です。バックアップ時の対象範囲によって利用できる復旧方法が決まります。

| 目的 | バックアップの先頭 | マウント | 復元 |
|---|---|---|---|
| インスタンス全体 | `BACKUP DATABASE` | 不可 | オフライン `machadmin -r` |
| 既定 DB のみ | `BACKUP DATABASE MACHBASEDB` | DB / TABLE | ユーザー DB に復元 |
| ユーザー DB | `BACKUP DATABASE SALES` | DB / TABLE | `RESTORE DATABASE` |
| テーブル 1 個 | `BACKUP TABLE SYS.SENSOR` | DB / TABLE | マウント後に行をコピー |

> DB が 1 つでも名前を省略すると**インスタンス**全体です。ユーザー DB では省略できません。[旧形式の移行](/ja/dbms/backup/migration/)を確認し、[ステージのファイル](/ja/dbms/stage/restore/)は別に保管します。

[実習 ZIP](/assets/dbms/backup/backup-lab.zip) · [SQL リファレンス](/ja/dbms/sql/syntax/backup-restore-mount-syntax/) · [障害復旧](/ja/dbms/backup/troubleshooting/)

## 準備と保存先 {#start}

{{< dbms-cards >}}
backup/first|最初の実習 · SALES の復元|2 行をバックアップし、マウントと復元先で照合します。
backup/scope|インスタンス・DB・テーブルの選択|名前の省略と対象テーブルの違い
backup/disk|DISK パスと権限|専用フォルダーとパスの制約、権限
backup/s3|S3 と MinIO の設定|エンドポイント、リージョン、認証と条件付き書き込み
backup/stage|S3 ステージへのバックアップ|VAULT の登録と権限の委任
{{< /dbms-cards >}}

## 作成と検証 {#create}

{{< dbms-cards >}}
backup/full|完全バックアップと同時操作|コミット時点と操作の競合
backup/incremental|増分バックアップ · AFTER|同じ親の下に変更分を保存して比較します。
backup/range|期間バックアップ|両端の時刻とテーブルごとの抽出基準
backup/options|圧縮と並列処理|LZ4 と並列数の選択
backup/show|一覧と詳細 · SHOW BACKUP|履歴、一覧、詳細の区別
backup/verify|整合性検証 · VERIFY|共有ブロックの検証と復元テスト
{{< /dbms-cards >}}

## 照会・復元・移行 {#recover}

{{< dbms-cards >}}
backup/mount|DB のマウント|別名で過去のデータを照会
backup/mount-table|テーブルのマウント|現在の DB で過去のテーブルと比較
backup/online|オンライン DB 復元|ユーザー DB の新規作成、所有者の対応付けと置換
backup/offline|オフライン全体復元|別のホームで machadmin を使って復旧
backup/transfer|コピーとサーバー移行|COPY_PATH でコピー範囲を判定
{{< /dbms-cards >}}

## 運用と障害対応 {#operate}

{{< dbms-cards >}}
backup/cleanup|時点の削除と領域回収|共有オブジェクトを保持して不要な時点を削除
backup/policy|自動バックアップポリシー|実行間隔、完全バックアップ周期と保持条件
backup/monitor|監視と容量見積もり|ジョブ・保存先の統計と空き容量
backup/troubleshooting|障害復旧と再試行|失敗した段階を調べて原本を保護
backup/migration|旧バージョンからの移行|旧形式とスクリプトの点検
{{< /dbms-cards >}}
