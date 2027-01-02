---
type: dbms
title: BACKUP・RESTORE・MOUNT
weight: 170
toc: true
description: バックアップの読み取り専用確認には MOUNT、論理データベースの復元には RESTORE、インスタンスの復旧には machadmin を使います。
aliases:
  - /dbms/reference/sql/syntax/backup-restore-mount-syntax/
  - /dbms-9.0/reference/sql/syntax/backup-restore-mount-syntax/
---

{{< dbms_since >}}

## 目的に合うコマンドを選ぶ {#choose-backup}

| 実行したい作業 | コマンド | 開始前の確認 |
|---|---|---|
| 全体または変更分を保存 | [BACKUP DATABASE](#backup) | バックアップ対象、親のパス、新しい出力パス |
| 特定のテーブルだけを保存 | [BACKUP TABLE](#table-backup) | バックアップ後に読み取り専用でマウントして確認 |
| 運用中のデータとバックアップを比較 | [MOUNT DATABASE](#mount-database) | 対応する単一カタログのイメージと一意の別名 |
| 論理データベースを追加または置換 | [RESTORE DATABASE](#restore) | SYS 権限、対象の参照状態と所有者 |
| インスタンス単位で復旧 | [machadmin -r](#offline-instance-restore-machadmin-r) | サーバーが停止し、物理 DB が存在しない**復元専用の別ホーム** |

利用できる方法はエディションによって異なります。まず[バックアップとマウントの対応表](/ja/dbms/reference/support-scope-constraints/backup-mount/)を確認します。例のパスは DB サーバー上のものです。各バックアップの出力先には、まだ存在しないディレクトリを指定してください。

> 一般ユーザーには操作ごとの権限が必要です。以下の `database_name` と `user_name` は実際の対象に合わせて変更してください。
> ```sql
> GRANT BACKUP ON DATABASE database_name TO user_name;
> GRANT MOUNT ON MACHBASEDB TO user_name;
> ```

---

## BACKUP {#backup}

{{< sql_syntax name="backup" >}}

{{< sql_syntax name="incremental" >}}

### 論理データベースのバックアップ {#logical-database-backup}

```text
BACKUP {DATABASE [db_name] | TABLE [owner.]table_name}
  [AFTER 'base' | FROM start_time TO end_time]
  INTO {DISK | S3} = 'path'
  [WITH (COMPRESSION = {NONE | LZ4}, PARALLEL = n)];
```

[DISK](/ja/dbms/backup/disk/) · [S3](/ja/dbms/backup/s3/) · [STAGE](/ja/dbms/backup/stage/) · [LZ4 / PARALLEL](/ja/dbms/backup/options/)

```sql
BACKUP DATABASE SALES INTO DISK = '/backup/sales/full';
BACKUP DATABASE SALES INTO S3 = '@SYS.VAULT/sales/full' WITH (COMPRESSION = LZ4, PARALLEL = 4);
```

{{< dbms_since "v8.7.0" >}}

### フルバックアップ {#full-backup}

[範囲の選択](/ja/dbms/backup/scope/)。既定 DB の名前省略はインスタンス全体です。マウントやオンライン復元には DB 名を指定します。

```sql
USE MACHBASEDB;
BACKUP DATABASE INTO DISK = '/backup/server/full';
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/full';
```

### 増分バックアップ {#incremental-backup}

[増分](/ja/dbms/backup/incremental/)は同じ親の共有オブジェクトを参照します。復元は最終時点を 1 回指定し、コピーは [COPY_PATH](/ja/dbms/backup/transfer/) 全体、削除は [DROP BACKUP](/ja/dbms/backup/cleanup/) を使います。

```sql
BACKUP DATABASE SALES AFTER '/backup/sales/full' INTO DISK = '/backup/sales/inc1';
```

### 期間バックアップ {#time-range-backup}

[期間指定](/ja/dbms/backup/range/)は両端を含みます。どの型も期間指定の時点を増分の基準にできません。

```sql
BACKUP DATABASE SALES FROM TO_DATE('2026-01-01') TO TO_DATE('2026-01-02') INTO DISK = '/backup/sales/jan';
```

{{< dbms_since "v9.0.0" >}}

### テーブルのバックアップ {#table-backup}

{{< sql_syntax name="backup-table" >}}

```sql
USE SALES;
BACKUP TABLE SYS.SENSOR INTO DISK = '/backup/sensor/full';
USE MACHBASEDB;
```

[MOUNT DATABASE](/ja/dbms/backup/mount/) · [MOUNT TABLE](/ja/dbms/backup/mount-table/) · 個別 DB またはテーブル専用です。

## RESTORE {#restore}

{{< sql_syntax name="restore" >}}

[オンライン復元の条件と REPLACE](/ja/dbms/backup/online/#limits) · [S3 オフライン復元](/ja/dbms/backup/offline/)

{{< dbms_since "v8.7.0" >}} **Standard Edition での論理復元**

サーバーを稼働させたまま名前を指定して論理データベースを復元します。別名で復元すると既存データを残したまま比較できます。以下の 2 つの例は別々に実行します。

```sql
restore_database_stmt ::=
    'RESTORE DATABASE' database_name 'FROM' { 'DISK' | 'S3' } '=' 'backup_path'
    [ 'REMAP OWNER' old_owner 'TO' new_owner ] ...
    [ 'REPLACE' ]
```

{{< dbms_since "v9.0.0" >}} **STAGE**

論理復元は現在のステージと権限を維持します。全体復元では個人・Internal は空になり External は無効になります。ファイルは別途保管してください。マウント時はアクセスできません。[復元後の確認](/ja/dbms/stage/restore/#verify)

```sql
RESTORE DATABASE factory_a_copy
  FROM DISK = '/backup/factory_a_20260806'
  REMAP OWNER APP_A TO APP_ARCHIVE;
```

**既存の論理データベースの置換**は次のように別途行います。対象を読み取り専用にしてすべての参照を解除します。既存の内容と権限を確認し、復旧用のコピーを保存した場合にだけ `REPLACE` を使ってください。

```sql
RESTORE DATABASE factory_a
  FROM DISK = '/backup/factory_a_20260806'
  REPLACE;
```

オンライン復元は SYS が実行します。ユーザー DB の DB 権限とオブジェクト権限は復元先に対応付けられます。MACHBASEDB からはオブジェクト権限が維持され、サーバー管理権限は引き継がれません。実際の利用者で確認します。

### 既存インスタンスのオフライン復旧（`machadmin -r`） {#offline-instance-restore-machadmin-r}

Standard Edition で物理 DB 全体をバックアップ時点に戻す手順です。**復元テストには、元と異なるインストール先とデータパス、未使用のポートを使います。** 既存サービスの復旧テストだけなら元の DB を削除する必要はありません。

1. 元の環境でバックアップと復旧時点、テーブルごとの想定件数と時間範囲を確認します。
2. 復元先の `MACHBASE_HOME` と `DBS_PATH` を実際にコマンドを実行するホームと照合します。元と同じデータパスを指している場合は中断してください。
3. 対象サーバーが停止中であることを確認します。物理 DB はあらかじめ作成しません。

対象ホームで次のコマンドを使って復元します。増分復元には、後述の[最終増分バックアップのパス](#restoring-an-incremental-backup)を使います。

```bash
machadmin -r /backup/machbase_20240101
```

{{< callout type="warning" >}}
復元の終了コードと成功メッセージを確認してください。失敗した場合や成否が不明な場合は起動せず、[復元ログとバックアップチェーンの確認](/ja/dbms/troubleshooting/recovery-backup/#restore-failed)に進みます。`machadmin -c` で初期化すると元データを復旧できたかどうかを確認できません。
{{< /callout >}}

復元成功を確認したホームでだけ次の手順を実行します。

```bash
machadmin -u
machadmin -e
```

実際の接続先アドレスとポートを確認します。バックアップ時点のテーブル、行数、時間範囲、NULL、アプリケーションの検索結果と照合してから、接続先を切り替えます。[復旧確認表](/ja/dbms/operations/admin/backup-restore-mount/#recovery-validation-checklist)を参照してください。

#### 同じインスタンスを置き換える場合 {#when-you-must-replace-the-original-instance}

この節のコマンドをまとめて貼り付けないでください。事前に**現在のデータを別途バックアップし、復元できることを検証**します。元データがまだ読めるなら、次のように作業前の状態を保存できます。`/backup/before_restore` には置換対象のデータパスの外に新しいディレクトリを指定します。

```sql
-- /secure/path/pre_restore_backup.sql
BACKUP DATABASE INTO DISK = '/backup/before_restore';
```

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS \
  -f /secure/path/pre_restore_backup.sql
```

1. 終了コード、出力のエラーの有無、バックアップの完了を確認します。別のホームで復元できることを検証します。
2. 置換対象と切り戻し方法を確認し、関連サービスを停止してから `machadmin -s` でサーバーを正常終了します。
3. **`machadmin -d` はインスタンスの既存の物理 DB を削除します。** この手順で本番環境を置き換える場合に、既存データの保全と明示的な承認を確認してから実行してください。
4. 対象に DB が残っている場合やパスが不確かな場合は中断します。確認後、上の `machadmin -r` の手順から進めます。

### 増分バックアップのリストア {#restoring-an-incremental-backup}

[増分](/ja/dbms/backup/incremental/)は同じ親の共有オブジェクトを参照します。復元は最終時点を 1 回指定し、コピーは [COPY_PATH](/ja/dbms/backup/transfer/) 全体、削除は [DROP BACKUP](/ja/dbms/backup/cleanup/) を使います。

[全体復元専用](/ja/dbms/backup/offline/)。停止済みの別ホームと空の DB パスで実行します。

```bash
machadmin -r /backup/server/inc1
```

### machadmin の主なオプション {#main-machadmin-options}

| オプション | 説明 |
|------|------|
| `-s` (`--shutdown`) | サーバーの正常終了 |
| `-k` (`--kill`) | サーバーの強制終了 |
| `-u` (`--startup`) | サーバーの起動 |
| `-d` (`--destroydb`) | 現在のデータベースの削除 |
| `-r path` (`--restore`) | 指定したバックアップパスから復元 |

---

## MOUNT DATABASE {#mount-database}

{{< sql_syntax name="mount" >}}

[MOUNT DATABASE](/ja/dbms/backup/mount/) · [MOUNT TABLE](/ja/dbms/backup/mount-table/) · 個別 DB またはテーブル専用です。

この例には SYS.SENSOR_LOG を含む別の DB イメージを使用します。

```sql
MOUNT DATABASE '/backup/logs/full' TO backup_db;
```

時点フォルダーまたは S3 パスと未使用の別名を指定します。

### マウントしたデータベースの検索 {#querying-mounted-databases}

マウントしたデータベースのテーブルは `mount_name.user_name.table_name` で参照します。一般ユーザーには、マウントしたデータベースに対する `USAGE` と対象テーブルに対する `SELECT` の両方が必要です。以下の結合は `name` で行を区別できることを前提とします。同じ名前で複数時刻の測定値があると、名前だけで比較した場合に行数が増えることがあります。実データの一意キーと時刻も併せて比較してください。

```sql
-- マウントしたデータベースのテーブルを検索
SELECT * FROM backup_db.sys.sensor_log
 WHERE _arrival_time > TO_DATE('2024-01-01','YYYY-MM-DD');

-- 現在のデータベースとマウントデータベースを結合して検索（JOIN）
SELECT a.name, a.value AS current_val, b.value AS backup_val
  FROM sensor_log a
  JOIN backup_db.sys.sensor_log b ON a.name = b.name;
```

---

## UMOUNT DATABASE {#umount-database}

{{< sql_syntax name="umount" >}}

```sql
umount_database_stmt ::=
    'UMOUNT DATABASE' mount_name
```

マウントしたデータベースを解除します。

```sql
UMOUNT DATABASE backup_db;
```

参照中のカーソルやクエリがあるとアンマウントに失敗する場合があります。使用者を確認し、該当するカーソルやクエリを終了してから再試行します。[マウント一覧](/ja/dbms/troubleshooting/recovery-backup/#failure-mount)から別名が消えたことを確認してください。

---

## 制約と注意事項 {#limitations-and-considerations}

{{< dbms_version_status "changed" "v9.0.0" >}}

[範囲の選択](/ja/dbms/backup/scope/)。既定 DB の名前省略はインスタンス全体です。マウントやオンライン復元には DB 名を指定します。

[期間指定](/ja/dbms/backup/range/)は両端を含みます。どの型も期間指定の時点を増分の基準にできません。

[MOUNT DATABASE](/ja/dbms/backup/mount/) · [MOUNT TABLE](/ja/dbms/backup/mount-table/) · 個別 DB またはテーブル専用です。

[Standard · DISK / S3](/ja/dbms/backup/) · [Cluster](/ja/dbms/reference/support-scope-constraints/backup-mount/) · [互換性](/ja/dbms/backup/migration/)

## 関連文書 {#related-documentation}

- [バックアップイメージの選択と復旧検証](/ja/dbms/operations/admin/backup-restore-mount/)
- [GRANT/REVOKE によるバックアップとマウントの権限管理](/ja/dbms/sql/syntax/user-auth-syntax/#grant-revoke)

## SHOW BACKUP {#show-backup}

{{< sql_syntax name="backup-show" >}}

[SHOW BACKUP](/ja/dbms/backup/show/) · [V$BACKUP_HISTORY](/ja/dbms/reference/system-catalog/backup/#history)

```sql
SHOW BACKUP;
SHOW BACKUP '/backup/sales';
SHOW BACKUP '/backup/sales/inc1';
SHOW BACKUP POLICIES;
```

## VERIFY / DROP / RECLAIM {#manage-backup}

{{< sql_syntax name="backup-manage" >}}

[VERIFY](/ja/dbms/backup/verify/) · [DROP / RECLAIM](/ja/dbms/backup/cleanup/) · SYS

```sql
VERIFY BACKUP '/backup/sales/inc1';
-- DROP BACKUP '/backup/sales/full';
-- RECLAIM BACKUP '/backup/sales';
```

## MOUNT / UMOUNT TABLE {#mount-table}

{{< sql_syntax name="mount-table" >}}

{{< sql_syntax name="umount-table" >}}

```text
MOUNT TABLE [owner.]table_name [AS alias] IN DATABASE 'path';
UMOUNT TABLE alias IN DATABASE 'path';
```

[テーブルマウントと権限](/ja/dbms/backup/mount-table/)

## BACKUP POLICY {#policy}

{{< sql_syntax name="backup-policy" >}}

{{< sql_syntax name="backup-policy-actions" >}}

```text
CREATE BACKUP POLICY name
  ON {DATABASE [db_name] | TABLE [[db_name.]owner.]table_name}
  INTO {DISK | S3} = 'parent_path'
  {EVERY n unit [AT 'HH:MM:SS'] | CRON 'minute hour day month weekday'}
  [FULL EVERY n RUNS] [RETAIN n DAYS] [KEEP LAST n]
  [WITH (COMPRESSION = {NONE | LZ4}, PARALLEL = n)];
ALTER BACKUP POLICY name {ENABLE | DISABLE};
EXECUTE BACKUP POLICY name;
DROP BACKUP POLICY name;
```

[自動ポリシーと保持規則](/ja/dbms/backup/policy/) · SYS
