---
type: dbms
title: "DISK パスと権限"
weight: 30
toc: true
description: "専用フォルダーとパスの制約、権限"
nextstep: backup/s3
---

{{< dbms_since "v9.0.0" >}} Standard Edition

サーバーで絶対パスまたは**DB ディレクトリ基準**の相対パスを解釈します。`/backup/sales/full` の時点名は full、親は /backup/sales です。実行アカウントに親の一覧・読み書きを許可します。

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/disk01';
```

- ルート直下、親への移動、リンクとデータ領域の重複を避けます。`STAGE_HOME=/data/stage` の場合 /data/full は親が管理領域を含むため拒否されます。`/data/backups/full` を使用します。
- 時点名に `/ \ : % ? # @`、制御文字、末尾の空白・ピリオドは使えません。`.machbase` と `.machbase-shared` は内部用です。

## SQL 権限 {#grants}

| 操作 | 権限 |
|---|---|
| INSTANCE | MACHBASEDB · BACKUP |
| DATABASE | 対象 DB の BACKUP |
| TABLE | BACKUP + SELECT、ユーザー DB は CONNECT も必要 |
| MOUNT | MACHBASEDB · MOUNT |
| SHOW · VERIFY · RESTORE · DROP BACKUP · RECLAIM · POLICY | SYS |

```sql
GRANT BACKUP ON DATABASE SALES TO BACKUP_USER;
GRANT MOUNT ON MACHBASEDB TO BACKUP_USER;
```

既存アカウントに必要な権限だけ付与します。MACHBASEDB の BACKUP で全体を保存できます。[S3 権限](/ja/dbms/backup/s3/)も確認します。
