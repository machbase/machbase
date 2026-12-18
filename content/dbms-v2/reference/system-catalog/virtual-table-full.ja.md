---
type: dbms-v2
title: "V$ 仮想テーブルの列一覧"
weight: 90
toc: true
original: /ja/dbms/reference/system-catalog/virtual-table-full/
description: "ビュー名や列名を検索し、対象範囲、単位、判断基準を確認します。利用できるビューはエディションによって異なります。"
nextstep: reference/system-catalog/search-indexes
---

{{< v2-lookup "仮想テーブルをすばやく検索" "例）V$LICENSE_INFO、READ_REJECTED、V$ROLLUP" >}}

{{< dbms_since >}}

どの数値が変化したのか確認するには、名前、時刻、単位を組み合わせて読みます。上の検索欄で `QUERY_TIMEOUT` のように列名を検索するか、以下で作業を選んでください。`V$` は読み取り専用です。利用できるビューはサーバーのバージョンとエディションによって異なります。

| 必要な情報 | 最初に確認 | 併せて照合する値 |
|---|---|---|
| 実行中のクエリ | [V$SESSION](#vsession) | [V$STMT](#vstmt) の `SESS_ID` とセッションの `ID` |
| 設定が異なる理由 | [V$PROPERTY](#vproperty) | 組み込み既定値 `DEFLT`、現在値 `VALUE`、接続ごとの設定 |
| 入力から抜けた行 | [V$INSERT_RESULT](#vinsert-result) | [エラー詳細](#vinsert-errors)と[原因別の合計](#vinsert-error-summary) |
| ディスクの実際の使用率 | [V$STORAGE_USAGE](#vstorage_usage) | [テーブル別の容量](#vstorage_tables)、[ライセンス状態](#vlicense_info) |
| 過去の値が削除されたか | [V$RETENTION_JOB](#vretention_job) | [ポリシーの定義](/ja/dbms-v2/reference/system-catalog/meta/#mretention)と削除基準時刻 |
| 時間別の平均が合わない | [V$ROLLUP](#vrollup) | [元データと集計の照合](/ja/dbms-v2/tables/rollup/rollup-rebuild/)と各ジョブの稼働状態 |
| 保守文書が検索結果に出ない | [検索インデックス](#search-status) | 公開済み世代、未反映行、IVF プールの上限 |
| 正しいバックアップが接続されているか | [V$STORAGE_MOUNT_DATABASES](#vstorage_mount_databases) | [V$DATABASES](#vdatabases) の `KIND` と別名 |

実際のインストール環境にある名前は [V$TABLES と V$COLUMNS](/ja/dbms-v2/reference/system-catalog/) で探します。ユーザーの TAG テーブルごとに作成される `V$<TABLE>_STAT` については、[時間軸・距離軸の統計構造](/ja/dbms-v2/tables/tag/query-analysis/#tag-stat-axis-schema)を確認してください。

## 目次 {#contents}

<details><summary>ビュー名別の全目次を開く</summary>

* [V$INSERT_RESULT](#vinsert-result)
* [V$INSERT_ERRORS](#vinsert-errors)
* [V$INSERT_ERROR_SUMMARY](#vinsert-error-summary)
* [セッションとシステム](#sessionsystem)
  * [V$PROPERTY](#vproperty)
  * [V$SESSION](#vsession)
  * [V$SESMEM](#vsesmem)
  * [V$SESSTAT](#vsesstat)
  * [V$SESTIME](#vsestime)
  * [V$SYSMEM](#vsysmem)
  * [V$SYSSTAT](#vsysstat)
  * [V$SYSTIME](#vsystime)
  * [V$STMT](#vstmt)
  * [V$VERSION](#vversion)
  * [V$DATABASES](#vdatabases)
  * [V$DATABASE_OPERATIONS](#vdatabase_operations)
  * [V$NEO\_SESSION](#vneo_session)
  * [V$NEO\_STMT](#vneo_stmt)
* [検索インデックスと IVF メモリ](#search-status)
  * [V$TEXT_INDEXES](#vtext_indexes)
  * [V$VECTOR_INDEXES](#vvector_indexes)
  * [V$VECTOR_IVF_MEMORY](#vvector_ivf_memory)
* [PVO ステートメントキャッシュ](#pvo-statement-cache)
  * [V$PVO\_CACHE\_STAT](#vpvo_cache_stat)
  * [V$PVO\_CACHE\_LIST](#vpvo_cache_list)
* [ストレージとキャッシュ](#storage)
  * [V$STORAGE](#vstorage)
  * [V$STORAGE\_MOUNT\_DATABASES](#vstorage_mount_databases)
  * [V$CACHE](#vcache)
  * [V$CACHE\_OBJECTS](#vcache_objects)
  * [V$STORAGE\_DC\_TABLESPACES](#vstorage_dc_tablespaces)
  * [V$STORAGE\_DC\_TABLESPACE\_DISKS](#vstorage_dc_tablespace_disks)
  * [V$STORAGE\_DC\_DWFILES](#vstorage_dc_dwfiles)
  * [V$STORAGE\_DC\_PAGECACHE](#vstorage_dc_pagecache)
  * [V$STORAGE\_DC\_PAGECACHE\_LRU\_LST](#vstorage_dc_pagecache_lru_lst)
  * [V$STORAGE\_USAGE](#vstorage_usage)
  * [V$STORAGE\_TABLES](#vstorage_tables)
* [LOG テーブルとディスク列](#log-table)
  * [V$STORAGE\_DC\_TABLES](#vstorage_dc_tables)
  * [V$STORAGE\_DC\_TABLES\_STAT](#vstorage_dc_tables_stat)
  * [V$STORAGE\_DC\_TABLE\_COLUMNS](#vstorage_dc_table_columns)
  * [V$STORAGE\_DC\_TABLE\_COLUMN\_PARTS](#vstorage_dc_table_column_parts)
  * [V$STORAGE\_DC\_TABLE\_INDEXES](#vstorage_dc_table_indexes)
* [LSM インデックス](#lsmlog-structured-merge-index)
  * [V$STORAGE\_DC\_LSMINDEX\_LEVEL\_PARTS](#vstorage_dc_lsmindex_level_parts)
  * [V$STORAGE\_DC\_LSMINDEX\_LEVEL\_PARTS\_CACHE](#vstorage_dc_lsmindex_level_parts_cache)
  * [V$STORAGE\_DC\_LSMINDEX\_LEVELS](#vstorage_dc_lsmindex_levels)
  * [V$STORAGE\_DC\_LSMINDEX\_FILES](#vstorage_dc_lsmindex_files)
  * [V$STORAGE\_DC\_LSMINDEX\_AGER\_JOBS](#vstorage_dc_lsmindex_ager_jobs)
* [VOLATILE と LOOKUP の共有領域](#volatile-table)
  * [V$STORAGE\_DC\_VOLATILE\_TABLE](#vstorage_dc_volatile_table)
* [TAG テーブルとキャッシュ](#tag-table)
  * [V$STORAGE\_TAG\_TABLES](#vstorage_tag_tables)
  * [V$STORAGE\_TAG\_CACHE](#vstorage_tag_cache)
  * [V$STORAGE\_TAG\_CACHE\_BASE](#vstorage_tag_cache_base)
  * [V$STORAGE\_TAG\_CACHE\_OBJECTS](#vstorage_tag_cache_objects)
  * [V$STORAGE\_TAG\_TABLE\_FILES](#vstorage_tag_table_files)
  * [V$STORAGE\_TAG\_INDEX](#vstorage_tag_index)
* [TAG の区間集計](#tag-rollup)
  * [V$ROLLUP](#vrollup)
* [ライセンス](#license)
  * [V$LICENSE\_INFO](#vlicense_info)
* [ミューテックス待ち](#mutex)
  * [V$MUTEX](#vmutex)
  * [V$MUTEX\_WAIT\_STAT](#vmutex_wait_stat)
* [Cluster の状態と複製](#cluster)
  * [V$NODE\_STATUS](#vnode_status)
  * [V$DDL\_INFO](#vddl_info)
  * [V$REPLICATION](#vreplication)
  * [V$REPL\_SENDER](#vrepl_sender)
  * [V$REPL\_SENDER\_META](#vrepl_sender_meta)
  * [V$REPL\_RECEIVER](#vrepl_receiver)
  * [V$REPL\_RECEIVER\_META](#vrepl_receiver_meta)
  * [V$REPL\_READER](#vrepl_reader)
  * [V$REPL\_READER\_META](#vrepl_reader_meta)
  * [V$REPL\_WRITER](#vrepl_writer)
  * [V$REPL\_WRITER\_META](#vrepl_writer_meta)
* [ビュー一覧、保持、認証](#others)
  * [V$TABLES](#vtables)
  * [V$COLUMNS](#vcolumns)
  * [V$RETENTION\_JOB](#vretention_job)
  * [V$USER\_AUTH\_KEYS](#vuser_auth_keys)

</details>

## ロード診断 {#insert-errors}

検証結果と反映状態は[状態別の対処](/ja/dbms-v2/sql/syntax/validate/#apply)を参照してください。

{{< dbms_since "v9.0.0" >}}

同じ物理接続で直近の `VALIDATE` または `ON ERROR IGNORE` の結果を確認します。検証結果を閉じた後も参照できます。特定できない入力位置、列、値、競合相手などは NULL の場合があります。

| 状況 | 読み方 |
|---|---|
| ファイルを検査した直後 | `EXECUTION_MODE=VALIDATE` かつ `APPLY_STATUS=NOT_APPLIED` なら、実際に保存した行はありません。`STATUS=VALID` は合格、`INVALID` は拒否された行があることを示します。 |
| 正常行だけを保存した | `PARTIAL_SUCCESS` と `COMMITTED` が同時に表示されたら、成功行は確定済みです。[拒否行だけを再準備](/ja/dbms-v2/ingestion/retry/)してください。 |
| 照会が 0 行、または以前の対象名が表示される | 同じ物理接続で実行したか、直前の操作が診断情報を残すロード方式かを確認します。通常のロード後には以前の診断が残ることがあります。 |
| Appender でエラーを受信 | SQL ロード専用ビューには自動記録されません。[Append の成功・失敗件数とエラーコールバック](/ja/dbms-v2/ingestion/append/)を確認してください。 |

`INSERT_ERROR_PREVIEW` は不正な入力の一部を表示するかどうかを決めます。診断件数を収集する条件とは区別してください。接続を再利用する前に必要な情報を保管し、[セッションの診断結果の初期化](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#insert-preview)を確認してください。

```sql
SELECT EXECUTION_ID, EXECUTION_MODE, OPERATION, TARGET_TABLE, TABLE_TYPE,
       STATUS, APPLY_STATUS, SELECT_ROWS, VALID_ROWS, INSERTED_ROWS,
       READ_REJECTED, TARGET_REJECTED, REJECTED_ROWS,
       STORED_ERRORS, OMITTED_ERRORS, FATAL_ERROR_CODE, FATAL_MESSAGE
FROM V$INSERT_RESULT;

SELECT ERROR_STAGE, COLUMN_NAME, REASON, ERROR_COUNT
FROM V$INSERT_ERROR_SUMMARY
ORDER BY ERROR_COUNT DESC, REASON;

SELECT ERROR_NO, SOURCE, START_LINE, SOURCE_ROW, SELECT_ROW,
       ERROR_STAGE, SOURCE_COLUMN, COLUMN_NAME, COLUMN_TYPE,
       REASON, MESSAGE, HINT
FROM V$INSERT_ERRORS
ORDER BY ERROR_NO LIMIT 20;
```

検証が完了すると `SELECT_ROWS = VALID_ROWS + TARGET_REJECTED` になります。拒否された総行数は `REJECTED_ROWS = READ_REJECTED + TARGET_REJECTED` です。読み取り段階で拒否された行は SELECT の出力に含まれません。

[センサー CSV 5 行の実習](/ja/dbms-v2/ingestion/validate-load/#locate)では読み取り段階で 1 行が拒否されます。残りの 4 行のうち LABEL の長さ超過とキー重複の 2 行が拒否され、正常 2 行、拒否は合計 3 行です。元レコードの開始行は `START_LINE` で確認します。`SELECT_ROW` が NULL でも読み取りで拒否された元レコードの開始行が残る場合があります。

### V$INSERT_RESULT {#vinsert-result}

| 列 | 型 | 説明 |
|---|---|---|
| EXECUTION_ID | LONG | 接続内の実行番号 |
| TARGET_TABLE | VARCHAR | 対象テーブル |
| TABLE_TYPE | VARCHAR | 対象テーブル種別 |
| STATUS | VARCHAR | 文の実行結果 |
| APPLY_STATUS | VARCHAR | 対象への反映状態 |
| SELECT_ROWS | LONG | 対象検査に渡した行数 |
| INSERTED_ROWS | LONG | 中断までに挿入できた行数 |
| READ_REJECTED | LONG | 読み取り拒否行数 |
| TARGET_REJECTED | LONG | 対象での拒否行数 |
| STORED_ERRORS | LONG | 保存した詳細件数 |
| OMITTED_ERRORS | LONG | 保存上限を超えた件数 |
| FATAL_ERROR_CODE | INTEGER | 中断エラー番号、なければ NULL |
| FATAL_MESSAGE | VARCHAR | 中断時のエラーメッセージ |
| EXECUTION_MODE | VARCHAR | VALIDATE / LOAD |
| OPERATION | VARCHAR | COPY_FROM / INSERT_SELECT |
| VALID_ROWS | LONG | 検証通過または挿入成功行数 |
| REJECTED_ROWS | LONG | 拒否総数 |

### V$INSERT_ERRORS {#vinsert-errors}

| 列 | 型 | 説明 |
|---|---|---|
| EXECUTION_ID | LONG | 接続内の実行番号 |
| ERROR_NO | LONG | エラー発生順 |
| ERROR_STAGE | VARCHAR | READ / CONVERT / CONSTRAINT / INSERT |
| SOURCE | VARCHAR | 入力パスまたは識別子 |
| SOURCE_ROW | LONG | 0 から始まり、複数ファイルを通して連続するレコード番号 |
| START_LINE | LONG | ファイルごとの開始行、1 始まり |
| SELECT_ROW | LONG | SELECT の出力順。1 から開始し、読み取りエラーは NULL |
| SOURCE_COLUMN | VARCHAR | 入力列名 |
| COLUMN_NAME | VARCHAR | 関連列名 |
| COLUMN_TYPE | VARCHAR | 列の型 |
| COLUMN_INDEX | INTEGER | CSV フィールドまたは SELECT 列位置、1 始まり |
| ERROR_CODE | INTEGER | エラー番号 |
| SQLSTATE | VARCHAR | SQLSTATE |
| REASON | VARCHAR | 原因分類 |
| MESSAGE | VARCHAR | エラーメッセージ |
| HINT | VARCHAR | 修正のヒント |
| VALUE_KIND | VARCHAR | 値の種類、EMPTY と NULL を区別 |
| VALUE_LENGTH | LONG | 判明した入力バイト数 |
| VALUE_PREVIEW | VARCHAR | 設定時の入力値の一部 |
| TRUNCATED | INTEGER | プレビューの切り詰め時は 1 |
| DUPLICATE_SOURCE | VARCHAR | INPUT / TARGET |
| CONFLICT_SELECT_ROW | LONG | 入力内で最初に通過した競合行の番号 |

### V$INSERT_ERROR_SUMMARY {#vinsert-error-summary}

| 列 | 型 | 説明 |
|---|---|---|
| EXECUTION_ID | LONG | 接続内の実行番号 |
| ERROR_STAGE | VARCHAR | READ / CONVERT / CONSTRAINT / INSERT |
| COLUMN_NAME | VARCHAR | 関連列名 |
| REASON | VARCHAR | 原因分類 |
| ERROR_COUNT | LONG | グループごとの拒否件数 |

詳細は先頭 1,000 件まで保存されます。1,001 件が拒否されると 1 件の詳細は省略されますが、処理と原因別集計は続きます。1,024 グループを超える新しいグループは OTHER にまとめられます。総件数は `V$INSERT_RESULT.REJECTED_ROWS` で確認してください。

[STATUS / APPLY_STATUS](/ja/dbms-v2/sql/syntax/validate/#apply) · [ALTER SESSION](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#insert-preview) · [REASON](/ja/dbms-v2/files/read/troubleshooting/#load-errors)

## セッションとシステム {#sessionsystem}
### V$PROPERTY {#vproperty}
---

[設定名と適用値](/ja/dbms-v2/reference/configuration/)を確認します。設定型が BOOLEAN の場合、現在値が `TRUE` または `FALSE` と表示され、`MIN` と `MAX` が NULL の場合があります。この列だけでは[オンライン変更の可否](/ja/dbms-v2/reference/configuration/configuration/#dynamic-keys)は判断できません。

| 列名 | 説明 |
| ----- | ------------ |
| NAME | プロパティ名 |
| VALUE | プロパティ値 |
| TYPE | データ型 |
| DEFLT | 既定値 |
| MIN | 設定可能な最小値 |
| MAX | 設定可能な最大値 |

### V$SESSION {#vsession}
---

接続ごとに 1 行を確認します。`CLOSED=0` なら接続は開いています。この接続で文を実行中かは [V$STMT](#vstmt) の `SESS_ID` で照合します。タイムアウトは[サーバーと接続別の値の比較](/ja/dbms-v2/reference/system-catalog/virtual/#vsession)で確認します。

| 列名 | 説明 |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| HOSTNAME (Cluster Only) | セッションの接続先ホスト名 |
| ID | セッション識別子 |
| CLOSED | 接続が閉じているかどうか |
| USER_ID | ユーザー識別子 |
| LOGIN_TIME | 接続時刻 |
| CLIENT_TYPE | 接続クライアントのタイプ |
| USER_NAME | ユーザー名 |
| CURRENT_DB_ID | セッションの現在の論理データベース識別子 |
| CURRENT_DB_NAME | セッションの現在のデータベース名 |
| USER_IP | ユーザー IP |
| `SQL_LOGGING` | セッションの SQL トレースログ用ビットマスクです。初期値はサーバーの設定値（既定値 `11`）を継承します。[SET SQL_LOGGING](/ja/dbms-v2/sql/syntax/system-session-alter-syntax/#set-sql_logging)を参照してください。 |
| SHOW_HIDDEN_COLS | SELECT で隠し列を表示するかどうか |
| FEEDBACK_APPEND_ERROR | Append の入力エラーをクライアントへ通知する設定 |
| DEFAULT_DATE_FORMAT | DATETIME 入力時の既定の書式 |
| AUTH_USER_NAME | 認証に使ったユーザー名 |
| TIMEZONE | セッションに適用されたタイムゾーン名 |
| TIMEZONE_OFFSET | 現在のタイムゾーンの UTC からの時差（秒）。たとえば `+0900` は 32400 |
| STANDARD_CONFORMING_STRINGS | {{< dbms_since "v9.0.0" >}} 文字列内のバックスラッシュを保持 |
| DETAILED_ERRORS | {{< dbms_since "v9.0.0" >}} 詳細なエラー位置を提供 |
| MAX_QPX_MEM | クエリ実行時に使用できる最大メモリ量 |
| IDLE_TIMEOUT | アイドル接続のタイムアウト（秒）。0 は無効 |
| QUERY_TIMEOUT | クエリ実行と応答待ちの制限時間（秒）。0 は無効 |
| DDL_LOCK_TIMEOUT (Standard Only) | 競合する DDL ロックの待ち時間（秒）。`0` は即座にエラーを返す |
| TRANSACTION_BUSY_TIMEOUT_MS | {{< dbms_version_status "unsupported" "v9.0.0" >}} 8.7 の書き込みロック待ち時間（ミリ秒）。 |

[8.7 と 9.0 の書き込みロックと再試行](/ja/dbms-v2/tables/transaction/locking-conflict-timeout/)で、以前のミリ秒設定と現在の秒単位の制限を区別してください。

### V$SESMEM {#vsesmem}
---

セッションのメモリ情報を表示します。

| 列名 | 説明 |
| ----- | ----------- |
| SID | セッション識別子 |
| ID | メモリマネージャー識別子 |
| USAGE | 使用中のメモリ量 |

### V$SESSTAT {#vsesstat}
---

セッションの統計情報を表示します。

| 列名 | 説明 |
| ----- | --------- |
| SID | セッション識別子 |
| ID | 統計情報識別子 |
| VALUE | 統計情報の値 |

### V$SESTIME {#vsestime}
---

セッションの時間情報を表示します。

`ACCUM_MSEC` と `MAX_MSEC` はミリ秒単位の `DOUBLE` 値です。

| 列名 | 説明 |
| ---------- | -------------- |
| SID | セッション識別子 |
| ID | 実行単位の識別子 |
| ACCUM_MSEC | 累積時間 |
| MAX_MSEC | 各実行の最大時間 |

### V$SYSMEM {#vsysmem}
---

システムのメモリ情報を表示します。

| 列名 | 説明 |
| --------- | ------------ |
| ID | メモリマネージャー識別子 |
| NAME | メモリマネージャー名 |
| USAGE | 現在の使用量 |
| MAX_USAGE | 記録された最大使用量 |

### V$SYSSTAT {#vsysstat}
---

システムの統計情報を表示します。

| 列名 | 説明 |
| ----- | --------- |
| ID | 統計情報識別子 |
| NAME | 統計情報名 |
| VALUE | 統計情報の値 |

### V$SYSTIME {#vsystime}
---

システムの時間情報を表示します。

`ACCUM_MSEC`、`AVG_MSEC`、`MIN_MSEC`、`MAX_MSEC` はミリ秒単位の `DOUBLE` 値です。

| 列名 | 説明 |
| ---------- | -------------- |
| ID | 実行単位の識別子 |
| NAME | 実行単位の名前 |
| ACCUM_MSEC | 累積時間 |
| AVG_MSEC | 各実行の平均時間 |
| MIN_MSEC | 各実行の最小時間 |
| MAX_MSEC | 各実行の最大時間 |
| COUNT | 実行回数 |

### V$STMT {#vstmt}
---

接続ごとの文の状態を表示します。`Execute in progress`、`Fetch in progress`、`Append in progress` は異なる処理です。結果受信の準備が整った `Fetch prepared` も表示されます。[セッションと文の関連付け](/ja/dbms-v2/reference/system-catalog/virtual/#vstmt)では SQL 本文を表示せずに状態だけを確認します。

| 列名 | 説明 |
| ----------- | ----------------------------- |
| ID | クエリ識別子 |
| SESS_ID | クエリを実行したセッションの識別子 |
| STATE | クエリ状態 |
| RECORD_SIZE | SELECT 実行中の結果行のサイズ |
| QUERY | クエリのテキスト |

### V$VERSION {#vversion}
---

MACHBASE のバージョン情報を表示します。

| 列名 | 説明 |
| ------------------------- | ---------------------------------------- |
| BINARY_DB_MAJOR_VERSION | DB メジャーバージョン |
| BINARY_DB_MINOR_VERSION | DB マイナーバージョン |
| BINARY_META_MAJOR_VERSION | META メジャーバージョン |
| BINARY_META_MINOR_VERSION | META マイナーバージョン |
| BINARY_CM_MAJOR_VERSION | Client（Communication Level）メジャーバージョン |
| BINARY_CM_MINOR_VERSION | Client（Communication Level）マイナーバージョン |
| BINARY_SIGNATURE | DB サーバーファイルのバージョン名 |
| FILE_DB_MAJOR_VERSION | File DB メジャーバージョン |
| FILE_DB_MINOR_VERSION | File DB メジャーバージョン |
| FILE_META_MAJOR_VERSION | File META メジャーバージョン |
| FILE_META_MINOR_VERSION | File META マイナーバージョン |
| FILE_CM_MAJOR_VERSION | File Client（Communication Level）メジャーバージョン |
| FILE_CM_MINOR_VERSION | File Client（Communication Level）マイナーバージョン |
| FILE_CREATE_TIME | ファイル作成時刻 |
| EDITION | Machbase のエディション |
| TX_SAVEPOINTS | {{< dbms_since "v9.0.0" >}} セーブポイントの対応。Standard は 1、Cluster は 0 |

[バージョン情報の確認](/ja/dbms-v2/reference/system-catalog/virtual/#vversion)でバイナリとインストール済みエディションを確認します。`TX_SAVEPOINTS` は対応可否を示すため、現在のセーブポイント数とは解釈しないでください。

### V$DATABASES {#vdatabases}
---

アクティブな論理データベースとマウント済みデータベースの状態を表示します。`DATABASE_ID` は論理カタログ識別子であり、物理的な `TABLESPACE_ID` とは異なります。

| 列名 | 説明 |
|-----------|------|
| DATABASE_ID | 論理データベース識別子 |
| TABLESPACE_ID | 物理テーブルスペース識別子 |
| SOURCE_DATABASE_ID | マウントしたバックアップの元データベースの識別子 |
| NAME | データベース名またはマウント時の別名 |
| KIND | `ACTIVE` または `MOUNTED` |
| ACCESS_MODE | `READ_WRITE` または `READ_ONLY` |
| CAN_USE | `USE` で選択できるかどうか |
| STATE | ライフサイクルの状態 |
| IS_DEFAULT | 既定の `MACHBASEDB` かどうか |

```sql
SELECT database_id, name, kind, access_mode, can_use, state, is_default
  FROM v$databases
 ORDER BY database_id;
```

### V$DATABASE_OPERATIONS {#vdatabase_operations}
---

データベースのライフサイクル操作の状態とエラーを表示します。

| 列名 | 説明 |
|-----------|------|
| OPERATION_ID | 操作識別子 |
| OPERATION_TYPE | 操作の種類（`CREATE`、`ALTER`、`DROP`、`BACKUP`、`RESTORE`、`MOUNT`、`UMOUNT`） |
| DATABASE_ID | 対象論理データベース識別子 |
| DATABASE_NAME | 対象データベース名 |
| STATE | 操作状態 |
| LAST_ERROR | 失敗原因 |
| CREATED_AT | 作成時刻 |
| UPDATED_AT | 最終変更時刻 |

```sql
SELECT operation_id, database_name, state, last_error
  FROM v$database_operations
 ORDER BY operation_id DESC;
```

### V$NEO_SESSION {#vneo_session}
---

Neo プロトコルクライアントのセッション状態を表示します。

| 列名 | 説明 |
| -- | -- |
| ID | セッション識別子 |
| USER_ID | ユーザー識別子 |
| USER_NAME | ユーザー名 |
| STMT_COUNT | セッションのステートメント数 |
| DISCONN_FLAG | 切断フラグ |

### V$NEO_STMT {#vneo_stmt}
---

Neo プロトコルクライアントのステートメント状態を表示します。

| 列名 | 説明 |
| -- | -- |
| ID | ステートメント識別子 |
| SESS_ID | セッション識別子 |
| STATE | ステートメント状態 |
| QUERY | ステートメントのテキスト |
| APPEND_SUCCESS_CNT | Append 成功件数 |
| APPEND_FAILURE_CNT | Append 失敗件数 |

## 検索インデックスと IVF メモリ {#search-status}

{{< dbms_since "v9.0.0" >}}

Standard Edition の[検索インデックスごとの列と状態の読み方](/ja/dbms-v2/reference/system-catalog/search-indexes/)を確認してください。通常の B-tree と KEYWORD インデックスは対象の検索ビューに含まれません。検索インデックスの準備状態と現在のクエリで選択されたアクセス経路も区別します。

### V$TEXT_INDEXES {#vtext_indexes}

BM25 インデックスを作成した直後は、現在公開されている世代と構築する世代が異なる場合があります。

| 列 | 確認項目 |
|---|---|
| DATABASE_ID, DATABASE_NAME, USER_ID | DB と所有者 |
| TABLE_ID, TABLE_NAME, COLUMN_NAME, INDEX_ID, INDEX_NAME | 元テーブル、列、検索インデックス |
| STATE, ANALYZER | 現在の状態とアナライザー |
| ACTIVE_GENERATION, BUILD_GENERATION | 検索に公開中の世代と構築中の世代 |
| ERROR_CODE, LAST_ERROR | 直近のエラー番号とメッセージ |

[テキストインデックスの確認](/ja/dbms-v2/reference/system-catalog/search-indexes/#vtext_indexes)

### V$VECTOR_INDEXES {#vvector_indexes}

`COMMITTED_SEQ` と `INDEXED_SEQ` の差を確認してから、まだ反映されていない実際のベクトル行数と比較してください。

| 列 | 確認項目 |
|---|---|
| DATABASE_ID, DATABASE_NAME, USER_ID | DB と所有者 |
| TABLE_ID, TABLE_NAME, COLUMN_NAME, INDEX_ID, INDEX_NAME | 元テーブル、列、インデックス |
| INDEX_TYPE, METRIC, DIMENSIONS, PRECISION | HNSW と IVF の区別、距離尺度、ベクトル定義 |
| STATE, ACTIVE_GENERATION, BUILD_GENERATION | 状態、利用可能な世代、構築中の世代 |
| COMMITTED_SEQ, INDEXED_SEQ | コミット済みの変更連番とインデックスに反映された連番 |
| PENDING_VECTOR_ROWS, PENDING_VECTOR_BYTES | 未反映のベクトル行数と元のバイト数 |
| SEGMENT_COUNT, REGISTERED_FILE_BYTES, DISK_BYTES | セグメント数、登録ファイルと所有ファイルの論理サイズ |
| MEMORY_BYTES, PEAK_BYTES | 現在のメモリ使用量とインデックスごとの最大同時使用量 |
| LIST_COUNT, PROBE_COUNT, BUILD_PHASE, PROCESSED_ROWS | IVF のリスト数と探索数、現在の構築段階と処理行数 |
| ERROR_CODE, LAST_ERROR | 失敗時の番号とメッセージ |

[READY なのに新しい文書が表示されない場合](/ja/dbms-v2/reference/system-catalog/search-indexes/#vvector_indexes)

### V$VECTOR_IVF_MEMORY {#vvector_ivf_memory}

サーバー全体の IVF リソースを確認します。全体の上限を示す TOTAL と個々のプールの値を重複して加算しないでください。

| 列 | 確認項目 |
|---|---|
| POOL, LIMIT_BYTES | TOTAL、BUILD、CACHE、SEARCH ごとの上限 |
| MEMORY_BYTES, PEAK_BYTES | 現在のメモリ使用量と最大使用量 |
| OWNER_COUNT, ACTIVE_COUNT | メモリを所有するオブジェクトの数とプール別のアクティブ数 |
| RESERVED_BYTES, RETIRED_BYTES | 予約量と終了後の残存量 |

[プール別のメモリ診断](/ja/dbms-v2/reference/system-catalog/search-indexes/#ivf-memory) · [サーバーの IVF 予算](/ja/dbms-v2/reference/configuration/configuration/#vector_ivf_memory_limit)

## PVO ステートメントキャッシュ {#pvo-statement-cache}
Standard Edition 専用のグローバルな PVO Statement Cache の状態を参照します。

[PVO 設定と状態の確認](/ja/dbms-v2/reference/configuration/pvo-cache/#checking-cache-settings)で全体の合計と文ごとのハンドルを照合してください。このキャッシュにはクエリの結果行は保存されません。

### V$PVO_CACHE_STAT {#vpvo_cache_stat}
---

PVO Statement Cache の全体統計を表示します。

| 列名 | 説明 |
| -- | -- |
| CACHE_ENTRY_COUNT | キャッシュに格納された SQL エントリー数 |
| CACHE_HANDLE_COUNT | すべての SQL のキャッシュ済み計画（ハンドル）数 |
| CACHE_MEMORY_USAGE | 使用中のキャッシュメモリサイズ |
| CACHE_MAX_MEMORY_SIZE | 設定されたキャッシュメモリ上限 |
| CACHE_MAX_PLANS_PER_SQL | SQL 当たりの最大許容計画数 |
| CACHE_MAX_SQL_ENTRIES | 最大許容 SQL エントリー数（0 は無制限） |
| CACHE_SHARD_COUNT | キャッシュのシャード数 |
| CACHE_HIT | キャッシュヒット回数 |
| CACHE_MISS | キャッシュミス回数 |
| SINGLEFLIGHT_WAIT | 同じ SQL の計画を別の処理が構築中で待機した回数 |
| BUILD_COUNT | 計画の構築試行回数 |
| BUILD_FAIL | 構築失敗回数 |
| INVALIDATE_COUNT | 無効化された計画数 |
| EVICT_COUNT | メモリ上限などによるキャッシュの追い出し回数 |
| FLUSH_COUNT | 明示的/内部フラッシュ回数 |

### V$PVO_CACHE_LIST {#vpvo_cache_list}
---

PVO Statement Cache に保存された SQL 別の詳細情報を表示します。

| 列名 | 説明 |
| -- | -- |
| TOUCH_TIME | 最終アクセス時刻 |
| USER_ID | SQL を所有するユーザーの ID |
| QUERY | 元の SQL テキスト |
| DEFAULT_DATE_FORMAT | 実行時の日付形式 |
| TIMEZONE_OFFSET | 実行時のタイムゾーンオフセット |
| SHOW_HIDDEN_COLS | 隠し列を表示するかどうか |
| QUERY_PARALLEL_FACTOR | 並列実行係数 |
| HANDLE_COUNT | 保持する計画（ハンドル）数 |
| BUSY_COUNT | 同時に使用中のハンドル数 |
| HIT_COUNT | キャッシュヒット回数 |
| BUILD_IN_PROGRESS | 構築中かどうか |

## ストレージとキャッシュ {#storage}
### V$STORAGE {#vstorage}
---

テーブル、インデックス、DW ファイルと TAG パーティションファイルのサイズを集計します。[ファイルシステムの使用率](#vstorage_usage)や[テーブルごとのサイズ](#vstorage_tables)とは区別してください。これら 4 項目の合計だけでは [Express の DBS 全体の使用量](/ja/dbms-v2/troubleshooting/express-3038/)を判断できません。

| 列名 | 説明 |
| ------------------------- | ------------------------------------ |
| DC_TABLE_FILE_SIZE | ディスク上の列データの総容量 |
| DC_INDEX_FILE_SIZE | インデックスファイルデータの総容量 |
| DC_TABLESPACE_DWFILE_SIZE | 全列データ用 DWFILE の総容量 |
| DC_KV_TABLE_FILE_SIZE | TAGDATA テーブルのパーティションテーブルが持つデータファイルの総容量 |

### V$STORAGE_MOUNT_DATABASES {#vstorage_mount_databases}
---

接続中のバックアップイメージの情報です。[マウントの別名とバックアップ期間の確認](/ja/dbms-v2/reference/system-catalog/vstorage-mount/)で `MOUNTDB` を選び、元の DB と区別して接続したバックアップの値を照会する方法を確認してください。

| 列名 | 説明 |
| ----------------- | ---------------------- |
| NAME | マウント済みデータベース名 |
| PATH | バックアップファイルの場所 |
| BACKUP_TBSID | バックアップデータベースのテーブルスペース識別子 |
| BACKUP_SCN | バックアップ時点の SCN。論理 DB の識別子と区別 |
| MOUNTDB | MOUNT 時に指定したデータベースの別名 |
| DB_BEGIN_TIME | バックアップ対象データの開始時刻 |
| DB_END_TIME | バックアップ対象データの終了時刻 |
| BACKUP_BEGIN_TIME | バックアップ作業の開始時刻 |
| BACKUP_END_TIME | バックアップ作業の終了時刻 |
| FLAG | プロパティフラグ |

### V$CACHE {#vcache}
---

Storage Manager で読み取った結果をキャッシュするオブジェクトの集計情報を表示します。

| 列名 | 説明 |
| --------- | ---------------- |
| OBJ_COUNT | 結果セットのキャッシュオブジェクトの現在数 |

### V$CACHE_OBJECTS {#vcache_objects}
---

ストレージシステムで読み取った結果をキャッシュする各オブジェクトの情報を表示します。

| 列名 | 説明 |
| --------- | -------------- |
| OID | オブジェクト識別子 |
| REF_COUNT | 参照カウント |
| FLAG | サーバー内部用フラグ |

### V$STORAGE_DC_TABLESPACES {#vstorage_dc_tablespaces}
---

ストレージシステムのテーブルスペース情報を表示します。

| 列名 | 説明 |
| ---------- | ---------------------------- |
| NAME | テーブルスペース名 |
| ID | テーブルスペース識別子 |
| FLAG | テーブルスペースのプロパティを示すフラグ |
| REF_COUNT | テーブルスペースの参照回数 |
| DISK_COUNT | テーブルスペースに属するディスク数 |

### V$STORAGE_DC_TABLESPACE_DISKS {#vstorage_dc_tablespace_disks}
---

ストレージシステムのテーブルスペース情報を表示します。

| 列名 | 説明 |
| ------------------ | ------------------- |
| NAME | ディスク名 |
| ID | ディスク識別子 |
| TABLESPACE_ID | ディスクが属するテーブルスペースの識別子 |
| PATH | ディスクのパス |
| IO_THREAD_COUNT | I/O スレッド数 |
| IO_JOB_COUNT | I/O ジョブ数 |
| VIRTUAL_DISK_COUNT | 仮想ディスク数 |

### V$STORAGE_DC_DWFILES {#vstorage_dc_dwfiles}
---

ストレージシステムが管理するダブルライトファイル（DW File）の情報を表示します。

| 列名 | 説明 |
| -------------------- | ----------------------- |
| TBS_ID | テーブルスペース識別子 |
| DISK_ID | ディスク識別子 |
| FILE | ファイルのパス |
| TABLE_ID | テーブル識別子 |
| COLUMN_ID | 列識別子 |
| PARTITION_ID | パーティション識別子 |
| PAGE_ID | ページ識別子 |
| DISK_OFFSET | ディスクオフセット |
| DISK_IMAGE_SIZE | ディスクイメージサイズ |
| HEAD_CRC32CODE_IMAGE | ヘッドイメージの CRC32 コード |
| TAIL_CRC32CODE_IMAGE | テールイメージの CRC32 コード |
| CRC32CODE_PAGE | ページの CRC32 コード |
| HEAD_TIMESTAMP_PAGE | 先頭ページのタイムスタンプ |
| TAIL_TIMESTAMP_PAGE | 最終ページのタイムスタンプ |

### V$STORAGE_DC_PAGECACHE {#vstorage_dc_pagecache}
---

ストレージシステムが管理するページキャッシュの情報を表示します。

| 列名 | 説明 |
| ------------ | ---------------------- |
| MAX_MEM_SIZE | ページキャッシュの最大メモリサイズ |
| CUR_MEM_SIZE | ページキャッシュの現在のメモリサイズ |
| PAGE_CNT | キャッシュされたページ数 |
| CHECK_TIME | 検査時刻 |

### V$STORAGE_DC_PAGECACHE_LRU_LST {#vstorage_dc_pagecache_lru_lst}
---

ストレージシステムが管理するページキャッシュの LRU リストの情報を表示します。

| 列名 | 説明 |
| ------------ | ------------------- |
| SIZE | ページサイズ |
| REF_CNT | 参照回数 |
| PARTITION_ID | パーティション識別子 |
| OFFSET | ページキャッシュのオフセット |
| OBJECT_ID | オブジェクト識別子 |
| LEVEL | パーティションレベル |

### V$STORAGE_USAGE {#vstorage_usage}
---

`DBS_PATH` があるファイルシステムの使用量を表示します。[使用率と設定値の比較](/ja/dbms-v2/reference/system-catalog/virtual/#vstorage_usage)で `DISK_USED_RATIO_CAP` の適用有無を確認してください。

| 列名 | 説明 |
| ----------- | ------------------------------------------------------ |
| TOTAL_SPACE | データディレクトリがあるファイルシステムの総容量（MiB） |
| USED_SPACE | 同じファイルシステムで使用中の容量（MiB） |
| USED_RATIO | 使用率（%） |
| RATIO_CAP | 使用率の上限に達すると入力やインデックス構築が停止する場合がある。設定値 0 は制限無効で、この列では 100 と表示 |

### V$STORAGE_TABLES {#vstorage_tables}
---

テーブルの詳細情報を表示します。

| 列名 | 説明 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ID | テーブル識別子 |
| TABLESPACE_ID | 物理テーブルスペースの識別子。ほかの格納領域との区別には ID と併用 |
| TYPE | テーブルの種類<br>Persistent — LOG と TAG テーブル<br>Volatile — VOLATILE テーブル<br>Key-Value — TAG テーブルの補助テーブル |
| STATUS | 現在の状態<br>Creating... — CREATE TABLE で作成中<br>Normal — 正常<br>Predrop — DROP TABLE 受け付け済み<br>Dropping... — DROP TABLE 実行中<br>Dropped — DROP TABLE 完了<br>Mounted — MOUNT でバックアップを読み込んだ状態 |
| STORAGE_USAGE | 該当テーブルがストレージ上で占有する容量 |

## LOG テーブルとディスク列 {#log-table}
### V$STORAGE_DC_TABLES {#vstorage_dc_tables}
---

LOG テーブルの内部情報を表示します。

| 列名 | 説明 |
| -------------------- | ------------------------------------------ |
| ID | テーブルの識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |
| CREATE_SCN | 作成時のシステム変更番号（System Change Number） |
| UPDATE_SCN | 最終変更時のシステム変更番号（System Change Number） |
| DDL_REF_COUNT | DDL 実行で該当テーブルを参照しているセッション数 |
| BEGIN_RID | テーブルの最小 RID |
| END_RID | テーブルの最後の Row ID + 1 |
| BEGIN_META_RID | メタデータの記録開始時点の ID |
| END_META_RID | メタデータの記録終了時点の ID |
| END_SYNC_RID | ディスクに記録された最後の Row ID + 1 |
| FLAG | テーブルのプロパティを示すフラグ |
| COLUMN_COUNT | テーブルの列数 |
| INDEX_COUNT | テーブルのインデックス数 |
| INDEX_MIN_END_RID | インデックスに記録された最後の RID + 1 |
| LAST_ARRIVAL_TIME | 最後に記録された\_arrival_time の値 |
| LAST_CHECKPOINT_TIME | 最後にチェックポイントを通過した時点 |
| TYPE | テーブルタイプ |

### V$STORAGE_DC_TABLES_STAT {#vstorage_dc_tables_stat}
---

LOG テーブルの内部情報を表示します。

| 列名 | 説明 |
| ------------- | ----------- |
| TABLESPACE_ID | テーブルスペース識別子 |
| TABLE_ID | テーブル識別子 |
| COUNT | レコード数 |
| COLUMN_ID | 列識別子 |

### V$STORAGE_DC_TABLE_COLUMNS {#vstorage_dc_table_columns}
---

LOG テーブルの列情報を表示します。

| 列名 | 説明 |
| ------------------------- | ------------------------------- |
| TABLE_ID | テーブル識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |
| ID | 列識別子 |
| FLAG | プロパティフラグ |
| SIZE | 列のデータサイズ |
| PARTITION_VALUE_COUNT | パーティションに保存する最大データ数 |
| PAGE_VALUE_COUNT | ページに保存する最大データ数 |
| CACHE_VALUE_COUNT | キャッシュ値の最大数 |
| MINMAX_CACHE_SIZE | 列パーティションの MIN/MAX キャッシュの最大サイズ |
| CUR_APPEND_PARTITION_ID | 現在取り込み中のパーティション識別子 |
| CUR_CACHE_PARTITION_COUNT | 現在のキャッシュにデータを読み込んだパーティション数 |
| CUR_MINMAX_CACHE_SIZE | 現在の MIN/MAX キャッシュサイズ |
| END_RID_FOR_DEFAULT_VALUE | この値より小さい RID を持つ列値には既定値を使用 |
| DISK_FILE_SIZE | 該当列の列パーティションデータファイルの合計サイズ |
| MEMORY_TOTAL_SIZE | テーブルが使用中のメモリサイズ |
| MEMORY_ALLOC_SIZE | テーブルに割り当てられたメモリサイズ |

### V$STORAGE_DC_TABLE_COLUMN_PARTS {#vstorage_dc_table_column_parts}
---

LOG テーブルの列パーティション情報を表示します。

| 列名 | 説明 |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| TABLE_ID | テーブル識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |
| COLUMN_ID | 列識別子 |
| ID | パーティション識別子 |
| FLAG | 列のプロパティを示すフラグ |
| BEGIN_RID | パーティションに保存された最小 RID |
| END_RID | パーティションに保存された最後の RID |
| END_SYNC_RID | SYNC が完了した最後の RID。<br>開始 RID より大きく最後の SYNC RID より小さい RID を持つデータは、パーティションファイルに記録されています。 |
| MIN_TIME | 列パーティションに最初にデータを取り込んだ時刻 |
| MAX_TIME | 列パーティションに最後にデータを取り込んだ時刻 |
| MAX_VALUE_COUNT_PER_PARTITION | パーティションの最大データ数 |
| MAX_VALUE_COUNT_PER_PAGE | ページ当たりの最大データ数 |
| MAX_PAGE_COUNT | パーティション当たりの最大ページ数 |
| PAGE_SIZE | 列パーティションに保存されたページのサイズ |
| PAGE_COUNT | 現在の列パーティションに作成されたページ数 |
| COMPRESS_RATIO | 列パーティションの圧縮率。0 はまだデータ圧縮を実行していないことを示します。 |
| DISK_FILENAME | パーティションファイル名 |
| EXTERNAL_PART_SIZE | 大きな値を記録する外部パーティションファイルのサイズ |
| MIN_VALUE | 列パーティションの最小値 |
| MAX_VALUE | 列パーティションの最大値 |

### V$STORAGE_DC_TABLE_INDEXES {#vstorage_dc_table_indexes}
---

LOG テーブルに作成されたインデックスの情報を表示します。

| 列名 | 説明 |
| -------------------- | ---------------------------- |
| TABLE_ID | テーブル識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |
| ID | インデックス識別子 |
| FLAG | インデックスのプロパティを示すフラグ |
| TABLE_BEGIN_RID | テーブルに取り込まれた最小 RID |
| TABLE_END_RID | テーブルの最後の RID |
| BEGIN_RID | インデックスの最小 RID |
| END_RID | インデックスの最大 RID |
| END_SYNC_RID | ファイルに記録された最大 RID+1 |
| COLUMN_COUNT | インデックスの列数 |
| BEGIN_PART_ID | インデックスの最初のパーティション識別子 |
| END_PART_ID | インデックスの最後のパーティション識別子 |
| FLUSH_REQUEST_COUNT | ディスクへの反映を要求されたインデックスパーティション数 |
| MAX_KEY_SIZE | 最大キーサイズ |
| INDEX_TYPE | インデックスタイプ |
| DISK_FILE_SIZE | 該当インデックスのパーティションファイルの合計サイズ |
| LAST_CHECKPOINT_TIME | 最後にチェックポイントを通過した時点 |

## LSM インデックス {#lsmlog-structured-merge-index}
### V$STORAGE_DC_LSMINDEX_LEVEL_PARTS {#vstorage_dc_lsmindex_level_parts}
---

LSM インデックスのパーティション情報を表示します。

| 列名 | 説明 |
| -------------------------- | --------------------------------------- |
| TABLE_ID | インデックスが作成されたテーブルの識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |
| INDEX_ID | インデックス識別子 |
| LEVEL | インデックスパーティションの LSM レベル |
| PARTITION_ID | パーティション識別子 |
| BEGIN_RID | パーティションに取り込まれた最小 RID |
| END_RID | パーティションに取り込まれた最大 RID+1 |
| KEY_VALUE_COUNT | パーティションに取り込まれたキー値の数 |
| KEY_VALUE_TABLE_SIZE | キー値を保存するページのサイズ |
| KEY_VALUE_TABLE_PAGE_COUNT | キー値を保存するページ数 |
| MIN_KEY_VALUE | 最小キー値 |
| MAX_KEY_VALUE | 最大キー値 |
| BITMAP_TABLE_SIZE | ビットマップ値を保存するページの合計サイズ |
| BITMAP_TABLE_PAGE_COUNT | ビットマップ値を保存するページ数 |
| META_SIZE | メタデータを保存するページの合計サイズ |
| META_PAGE_COUNT | メタデータを保存するページ数 |
| TOTAL_BUILD_MSEC | 該当パーティションの完成までの合計時間 |
| KEYVAL_BUILD_MSEC | KeyValue Mode で該当パーティションの完成までの合計時間 |
| BITMAP_BUILD_MSEC | Bitmap Mode で該当パーティションの完成までの合計時間 |

### V$STORAGE_DC_LSMINDEX_LEVEL_PARTS_CACHE {#vstorage_dc_lsmindex_level_parts_cache}
---

LSM インデックスのパーティションキャッシュ情報を表示します。

| 列名 | 説明 |
| -------------------------- | --------------------------- |
| BEGIN_RID | パーティションに取り込まれた最小 RID |
| BITMAP_TABLE_PAGE_COUNT | ビットマップ値を保存するページ数 |
| BITMAP_TABLE_SIZE | ビットマップ値を保存するページの合計サイズ |
| END_RID | パーティションに取り込まれた最大 RID+1 |
| INDEX_ID | インデックス識別子 |
| KEY_VALUE_COUNT | パーティションに取り込まれたキー値の数 |
| KEY_VALUE_TABLE_PAGE_COUNT | キー値を保存するページ数 |
| KEY_VALUE_TABLE_SIZE | キー値を保存するページのサイズ |
| LEVEL | インデックスパーティションの LSM レベル |
| MEMORY_SIZE | メモリ使用量 |
| MEMORY_SIZE_RBTREE | 赤黒木が使用したメモリ量 |
| META_PAGE_COUNT | メタデータを保存するページ数 |
| META_SIZE | メタデータを保存するページの合計サイズ |
| PARTITION_ID | パーティション識別子 |
| TABLE_ID | インデックスが作成されたテーブルの識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |

### V$STORAGE_DC_LSMINDEX_LEVELS {#vstorage_dc_lsmindex_levels}
---

LSM インデックスのレベル情報を表示します。

| 列名 | 説明 |
| -------------- | ---------------------- |
| TABLE_ID | テーブル識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |
| INDEX_ID | インデックス識別子 |
| LEVEL | レベル |
| BEGIN_RID | パーティションの最初の RID |
| END_RID | パーティションの最後の RID+1 |
| META_BEGIN_RID | メタデータの記録開始時点の RID |
| META_END_RID | メタデータの記録終了時点の RID |
| DELETE_END_RID | 削除された RID の最大値+1 |

### V$STORAGE_DC_LSMINDEX_FILES {#vstorage_dc_lsmindex_files}
---

LSM インデックスを構成するファイルの情報を表示します。

| 列名 | 説明 |
| ------------ | --------------- |
| TABLE_ID | テーブル識別子 |
| TABLESPACE_ID | テーブルスペース識別子 |
| INDEX_ID | インデックス識別子 |
| LEVEL | インデックスパーティションの LSM レベル |
| PARTITION_ID | パーティション識別子 |
| BEGIN_RID | パーティションの最初の RID |
| END_RID | パーティションの最後の RID+1 |
| PATH | インデックスファイルの場所 |

### V$STORAGE_DC_LSMINDEX_AGER_JOBS {#vstorage_dc_lsmindex_ager_jobs}
---

LSM インデックスの削除を担当する Ager の作業状態を表示します。

| 列名 | 説明 |
| --------- | ------------------ |
| TABLE_ID | テーブル識別子 |
| INDEX_ID | インデックス識別子 |
| LEVEL | インデックスパーティションの LSM レベル |
| BEGIN_RID | パーティションの最初の RID |
| END_RID | パーティションの最後の RID+1 |
| STATE | Index Ager の作業状態 |

## VOLATILE と LOOKUP の共有領域 {#volatile-table}
### V$STORAGE_DC_VOLATILE_TABLE {#vstorage_dc_volatile_table}
---

VOLATILE と LOOKUP はメモリ上限を共有します。1 つのテーブルの行数だけでは空きメモリを計算できません。[メモリ上限の確認](/ja/dbms-v2/tables/lookup/constraints-errors-troubleshooting/#error-lookup-memory-limit)で両方のテーブルとインデックスの使用量を一緒に確認してください。

| 列名 | 説明 |
| ------------ | --------------------------- |
| MAX_MEM_SIZE | メモリテーブルスペースの上限（バイト） |
| CUR_MEM_SIZE | メモリテーブルスペースの現在の使用量（バイト） |

## TAG テーブルとキャッシュ {#tag-table}
### V$STORAGE_TAG_TABLES {#vstorage_tag_tables}
---

TAGDATA テーブルのパーティションの情報を表示します。

| 列名 | 説明 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ID | テーブル識別子 |
| TABLE_BEGIN_RID | テーブルの開始 RID |
| TABLE_END_RID | テーブルの終了 RID |
| WRITE_END_RID | データファイルに記録された最後の RID |
| EXT_ROW_COUNT | VARCHAR レコードのうち外部パーティションに取り込まれた件数 |
| EXT_WRITE_COUNT | VARCHAR レコードのうちデータファイルに記録された件数 |
| DISK_INDEX_END_RID | ストレージに保存されたインデックスの終了 RID |
| MEMORY_INDEX_END_RID | メモリインデックスにあるテーブルの終了 RID |
| DELETE_MIN_DATE | DELETE ... BETWEEN ...実行時の削除対象の最小時刻 |
| DELETE_MAX_DATE | DELETE ... BETWEEN ...または DELETE ... BEFORE ...実行時の削除対象の最大時刻 |
| INDEX_STATE | 現在のインデックス構築状態<br>IDLE — 構築完了、待機中<br>PROGRESS — 構築中<br>IOWAIT — ストレージ I/O 待ち<br>PENDING — テーブルの読み取りロック待ち<br>SHUTDOWN — DELETE または DROP の実行に伴う停止<br>ABNORMAL — 異常終了 |
| DELETE_STATE | 現在の DELETE 状態。DELETE を受けたときだけ実行するため IDLE はありません。<br>PROGRESS — 削除中<br>IOWAIT — ストレージ I/O 待ち<br>PENDING — テーブルの読み取り・書き込みロック待ち<br>SHUTDOWN — 停止、DELETE は実行されていない<br>ABNORMAL — 異常終了 |
| SAVE_STATE | 現在のテーブル保存状態<br>IDLE — 保存完了、待機中<br>PROGRESS — 保存中<br>IOWAIT — ストレージ I/O 待ち<br>PENDING — テーブルの読み取りロック待ち<br>SHUTDOWN — DELETE または DROP の実行に伴う停止<br>ABNORMAL — 異常終了 |
| VINDEX_STATE | 現在の VARCHAR インデックス構築状態<br>IDLE — 構築完了、待機中<br>PROGRESS — 構築中<br>IOWAIT — ストレージ I/O 待ち<br>PENDING — テーブルの読み取りロック待ち<br>SHUTDOWN — DELETE または DROP の実行に伴う停止<br>ABNORMAL — 異常終了 |

### V$STORAGE_TAG_CACHE {#vstorage_tag_cache}
---

TAGDATA パーティションテーブルで使うキャッシュの情報を表示します。

| 列名 | 説明 |
| ----------- | ------------------------ |
| POOL_ID | キャッシュプール識別子 |
| CATEGORY | キャッシュされているオブジェクトの分類 |
| USED_MEMORY | 使用中のメモリサイズ |
| BLOCK_COUNT | データキャッシュ数 |
| CACHE_HIT | データキャッシュヒット回数 |
| CACHE_MISS | データキャッシュミス回数 |
| FLUSHOUT | データキャッシュの競合でページを解放した回数 |
| COLD_READ | ストレージから直接読み取ったデータページ数 |
| MEMORY_WAIT | データメモリがキャッシュの競合で待機した回数 |
| IO_WAIT | データ読み取り操作の待機回数 |

### V$STORAGE_TAG_CACHE_BASE {#vstorage_tag_cache_base}
---

タグキャッシュプールの集計情報を表示します。

| 列名 | 説明 |
| -- | -- |
| POOL_ID | キャッシュプール識別子 |
| TOTAL_CACHE_MEMORY | キャッシュメモリの合計 |
| TOTAL_OBJECT_COUNT | キャッシュオブジェクトの総数 |
| TOTAL_LRU_LOOP_COUNT | LRU ループの総数 |

### V$STORAGE_TAG_CACHE_OBJECTS {#vstorage_tag_cache_objects}
---

TAGDATA パーティションテーブルで使う各キャッシュブロックの詳細を表示します。

| 列名 | 説明 |
| ---------- | -------------------------------------------------------------------------------------------------------------------- |
| POOL_ID | このオブジェクトが属する TAG キャッシュプールの識別子 |
| CATEGORY | 格納されたオブジェクトの分類 |
| LATEST_HIT | 最終アクセス時刻 |
| STATUS | キャッシュ状態<br>None — メモリ割り当て完了<br>Resides — キャッシュで保持中<br>Loading — ストレージからテーブルデータを読み込み中<br>ERROR! — 読み込み時にエラー発生 |
| WAIT_COUNT | Loading 状態でキャッシュを読めずに待機した回数 |
| REF_COUNT | 現在のキャッシュブロックを参照中のセッション数 |
| HIT_COUNT | キャッシュブロックの参照回数 |
| TABLE_ID | テーブル識別子 |
| FILE_ID | ファイル識別子 |
| PART_ID | データファイル内のパーティション識別子 |
| SAVE_SCN | テーブル保存 SCN |
| VSAVE_SCN | テーブル保存 SCN |
| DELETE_SCN | DELETE 操作の SCN |
| OFFSET | データファイルオフセット |
| DATA_SIZE | 圧縮前のデータサイズ、または 0 |

### V$STORAGE_TAG_TABLE_FILES {#vstorage_tag_table_files}
---

TAGDATA パーティションテーブルのファイル情報を表示します。

| 列名 | 説明 |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| TABLE_ID | テーブル識別子 |
| FILE_ID | ファイル識別子 |
| STATE | インデックス構築状態<br>COMPLETE — データ保存と構築が完了<br>INDEXING — 構築中<br>FILLED — 満杯で構築待ち<br>PARTIAL — まだ満杯ではなく、構築待ち |
| REF_COUNT | 現在のファイル参照数 |
| LOCK_COUNT | このファイルのロック数。TRANSACTION の行ロックとは別 |
| ROW_COUNT | 削除済みレコードを含めたファイル内のレコード数 |
| DEL_COUNT | ファイルから削除されたレコード数 |
| MIN_DATE | 該当ファイルに記録されたデータの最小日付 |
| MAX_DATE | 該当ファイルに記録されたデータの最大日付 |

### V$STORAGE_TAG_INDEX {#vstorage_tag_index}
---

TAGDATA テーブルに作成したインデックスの情報を表示します。

| 列名 | 説明 |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| TABLE_ID | テーブル識別子 |
| INDEX_ID | インデックス識別子。INDEX_ID が 4294967295 なら、TAG テーブル作成時に自動生成される既定のインデックス |
| INDEX_STATE | インデックス構築状態<br>IDLE — 構築完了、待機中<br>INDEXING — 構築中<br>STORAGE FULL — ディスクが満杯のため構築停止 |
| DISK_INDEX_END_RID | 最後にディスクに反映されたインデックスの EndRID |
| MEMORY_INDEX_END_RID | 最後にメモリに反映されたインデックスの EndRID |
| TABLE_END_RID | 最後にテーブルに反映されたデータの EndRID |

## TAG の区間集計 {#tag-rollup}
### V$ROLLUP {#vrollup}
---

同じジョブ名に異なる入力元が表示される場合は[集計が遅いとき](/ja/dbms-v2/reference/system-catalog/vrollup/)を確認してください。階層が有効かどうかと、すべての元データが集計に反映されたかどうかを区別します。

| 列名 | 説明 |
| -------------- | ------------------------------------------------------- |
| DATABASE_ID | 論理データベース識別子 |
| DATABASE_NAME | 論理データベース名 |
| TABLESPACE_ID | 物理テーブルスペース識別子 |
| ID | ROLLUP ジョブ ID |
| ROLLUP_NAME | ROLLUP 名 |
| ROLLUP_TABLE | ROLLUP テーブル名 |
| SOURCE_TABLE | このジョブが直接読み取る入力元。元 TAG のパーティションや下位集計など |
| COLUMN_NAME | 集計対象の値の列 |
| ROOT_TABLE | 階層の起点となる元 TAG テーブル名 |
| USER_ID | 所有者のユーザー ID |
| OWNER_NAME | 所有者名 |
| INTERVAL_TIME | データ集計間隔（ミリ秒） |
| WAKEUP_INTERVAL| ROLLUP ジョブの実行周期（ミリ秒） |
| LAST_WAKEUP_TIME| スレッドが最後に待機を解除した時刻 |
| NEXT_WAKEUP_TIME| スレッドの次回の待機解除予定時刻 |
| ENABLED | ROLLUP が有効かどうか（1/0） |
| END_RID | この入力元の最終処理位置。実際の遅延時間とは区別 |
| LAST_ELAPSED_MSEC | 直前の ROLLUP 実行にかかった時間（ミリ秒） |
| EXT_TYPE | 0 は通常、1 は EXTENSION、2 は Custom |
| PREDICATE | 条件付き ROLLUP のフィルターまたは Custom の SELECT 本文 |
| RUN_STATE | スレッドの状態（I=INIT、S=SLEEPING、R=RUNNING） |

## ライセンス {#license}
### V$LICENSE_INFO {#vlicense_info}
---

ライセンス情報を表示します。9.0 Standard の Express では[直近で成功した点検の使用量と上限](/ja/dbms-v2/operations/license/)を確認できます。DBS の超過で新しい SELECT が遮断されている場合は、SYS でもこのビューを照会できません。[エラー 3038 のログ確認](/ja/dbms-v2/troubleshooting/express-3038/)を参照してください。

| 列名 | 説明 |
| ---------------- | ---------------------- |
| ID | ライセンス ID |
| ISSUE_DATE | 発行日 |
| TYPE | ライセンスタイプ |
| CUSTOMER | 顧客名 |
| PROJECT | プロジェクト名 |
| COUNTRY_CODE | 国コード |
| INSTALL_DATE | インストール日 |
| VIOLATE_STATUS | ライセンス違反状態 |
| VIOLATE_MSG | ライセンス違反メッセージ |

`V$LICENSE_STATUS` は Standard 8.5.4 サーバーでは公開されていません。Standard Edition で参照できるライセンスのフィールドには `V$LICENSE_INFO` を使用してください。

## ミューテックス待ち {#mutex}
### V$MUTEX {#vmutex}
---

サーバー内部のミューテックスの状態です。特定の在庫行を誰がロックしているかを示す一覧ではありません。行や一意キーの書き込み競合は[ロック待ちと再試行](/ja/dbms-v2/tables/transaction/locking-conflict-timeout/)で確認してください。

`WAIT_MSEC`、`WAIT_AVG_MSEC`、`HELD_MSEC`、`HELD_AVG_MSEC` はミリ秒単位の `DOUBLE` 値です。

| フィールド名 | 説明 | 備考 |
| -------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| OBJECT | ミューテックスオブジェクトのアドレス | |
| NAME | ミューテックス作成時に付けた名前 | |
| TYPE | ミューテックスタイプ | Mutex: pmuMutex<br>RW Mutex: pmuRWMutex |
| OWNER | ミューテックスを取得したスレッドの ID | Mutex — 取得したスレッドがない場合は 0<br>RW Mutex w/ Read-Lock — 0<br>RW Mutex w/ Write-Lock — 書き込みロックを取得したスレッドの ID |
| LOCK_COUNT | ミューテックスを取得したスレッド数 | RW Mutex では 2 以上の場合がある |
| PEND_COUNT | ミューテックスの取得待機中のスレッド数 | TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集 |
| TRY_COUNT | ミューテックスの取得試行回数 | TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集 |
| READ_TRY_COUNT | 読み取りロックの取得試行回数 | RW Mutex が対象。TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集 |
| WRITE_TRY_COUNT | 書き込みロックの取得試行回数 | RW Mutex が対象。TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集 |
| CONFLICT_COUNT | ミューテックスの取得失敗回数 | TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集 |
| READ_CONFLICT_COUNT | 読み取りロックの取得失敗回数 | RW Mutex が対象。TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集 |
| WRITE_CONFLICT_COUNT | 書き込みロックの取得失敗回数 | RW Mutex が対象。TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集 |
| WAIT_MSEC | ミューテックス取得の合計待ち時間 | TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集<br>RW Mutex では記録しない |
| WAIT_AVG_MSEC | ミューテックスの取得試行から成功までの平均時間 | TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集<br>RW Mutex では記録しない |
| HELD_MSEC | ミューテックスの取得から解放までの合計時間 | TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集<br>RW Mutex では記録しない |
| HELD_AVG_MSEC | ミューテックスの取得から解放までの平均時間 | TRACE_MUTEX_WAIT_STATUS=1 の場合のみ収集<br>RW Mutex では記録しない |

### V$MUTEX_WAIT_STAT {#vmutex_wait_stat}
---

現在ミューテックスの取得を待つスレッドのコールスタックを表示します。

| フィールド | 説明 | 備考 |
| --------- | ------------------- | -------------------------------- |
| THREAD_ID | ミューテックスの取得待機中のスレッド ID | |
| OBJECT | 取得を試みているミューテックスのアドレス | V$MUTEX の OBJECT と同じ |
| DEPTH | 呼び出しの深さ | TRACE_MUTEX_WAIT_STACK=1 の場合のみ収集 |
| SYMBOL | ミューテックスの取得を呼び出した関数のシンボル | TRACE_MUTEX_WAIT_STACK=1 の場合のみ収集 |

## Cluster の状態と複製 {#cluster}

次の仮想テーブルは [Cluster ノード](/ja/dbms-v2/reference/configuration/configuration-2/)用です。Standard サーバーには表示されません。実行中のエディションで照会できるかを `V$TABLES` で確認してから使ってください。

### V$NODE_STATUS {#vnode_status}
---

Cluster の各ノードの状態を示します。表示されるのは 1 行だけです。

| 列名 | 説明 |
| -------- | ------------------------------------------------------------- |
| NODETYPE | ノードの種類。クエリで参照できるのは以下の 2 種類だけです。<br>Broker<br>Warehouse |
| STATE | ノード状態 |
| HOST | このノードのホスト名 |
| COORD_HOST | Coordinator のホスト |
| COORD_HTTP_ADMIN_PORT | Coordinator の HTTP 管理ポート |

### V$DDL_INFO {#vddl_info}
---

クラスタで実行した DDL 情報を表示します。

| 列名 | 説明 |
| -------------- | ----------------------- |
| SEQUENCENUMBER | DDL のシーケンス番号 |
| TIME | DDL 実行時刻 |
| VALUE | DDL クエリの結果値（サーバー内部用） |
| CLIENT | クライアント名 |
| BROKER | Leader Broker のノード名 |
| USER | ユーザー名 |
| SQL | DDL クエリの値 |

### V$REPLICATION {#vreplication}
---

レプリケーションの動作情報を表示します。

| 列名 | 説明 |
| ---------------- | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| MODE | サーバー内部用 |
| STATE | ノード状態 |
| ADDR | Replication Manager のアドレス |
| PORT_NO | Replication Manager のポート番号 |
| MAX_SENDER_COUNT | 作成できる Sender の最大数 |
| RUN_SENDER_COUNT | 動作中の Sender の最大数 |

### V$REPL_SENDER {#vrepl_sender}
---

レプリケーション動作時の Sender 情報を表示します。

| 列名 | 説明 |
| ------------------ | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| ID | Sender 識別子 |
| STATUS | Sender スレッドの動作状態 |
| PAYLOAD_SENT_COUNT | Sender が送信したペイロード数 |
| PAYLOAD_SENT_BYTES | Sender が送信したペイロードの合計サイズ |
| QUEUE_REMAIN_COUNT | Send Queue に残るバッファー数 |
| NET_SEND_COUNT | 総送信回数 |
| NET_SEND_SIZE | 総送信サイズ |
| NET_RECV_COUNT | 総受信回数 |
| NET_RECV_SIZE | 総受信サイズ |

### V$REPL_SENDER_META {#vrepl_sender_meta}
---

レプリケーション動作時の Sender メタデータを表示します。

| 列名 | 説明 |
| ---------- | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| SENDER_ID | Sender 識別子 |
| TABLE_ID | 対象テーブル識別子 |
| TABLE_TYPE | 対象テーブル種別 |
| BEGIN_RID | 対象レコードの開始 RID |
| END_RID | 対象レコードの終了 RID |

### V$REPL_RECEIVER {#vrepl_receiver}
---

レプリケーション動作時の Receiver 情報を表示します。

| 列名 | 説明 |
| ------------------ | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| STATUS | Receiver スレッドの動作状態 |
| PAYLOAD_RECV_COUNT | Sender から受信したペイロード数 |
| PAYLOAD_RECV_BYTES | Sender から受信したペイロードの合計サイズ |
| QUEUE_REMAIN_COUNT | Receive Queue に残るバッファー数 |
| NET_SEND_COUNT | 総送信回数 |
| NET_SEND_SIZE | 総送信サイズ |
| NET_RECV_COUNT | 総受信回数 |
| NET_RECV_SIZE | 総受信サイズ |

### V$REPL_RECEIVER_META {#vrepl_receiver_meta}
---

レプリケーション動作時の Receiver メタデータを表示します。

| 列名 | 説明 |
| ---------- | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| TABLE_ID | 対象テーブル識別子 |
| TABLE_TYPE | 対象テーブル種別 |
| BEGIN_RID | 対象レコードの開始 RID |
| END_RID | 対象レコードの終了 RID |

### V$REPL_READER {#vrepl_reader}
---

レプリケーション動作時の Reader 情報を表示します。

| 列名 | 説明 |
| ----------- | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| SENDER_ID | Sender 識別子 |
| ID | Reader 識別子 |
| STATUS | Reader スレッドの動作状態 |
| FETCH_COUNT | FETCH 実行回数 |

### V$REPL_READER_META {#vrepl_reader_meta}
---

レプリケーション動作時の Reader メタデータを表示します。

| 列名 | 説明 |
| ---------- | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| SENDER_ID | Sender 識別子 |
| ID | Reader 識別子 |
| TABLE_ID | 対象テーブル識別子 |
| TABLE_TYPE | 対象テーブル種別 |
| BEGIN_RID | 対象レコードの開始 RID |
| END_RID | 対象レコードの終了 RID |

### V$REPL_WRITER {#vrepl_writer}
---

レプリケーション動作時の Writer 情報を表示します。

| 列名 | 説明 |
| ------------ | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| ID | Writer 識別子 |
| STATUS | Writer スレッドの動作状態 |
| APPEND_COUNT | APPEND 実行回数 |

### V$REPL_WRITER_META {#vrepl_writer_meta}
---

レプリケーション動作時の Writer メタデータを表示します。

| 列名 | 説明 |
| ---------- | ---------------------------------- |
| HOSTNAME | レプリケーションが動作するノードのホスト名 |
| ID | Writer 識別子 |
| TABLE_ID | 対象テーブル識別子 |
| TABLE_TYPE | 対象テーブル種別 |
| BEGIN_RID | 対象レコードの開始 RID |
| END_RID | 対象レコードの終了 RID |

## ビュー一覧、保持、認証 {#others}
### V$TABLES {#vtables}
---

V$ で始まるすべての仮想テーブルを表示します。

| 列名 | 説明 |
| ----------- | ------------ |
| NAME | テーブル名 |
| TYPE | テーブルタイプ |
| DATABASE_ID | 論理データベース識別子 |
| TABLESPACE_ID | 物理テーブルスペース識別子 |
| DATABASE_NAME | 論理データベース名 |
| ID | テーブル識別子 |
| USER_ID | テーブルを作成したユーザー |
| COLCOUNT | 列数 |
| FLAG | テーブル属性フラグ（内部データ） |

### V$COLUMNS {#vcolumns}
---

仮想テーブルの列情報を表示します。

| 列名 | 説明 |
| -------------------- | ---------- |
| NAME | 列名 |
| TYPE | 列のデータ型 |
| DATABASE_ID | 論理データベース識別子 |
| TABLESPACE_ID | 物理テーブルスペース識別子 |
| ID | 列の識別子 |
| LENGTH | 列のサイズ |
| PRECISION | DECIMAL などの精度（全体の桁数） |
| SCALE | DECIMAL などの小数部の桁数 |
| NEXTVAL | AUTO_INCREMENT 列の次の値 |
| EMBEDDING_SPACE | VECTOR 列に宣言した EMBEDDING_SPACE 名。VECTOR 対応ビルドだけで提供 |
| TABLE_ID | テーブル識別子 |
| FLAG | 非公開データ |
| PART_PAGE_COUNT | 未使用 |
| PAGE_VALUE_COUNT | 未使用 |
| MINMAX_CACHE_SIZE | 未使用 |
| MAX_CACHE_PART_COUNT | 未使用 |

### V$RETENTION_JOB {#vretention_job}
---

保持ポリシーを割り当てた TAG、KV、LOG テーブルごとのジョブ状態です。[M$RETENTION](/ja/dbms-v2/reference/system-catalog/meta/#mretention) にポリシーを登録したのに対象がこの一覧にない場合は、データベースと所有者、テーブルへのポリシーの割り当てを確認してください。

| 列名 | 型 | 説明 |
|---|---|---|
| USER_NAME | VARCHAR | テーブル所有者 |
| TABLE_NAME | VARCHAR | ポリシーを割り当てた対象テーブル |
| POLICY_NAME | VARCHAR | 適用したポリシー |
| STATE | VARCHAR | ジョブの状態（RUNNING/WAITING/STOPPED） |
| LAST_DELETED_TIME | DATETIME | 直近で成功した DELETE の削除基準時刻。処理の開始・完了時刻とは別 |
| DATABASE_ID | ULONG | DB 識別子 |
| DATABASE_NAME | VARCHAR | データベースの名前 |
| START_TIME | DATETIME | 初回の基準時刻。START AT を省略した作業では NULL |
| NEXT_RUN_TIME | DATETIME | 現在の未完了回の予定時刻。START AT を省略した作業では NULL |

START_TIME と NEXT_RUN_TIME は既存列の後ろに追加されます。結果を利用するプログラムは必要な列を明示してください。どちらも実際の開始・完了時刻とは別の値です。作成直後は両方が同じで、実行中、遅延中、再試行中は NEXT_RUN_TIME が過去の時刻になる場合があります。

```sql
SELECT DATABASE_NAME, TABLE_NAME, POLICY_NAME, STATE,
       LAST_DELETED_TIME, START_TIME, NEXT_RUN_TIME
  FROM V$RETENTION_JOB
 ORDER BY DATABASE_NAME, TABLE_NAME;
```

START AT を指定したジョブが成功すると、NEXT_RUN_TIME は初回の基準を維持したまま、次に来る予定時刻へ進みます。エラー後に再試行中の回は成功扱いにせず、予定を進めません。Cluster では実際に実行する Broker の予定時刻と状態を確認してください。[保持ポリシーの運用](/ja/dbms-v2/operations/admin/policy-data-retention/#retention-schedule)を参照してください。

### V$USER_AUTH_KEYS {#vuser_auth_keys}
---

登録済みの公開鍵の適用状態を表示します。診断では先に有効状態と有効期間を確認し、共有資料にはアカウント情報、鍵の本文、追加情報を含めないでください。

| 列名 | 説明 |
| -- | -- |
| KEY_ID | 鍵識別子 |
| USER_ID | ユーザー識別子 |
| USER_NAME | ユーザー名 |
| KEY_ALGO | 鍵アルゴリズム |
| KEY_PARAM | 鍵パラメーター |
| PUBKEY | 公開鍵のテキスト |
| ACTIVATED | 鍵が有効かどうか |
| VALID_AFTER | 鍵の有効期間の開始日 |
| VALID_BEFORE | 鍵の有効期間の終了日 |
| COMMENT | 鍵の説明 |
| ADDITIONAL_INFO | 鍵に併せて保存した追加情報 |
