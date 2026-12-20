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
> GRANT MOUNT  ON DATABASE MACHBASEDB TO user_name;
> ```

---

## BACKUP {#backup}

{{< sql_syntax name="backup" >}}

{{< sql_syntax name="incremental" >}}

### 論理データベースのバックアップ {#logical-database-backup}

{{< dbms_since "v8.7.0" >}}

Standard Edition ではアクティブな論理データベースを 1 つ指定します。例えば工場 A の履歴だけを新しいデータベースに復元する場合は、元の `factory_a` を指定します。

```sql
backup_logical_database_stmt ::=
    'BACKUP DATABASE' database_name
    [ 'FROM' datetime_expr 'TO' datetime_expr ]
    'INTO DISK' '=' 'backup_path'
```

```sql
BACKUP DATABASE factory_a INTO DISK = '/backup/factory_a_20260806';
```

複数のアクティブなデータベースを含むインスタンス全体のイメージは、論理 `MOUNT` や `RESTORE DATABASE` の入力に使えません。`BACKUP DATABASE factory_a AFTER ...` のように名前の後に `AFTER` を付けないでください。増分バックアップには次の専用構文を使います。

### フルバックアップ {#full-backup}

```sql
backup_database_stmt ::=
    'BACKUP DATABASE INTO DISK' '=' 'backup_path'
```

現在の接続先とバックアップ範囲を確認してから実行します。サーバーを稼働させたままバックアップできます。次の例では絶対パスと相対パスをそれぞれ示します。必要な方法を 1 つ選びます。

```sql
-- 絶対パスでフルバックアップ
BACKUP DATABASE INTO DISK = '/backup/machbase_20240101';

-- 相対パス（$MACHBASE_HOME/dbs基準）
BACKUP DATABASE INTO DISK = 'backup_20240101';
```

- `backup_path` がすでに存在するとエラーになります。日付などを含む一意の名前を使用してください。
- バックアップが完了してコマンドの応答が返るまで待ちます。`IMPORT MODE` は付けません。

### 増分バックアップ {#incremental-backup}

```sql
backup_incremental_stmt ::=
    'BACKUP DATABASE AFTER' 'previous_backup_path'
    'INTO DISK' '=' 'backup_path'
```

`AFTER` には先行する全体または増分バックアップのディレクトリパスを文字列で指定します。LSN 番号は指定できません。復元に必要なので以前のバックアップをすべて保持します。保存方式はテーブルの種類によって異なります。TRANSACTION のストレージは増分イメージにもバックアップ時点の完全なスナップショットとして含まれます。変更行の差分だけで必要容量を見積もらないでください。[TRANSACTION のバックアップ検証](/ja/dbms/tables/transaction/backup-restore-mount/)で、バックアップと現在のデータを検索して比べられます。

```sql
-- フルバックアップ後の変更の増分バックアップ
BACKUP DATABASE AFTER '/backup/machbase_20240101'
INTO DISK = '/backup/incr_20240102';
```

### 期間バックアップ {#time-range-backup}

```sql
backup_period_stmt ::=
    'BACKUP DATABASE'
    'FROM' datetime_expr 'TO' datetime_expr
    'INTO DISK' '=' 'backup_path'
```

TAG は `BASETIME`、LOG は `_ARRIVAL_TIME` を基準に行を選びます。次の例では終了時刻の 2 月 1 日 0 時ちょうどの行も範囲に入る場合があります。1 月分だけが必要なら、終了境界の精度と実際のデータを照合してください。開始時刻と終了時刻は異なる必要があり、終了時刻には開始時刻より遅い時刻を指定します。

```sql
BACKUP DATABASE
FROM TO_DATE('2024-01-01','YYYY-MM-DD')
TO   TO_DATE('2024-02-01','YYYY-MM-DD')
INTO DISK = '/backup/period_jan';
```

{{< dbms_since "v9.0.0" >}}

Standard で開始時刻を 1970 年 1 月 1 日 00 時 00 分 00 秒 UTC に設定すると、ちょうどその時刻の行は除外されます。TAG を含む期間指定バックアップやそのチェーン内の増分を次の増分の親に指定すると、`ERR-01654` が発生します。[期間指定と増分の接続規則](/ja/dbms/operations/admin/backup-restore-mount/#backup-period)を確認してください。

### テーブルのバックアップ {#table-backup}

```sql
backup_table_stmt ::=
    'BACKUP TABLE' table_name
    [ 'FROM' datetime_expr 'TO' datetime_expr | 'AFTER' 'previous_backup_path' ]
    'INTO DISK' '=' 'backup_path'
