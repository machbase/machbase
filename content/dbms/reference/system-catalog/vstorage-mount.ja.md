---
type: dbms
title: "V$STORAGE_MOUNT_DATABASES でマウントを確認する"
weight: 50
toc: true
description: "元の DB とバックアップの別名を区別し、データの対象期間、バックアップ実行時刻、検索権限を確認します。"
nextstep: operations/admin/backup-restore-mount
aliases:
  - /dbms-9.0/reference/system-catalog/vstorage-mount/
---

[V$BACKUP_*](/ja/dbms/reference/system-catalog/backup/) · [SHOW BACKUP](/ja/dbms/backup/show/) · [MOUNT TABLE](/ja/dbms/backup/mount-table/)

1 月のバックアップから 2 月の記録まで表示されるなら、元の DB を読んでいる可能性があります。最初に **マウント時の別名**、バックアップのパス、データ期間を照合してください。[期間バックアップの実習](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)では同名のテーブルに元 DB で 3 行、1 月のイメージで 2 行あります。

{{< dbms_since >}}

`V$STORAGE_MOUNT_DATABASES` は **現在接続している読み取り専用バックアップ** の一覧です。ディスクにファイルが残っていても、マウントしていなければここには表示されません。

| 調べたい情報 | 確認先 |
|---|---|
| どのバックアップを開いたか | `MOUNTDB` と `PATH` を一緒に比較 |
| バックアップに含まれる測定期間 | `DB_BEGIN_TIME`、`DB_END_TIME` で範囲を確認し、実際の行を照会 |
| バックアップ作業を実施した時刻 | `BACKUP_BEGIN_TIME`, `BACKUP_END_TIME` |
| 元 DB と接続中のイメージの区別 | [V$DATABASES](/ja/dbms/reference/system-catalog/virtual/#vdatabases) の `KIND` と `ACCESS_MODE` |
| マウントが失敗した理由 | [V$DATABASE_OPERATIONS](/ja/dbms/reference/system-catalog/virtual/#vdatabase_operations) の作業状態とエラー、サーバーログ |

## 列 {#column}

| 列 | 型 | 説明 |
|---|---|---|
| `NAME` | VARCHAR | バックアップデータベース名 |
| `PATH` | VARCHAR | バックアップイメージの元のパス |
| `BACKUP_TBSID` | LONG | バックアップのテーブルスペース識別子 |
| `BACKUP_SCN` | LONG | backup SCN |
| `MOUNTDB` | VARCHAR | MOUNT 時に指定したデータベースのエイリアス |
| `DB_BEGIN_TIME` | VARCHAR | バックアップデータの開始時刻 |
| `DB_END_TIME` | VARCHAR | バックアップデータの終了時刻 |
| `BACKUP_BEGIN_TIME` | VARCHAR | バックアップ処理の開始時刻 |
| `BACKUP_END_TIME` | VARCHAR | バックアップ処理の終了時刻 |
| `FLAG` | INTEGER | 内部状態フラグ。値の意味を推測しないこと |

## 参照 {#query}

```sql
SELECT NAME, PATH, MOUNTDB,
       DB_BEGIN_TIME, DB_END_TIME,
       BACKUP_BEGIN_TIME, BACKUP_END_TIME
  FROM V$STORAGE_MOUNT_DATABASES
 ORDER BY MOUNTDB;
```

9.0 Standard で現在参照できるマウントの論理 DB 情報だけを確認するには、次の条件を指定します。

```sql
SELECT database_id, source_database_id, name, kind, access_mode, can_use, state
FROM v$databases
WHERE kind = 'MOUNTED'
ORDER BY database_id;
```

接続したイメージがなければ 0 行です。マウントしたオブジェクトは `別名.所有者.テーブル` で読みます。一般ユーザーにはマウントした DB の `USAGE` と対象テーブルの `SELECT` の両方が必要です。マウントする権限と接続済みのテーブルを読む権限を区別してください。[作業別の権限](/ja/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database)を確認します。

## MOUNT と参照の例 {#mount-and-query-example}

この例には、サーバーホストに復元可能なバックアップイメージがあり、その中に `SYS` 所有の `TARGET_TABLE` があることが必要です。パス、所有者、テーブル名を実際のバックアップに合わせて変更してください。まず[現在のマウント一覧](#query)に `BACKUP_CHECK` がないことを確認します。使用中なら別の名前を選び、以下の 3 文で同じ別名を使ってください。

```sql
MOUNT DATABASE '/data/backup/sc15_snapshot' TO backup_check;
```

マウントに成功したら上の一覧で `MOUNTDB` と `PATH` を照合します。失敗した場合はここで中止します。`ERR-02839` は使用中の別名が見つからないことを示します。

```sql
SELECT *
  FROM backup_check.sys.target_table
 LIMIT 10;
```

上記の照会は最大 10 行のサンプルを表示します。総件数と期間が合っているかは[バックアップの検証](/ja/dbms/cookbook/check-restore/)で別途照合します。結果を最後まで読んだら、今回接続したイメージだけを解除し、一覧から別名が消えたか確認してください。

```sql
UMOUNT DATABASE backup_check;
```

マウントを解除してもバックアップファイルは残ります。必要な権限と利用条件の全体は [BACKUP/RESTORE/MOUNT 構文](/ja/dbms/sql/syntax/backup-restore-mount-syntax/)を参照してください。
