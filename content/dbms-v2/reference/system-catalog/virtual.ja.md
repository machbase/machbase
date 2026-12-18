---
type: dbms-v2
title: "目的別に選ぶ V$ ビュー"
weight: 20
toc: true
original: /ja/dbms/reference/system-catalog/virtual/
description: "セッションと実行中の文を対応づけ、サーバーの適用値、ディスク使用率、ライセンスの確認時刻を照合します。"
nextstep: reference/system-catalog/virtual-table-full
---

{{< v2-lookup "作業に合ったビューを探す" "例）ストレージ、セッション、V$INSERT" >}}

接続は開いていてもクエリは終了している場合があり、直前に保存した値が最後の容量点検に反映されていないこともあります。まず **どの接続のどの時点** を見ているのかを特定してください。

{{< dbms_since >}}

| 知りたい時点 | 最初の確認 | 続けて比較 |
|---|---|---|
| 現在開いている接続 | [V$SESSION](#vsession) の `ID`、`CLOSED` | [V$STMT](#vstmt) の `SESS_ID` と文の状態 |
| 直近の検査またはエラー収集付きのロード | 同じ接続の [V$INSERT_RESULT](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-result) | `STATUS` と `APPLY_STATUS`、入力元と対象の件数 |
| サーバー起動時と現在の接続の設定 | [V$PROPERTY](#vproperty) の `VALUE` と `DEFLT` | 接続ごとの `QUERY_TIMEOUT`、`SQL_LOGGING` |
| 直近の容量点検 | [V$LICENSE_INFO](#vlicense_info) | [ファイルシステムの使用率](#vstorage_usage)との用途の違い |
| 保持ポリシーが処理した時点 | [V$RETENTION_JOB](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vretention_job) | 予定時刻と直近の削除基準時刻 |

仮想テーブルは読み取り専用です。0 行が返った場合は、対象データベース、照会アカウント、同じ接続を使い続けているか、対象の処理がまだ実行中かを確認してください。

## 仮想テーブル一覧 {#virtual-tables}

| カテゴリー | テーブル名 | 説明 |
|---------|------------|------|
| セッション/システム | `V$VERSION` | サーバーバージョン情報 |
| セッション/システム | `V$SESSION` | 現在の接続セッション一覧 |
| ロード | [`V$INSERT_RESULT`](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-result) | 検証・ロード結果 |
| ロード | [`V$INSERT_ERRORS`](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-errors) | 拒否行の詳細 |
| ロード | [`V$INSERT_ERROR_SUMMARY`](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vinsert-error-summary) | 原因別の拒否件数 |
| データベース | `V$DATABASES` | アクティブ/マウント済みデータベースの状態 |
| データベース | `V$DATABASE_OPERATIONS` | データベースのライフサイクル操作履歴 |
| セッション/システム | `V$STMT` | 実行中の SQL 文 |
| セッション/システム | `V$PROPERTY` | 現在のサーバー設定値 |
| セッション/システム | `V$SYSMEM` | システムのメモリ使用量 |
| セッション/システム | `V$SYSSTAT` | システム統計情報 |
| セッション/システム | `V$SYSTIME` | システム時間統計 |
| ストレージ | `V$STORAGE` | ストレージファイルサイズの概要 |
| ストレージ | `V$STORAGE_USAGE` | ディスク使用量と使用率の上限 |
| ストレージ | `V$STORAGE_TABLES` | テーブル別のストレージ使用量 |
| ストレージ | `V$STORAGE_MOUNT_DATABASES` | マウント済みバックアップデータベース |
| タグ Rollup | `V$ROLLUP` | Rollup ジョブの状態 |
| TAG テーブル | `V$<TABLE>_STAT` | テーブル別のタグ・軸統計。実際の名前は TAG テーブル名から生成 |
| ライセンス | `V$LICENSE_INFO` | ライセンス情報 |
| 内部同期 | [V$MUTEX](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vmutex) | サーバー内部のミューテックス状態。特定の業務行をロックする接続の一覧には使わない |
| キャッシュ | [V$PVO_CACHE_STAT](/ja/dbms-v2/reference/configuration/pvo-cache/#checking-cache-settings) | Standard の実行計画の再利用とメモリ使用状況 |
| 検索 | [V$TEXT_INDEXES](/ja/dbms-v2/reference/system-catalog/search-indexes/#vtext_indexes), [V$VECTOR_INDEXES](/ja/dbms-v2/reference/system-catalog/search-indexes/#vvector_indexes) | BM25、HNSW、IVF の状態と未反映のデータ |
| 検索 | [V$VECTOR_IVF_MEMORY](/ja/dbms-v2/reference/system-catalog/search-indexes/#ivf-memory) | IVF 全体のメモリ予約量、使用量、残存量 |

`V$<TABLE>_STAT` は TAG テーブルごとに動的に作成されるため、固定のグローバル仮想テーブル一覧とは区別します。時間軸・距離軸別の列名と型は [TAG 別統計ビュー](/ja/dbms-v2/tables/tag/query-analysis/#tag-stat-axis-schema)を参照してください。

## V$VERSION {#vversion}

サーバーバージョン情報を参照します。

| 列名 | 説明 |
|----------|------|
| `BINARY_SIGNATURE` | サーバーバージョン文字列 |

```sql
SELECT binary_signature FROM v$version;
```

9.0 でセーブポイントの対応も一緒に確認するには、次の 3 列を読み取ります。

```sql
SELECT edition, binary_signature, tx_savepoints FROM v$version;
```

`TX_SAVEPOINTS` は[セーブポイント機能](/ja/dbms-v2/tables/transaction/transaction/#transaction-savepoints)の対応を示します。Standard は 1、Cluster は 0 です。現在有効なセーブポイントの数とは区別してください。`EDITION` はサーバーのエディションです。具体的なライセンスの種類は [V$LICENSE_INFO](#vlicense_info) で確認します。

## V$DATABASES {#vdatabases}

アクティブなデータベースと読み取り専用で接続したバックアップを区別します。`DATABASE_ID` は論理データベースを、`TABLESPACE_ID` は格納領域を識別します。

| 列 | 説明 |
|------|------|
| `DATABASE_ID` | 論理データベース識別子 |
| `SOURCE_DATABASE_ID` | マウント済みバックアップの元のデータベース識別子 |
| `NAME` | データベース名またはマウントのエイリアス |
| `KIND` | `ACTIVE` または `MOUNTED` |
| `ACCESS_MODE` | `READ_WRITE` または `READ_ONLY` |
| `CAN_USE` | `USE` で選択できるかどうか |
| `STATE` | ライフサイクルの状態 |
| `IS_DEFAULT` | 既定の `MACHBASEDB` かどうか |

```sql
SELECT database_id, name, kind, access_mode, can_use, state, is_default
  FROM v$databases
 ORDER BY database_id;
```

`KIND` が `MOUNTED` なら[接続したバックアップのパスとデータ範囲](/ja/dbms-v2/reference/system-catalog/vstorage-mount/)を確認してください。読み取り専用の別名から元データを変更することはできません。使用する DB が見当たらない場合は、接続アカウント、[複数 DB の権限](/ja/dbms-v2/operations/admin/multi-database/)、現在の DB を照合します。

## V$DATABASE_OPERATIONS {#vdatabase_operations}

`CREATE`、`ALTER`、`DROP`、`BACKUP`、`RESTORE`、`MOUNT`、`UMOUNT` 操作の状態とエラーを照会します。`FAILED_NEEDS_ACTION` の場合は実際の `V$DATABASES` の状態とサーバーログを一緒に確認してください。

| 列 | 説明 |
|------|------|
| `OPERATION_ID` | 操作識別子 |
| `DATABASE_ID` | 対象論理データベース識別子 |
| `DATABASE_NAME` | 対象データベース名 |
| `STATE` | 操作状態 |
| `LAST_ERROR` | 失敗原因 |
| `CREATED_AT` | 作成時刻 |
| `UPDATED_AT` | 最終変更時刻 |

```sql
SELECT operation_id, database_name, state, last_error
  FROM v$database_operations
 ORDER BY operation_id DESC;
```

最近の操作がなければ 0 行の場合があります。現在の接続状態は上記の `V$DATABASES` で、操作ごとの原因はここの `OPERATION_ID` と `LAST_ERROR` で確認します。同じ操作を繰り返す前に、先に両方の結果を比較してください。

## V$SESSION {#vsession}

現在の接続セッションの一覧と状態を表示します。

| 列名 | 説明 |
|----------|------|
| `ID` | セッション識別子 |
| `CLOSED` | 接続が閉じているかどうか（0 はアクティブ） |
| `USER_ID` | ユーザー識別子 |
| `LOGIN_TIME` | 接続時刻 |
| `CLIENT_TYPE` | 接続クライアントのタイプ |
| `USER_NAME` | ユーザー名 |
| `USER_IP` | ユーザー IP アドレス |
| `SQL_LOGGING` | セッションの SQL トレースログ用ビットマスクです。初期値はサーバーの設定値（既定値 `11`）を継承します。[SET SQL_LOGGING](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging)を参照してください。 |
| `IDLE_TIMEOUT` | アイドル状態のセッションを終了するまでの時間（秒） |
| `QUERY_TIMEOUT` | クエリ実行と応答待ちの制限時間（秒）。9.0 では DML ロック待ちも含む |
| `DDL_LOCK_TIMEOUT` | Standard 専用の DDL ロック待ち時間（秒）。0 は競合時に即座にエラー |
| `CURRENT_DB_ID`, `CURRENT_DB_NAME` | 現在の接続が使用する論理 DB の識別子と名前 |
| `TIMEZONE`, `TIMEZONE_OFFSET` | 接続のタイムゾーンと現在の UTC からの時差（秒） |

```sql
-- 現在のアクティブセッション一覧
SELECT id, user_name, user_ip, client_type, login_time
  FROM v$session
 WHERE closed = 0
 ORDER BY login_time;
```

`V$PROPERTY.VALUE` で現在のサーバー設定値を確認します。`V$SESSION` の各行は、該当するセッションのビットマスクを示します。

```sql
SELECT NAME, VALUE FROM V$PROPERTY WHERE NAME = 'SQL_LOGGING';
SELECT ID, SQL_LOGGING FROM V$SESSION;
```

### サーバーの既定値と既存の接続を比較する {#compare-server-defaults-with-existing-connections}

サーバーの設定を変更しても、プールに既存の接続が残っていたり、アプリがセッション設定を変更していたりする場合があります。以下は 9.0 Standard でサーバーと接続の値を並べて確認する手順です。

```sql
SELECT name, value, deflt FROM v$property
WHERE name IN ('SQL_LOGGING', 'SESSION_QUERY_TIMEOUT_SEC',
               'SESSION_IDLE_TIMEOUT_SEC', 'DDL_LOCK_TIMEOUT')
ORDER BY name;

SELECT id, current_db_name, sql_logging, query_timeout, idle_timeout, ddl_lock_timeout
FROM v$session WHERE closed = 0 ORDER BY id;
```

たとえばサーバーの既定値が `SQL_LOGGING=11` で既存の接続だけが異なるなら、[セッションの SQL ログ](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging)設定を確認してください。`QUERY_TIMEOUT` と `IDLE_TIMEOUT` が 0 なら 2 つの制限時間は解除されています。`DDL_LOCK_TIMEOUT` が 0 なら競合した DDL は待機しません。Cluster では `DDL_LOCK_TIMEOUT` を除いて確認してください。

## V$STMT {#vstmt}

現在実行中または待機中の SQL 文の情報を表示します。

| 列名 | 説明 |
|----------|------|
| `ID` | クエリ識別子 |
| `SESS_ID` | クエリを実行したセッションの識別子 |
| `STATE` | クエリ状態 |
| `RECORD_SIZE` | SELECT 実行時の結果レコードサイズ |
| `QUERY` | クエリのテキスト |

```sql
-- 実行中のクエリの確認
SELECT id, sess_id, state, query
  FROM v$stmt
 WHERE state LIKE 'Execute in progress%'
    OR state LIKE 'Fetch in progress%'
    OR state LIKE 'Append in progress%';
```

上記の条件は、実行、結果取得、Append が **進行中** の場合だけを選びます。たとえば `Fetch prepared` の状態は対象外です。0 行でも接続者がいないとは限りません。次の例では SQL 本文を表示せずにアクティブなセッションと文を関連付けます。

```sql
SELECT s.id AS session_id, s.current_db_name, q.id AS stmt_id, q.state
FROM v$session s JOIN v$stmt q ON q.sess_id = s.id
WHERE s.closed = 0
ORDER BY s.id, q.id LIMIT 10;
```

`SESSION_ID` が同じ行が複数あれば、同じ接続で開いた文を個別に確認してください。文がない接続はこの内部結合の結果に含まれません。接続自体は `V$SESSION` で確認します。Cluster ではノード名も照合します。結果を外部に共有する場合は、ユーザーのアドレス、文の原文、入力値を隠してください。

## V$PROPERTY {#vproperty}

`VALUE` はサーバーへの適用値、`DEFLT` は組み込み既定値です。接続ごとに変更したタイムアウトは `V$SESSION` で確認してください。名前が表示されても、[互換性のために値だけを保持する設定](/ja/dbms-v2/reference/configuration/configuration/#collector_timeout_sec)があります。

| 列名 | 説明 |
|----------|------|
| `NAME` | プロパティ名 |
| `VALUE` | 現在の設定値 |
| `TYPE` | データ型 |
| `DEFLT` | 既定値 |
| `MIN` | 最小 |
| `MAX` | 最大 |

```sql
-- 特定設定値の確認
SELECT name, value, deflt
  FROM v$property
 WHERE name IN ('PORT_NO', 'TRACE_LOG_LEVEL', 'MAX_SESSION_COUNT');

-- デフォルト値と異なる設定のみ参照
SELECT name, value, deflt
  FROM v$property
 WHERE value <> deflt
 ORDER BY name;
```

2 番目の照会は `<>` で現在値と既定値が異なる項目を探します。サーバーが既定値で動作している項目は結果に含まれません。特定の設定を探すときは、最初の照会のように名前を指定し、現在値と既定値を一緒に確認してください。

## 8.7.0 以降で非対応のカタログ {#removed-catalogs-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

以下のカタログは 8.5 系で使用します。移行先とアップグレード後の確認手順は [8.7.0 で削除された機能](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-870)を参照してください。

| 機能 | カタログ | サポート状況 |
|---|---|---|
| DB HTTP/REST | `V$HTTP_STATUS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| Result Cache | `V$RS_CACHE_LIST`, `V$RS_CACHE_STAT` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| STREAM SQL | `SYS_STREAM_STMTS`, `V$STREAMS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

従来の列と照会例は[システムカタログ](/ja/dbms-8.5/configuration/virtual-table/)で確認してください。

## V$STORAGE_USAGE {#vstorage_usage}

`DBS_PATH` があるファイルシステムの使用状況です。同じファイルシステム上のほかのアプリケーションのデータも含まれる場合があります。Express が検索制限に使う DBS ファイルの合計は[別の基準](/ja/dbms-v2/operations/license/#thresholds)で集計します。

| 列名 | 説明 |
|----------|------|
| `TOTAL_SPACE` | データディレクトリを含むファイルシステムの総容量（MiB） |
| `USED_SPACE` | 該当ファイルシステムの使用量（MiB） |
| `USED_RATIO` | 使用率（%） |
| `RATIO_CAP` | 使用率の上限（%）。`DISK_USED_RATIO_CAP=0` なら 100 と表示 |

```sql
SELECT total_space, used_space, used_ratio, ratio_cap
  FROM v$storage_usage;
```

### RATIO_CAP が 100 と表示された場合 {#when-ratio-cap-shows-100}

```sql
SELECT name, value, deflt FROM v$property
WHERE name IN ('DISK_USED_RATIO_CAP', 'DBS_PATH') ORDER BY name;
```

`DISK_USED_RATIO_CAP` の既定値 0 は、設定による使用率制限を適用しないという意味です。このとき `RATIO_CAP` は 100 と表示されます。実際にディスクに空きがある保証はありません。Standard で 1～99 を指定すると、`USED_RATIO` がその割合に達したときに入力とインデックス構築に影響します。Cluster で指定できる値は 0 だけです。

| 症状 | 照合する値 |
|---|---|
| 入力・インデックス構築が停止 | `USED_RATIO`、設定した `DISK_USED_RATIO_CAP`、実際の空き容量、ログ |
| 既定の Express で新しい SELECT が遮断される | [エラー 3038 と直近の成功点検ログ](/ja/dbms-v2/troubleshooting/express-3038/)。遮断中はこの照会も実行不可 |
| 特定テーブルが占める容量を調べる | [V$STORAGE_TABLES](/ja/dbms-v2/reference/system-catalog/virtual-table-full/#vstorage_tables) の ID とテーブルスペースを [M$SYS_TABLES](/ja/dbms-v2/reference/system-catalog/meta/#msys_tables) と比較 |

## V$SYSMEM {#vsysmem}

システムのメモリ使用量を参照します。

| 列名 | 説明 |
|----------|------|
| `ID` | メモリマネージャー識別子 |
| `NAME` | メモリマネージャー名 |
| `USAGE` | 現在の使用量 |
| `MAX_USAGE` | 記録された最大使用量 |

```sql
SELECT name, usage, max_usage
  FROM v$sysmem
 ORDER BY usage DESC;
```

`USAGE` は該当管理項目が現在使用するバイト数です。`MAX_USAGE` は観測された最大値です。時点の違う最大値を合計して、サーバー全体の最大使用量として表示しないでください。[サーバーのメモリ上限](/ja/dbms-v2/reference/configuration/configuration/#memory-budget)と OS から見えるプロセスメモリも区別します。

## V$LICENSE_INFO {#vlicense_info}

サーバーのライセンス情報を参照します。

| 列名 | 説明 |
|----------|------|
| `ID` | ライセンス ID |
| `ISSUE_DATE` | 発行日 |
| `TYPE` | ライセンスタイプ |
| `CUSTOMER` | 顧客名 |
| `PROJECT` | プロジェクト名 |
| `INSTALL_DATE` | インストール日 |
| `VIOLATE_STATUS` | ライセンス違反状態 |
| `VIOLATE_MSG` | ライセンス違反メッセージ |

```sql
SELECT id, type, customer, issue_date,
       install_date, violate_status, violate_msg
  FROM v$license_info;
```

Express では `VIOLATE_STATUS` が 0 でも、使用量が警告の範囲内の場合があります。`VIOLATE_MSG` に表示される DBS 使用量は最後に成功した点検時点の値です。[容量別の警告と制限](/ja/dbms-v2/operations/license/#thresholds)で基準値と遮断の境界を照合します。診断を共有するときは顧客名、ライセンス ID、プロジェクト名を除いてください。

## 全仮想テーブル一覧の確認 {#listing-all-virtual-tables}

```sql
-- 現在のサーバーで参照できる全V$仮想テーブル一覧
SELECT name
  FROM v$tables
 WHERE name LIKE 'V$%'
 ORDER BY name;
```

> 仮想テーブルは読み取り専用です。Cluster Edition でのみ提供するテーブル（V$NODE_STATUS、V$REPLICATION など）は、Standard Edition では参照できません。

## 9.0.0 のカタログ変更 {#removed-catalogs-900}

| カタログ項目 | 従来の用途 | サポート状況 |
| --- | --- | --- |
| `SYS_COLLECTORS` | 登録済み Collector | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SYS_COLLECTORMANAGERS` | Collector マネージャーと接続先 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `V$SESSION.TRANSACTION_BUSY_TIMEOUT_MS` | 8.7 のセッション書き込み待機時間（ミリ秒） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

[9.0.0 以降でサポートされない機能](/ja/dbms-v2/reference/support-scope-constraints/compatibility-version/#removed-features-900)