```

特定のテーブルのバックアップを作成し、`MOUNT DATABASE` で確認します。テーブル単位のイメージは `machadmin -r` の入力に使用できません。[期間を指定した TAG の例](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)で元の 3 行のうち 2 行だけが残ることを確認できます。

```sql
BACKUP TABLE sensor_log INTO DISK = '/backup/sensor_log_20240101';
```

---

## RESTORE {#restore}

{{< sql_syntax name="restore" >}}

{{< dbms_since "v8.7.0" >}} **Standard Edition での論理復元**

サーバーを稼働させたまま名前を指定して論理データベースを復元します。別名で復元すると既存データを残したまま比較できます。以下の 2 つの例は別々に実行します。

```sql
restore_database_stmt ::=
    'RESTORE DATABASE' database_name 'FROM DISK' '=' 'backup_path'
    [ 'REMAP OWNER' old_owner 'TO' new_owner ] ...
    [ 'INCLUDING STAGES' ]
    [ 'REPLACE' ]
```

{{< dbms_since "v9.0.0" >}} **INCLUDING STAGES**

別の論理 DB に復元する場合、ステージは既定で無効です。SYS が外部パス、プロファイル、アカウントを確認した場合だけ `INCLUDING STAGES` を指定します。すべての `REMAP OWNER` の後、`REPLACE` の前に置きます。[有効状態の確認](/ja/dbms/files/stage/operations/#restore)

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

`RESTORE DATABASE` は SYS 専用です。未対応のオブジェクトや所有者の競合により復元全体が失敗する場合があります。成功後もデータベースとテーブルの権限は自動で引き継がれないため、必要な権限だけを再付与し、業務アカウントで検索結果を確認します。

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

基点の全体バックアップとそれに続く増分バックアップがすべて必要です。`machadmin -e` で対象サーバーの停止を確認し、**全体復元と同じ条件を満たす空の復元先**で次のコマンド 1 つだけを実行します。全体バックアップから順に個別適用する必要はありません。

```bash
machadmin -r /backup/incr_20240103
```

終了コードと復元の成功を確認してから `machadmin -u` を実行します。途中のバックアップがない場合やエラーが残る場合は中断し、最後に検証したチェーンを確認してください。[全体バックアップから増分までの実習と結果](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)も参照してください。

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

```sql
mount_database_stmt ::=
    'MOUNT DATABASE' 'backup_database_path' 'TO' mount_name
```

サーバーの稼働中に単一カタログのバックアップを読み取り専用でマウントします。マウントしたデータベースには `USE` で切り替えられません。以下の絶対パスと相対パスの例は同じ別名を使うため、どちらか一方だけを実行してください。

- `backup_database_path` には DISK 方式で作成したバックアップディレクトリのパスを指定します。
- `mount_name` は読み取り専用のバックアップに付ける別名です。アクティブなデータベースや他のマウントと重複しない名前を指定します。

```sql
-- 絶対パスでマウント
MOUNT DATABASE '/backup/machbase_20240101' TO backup_db;

-- 相対パス（$MACHBASE_HOME/dbs基準）
MOUNT DATABASE 'machbase_20240101' TO backup_db;
```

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

| 項目 | 説明 |
|------|------|
| マウントデータベースへの書き込み | 不可（読み取り専用） |
| IBFILE 方式バックアップのマウント | 不可（DISK 方式だけマウント可能） |
| バージョン互換性 | バックアップデータベースと現在のサーバーのメタバージョンに互換性が必要 |
| TAG の期間指定イメージ | 9.0 Standard では `BACKUP DATABASE FROM … TO` のイメージをオフラインで復元可能。`BACKUP TABLE` のイメージはマウントして確認 |
| Cluster Edition | 複数論理データベース、MOUNT/UMOUNT、`machadmin -r` は未対応 |

---

## 関連文書 {#related-documentation}

- [バックアップイメージの選択と復旧検証](/ja/dbms/operations/admin/backup-restore-mount/)
- [GRANT/REVOKE によるバックアップとマウントの権限管理](/ja/dbms/sql/syntax/user-auth-syntax/#grant-revoke)
