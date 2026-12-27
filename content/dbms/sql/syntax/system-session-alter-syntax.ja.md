---
type: dbms
title: ALTER SYSTEM と ALTER SESSION
weight: 210
toc: true
description: 現在の接続だけの設定とサーバー全体の変更を区別し、同じ接続でセッション ID、設定値、取り込みエラーを確認します。
aliases:
  - /dbms/reference/sql/syntax/system-session-alter-syntax/
  - /dbms-9.0/reference/sql/syntax/system-session-alter-syntax/
---

{{< dbms_since >}}

サーバー全体の設定変更や他セッションの制御には `ALTER SYSTEM` を使います。`ALTER SESSION` は現在の接続だけに適用されます。接続プールを使う場合は返却前に設定を元に戻してください。

| 状況 | 確認するコマンド |
|---|---|
| 時間のかかる SQL を 1 つ停止する | [CANCEL SESSION](#kill-session--cancel-session) |
| スキーマ変更中のロック競合 | [DDL_LOCK_TIMEOUT](#set-ddl_lock_timeout) |
| クエリの待ち時間と接続のアイドル時間を区別 | [QUERY_TIMEOUT](#set-query_timeout) · [SESSION_IDLE_TIMEOUT_SEC](#set-session_idle_timeout_sec) |
| 現在の接続のタイムゾーンとエラーの詳細 | [セッション設定の確認](#settings90) |
| 入力ファイルで拒否された値を確認 | [INSERT_ERROR_PREVIEW と CLEAR_INSERT_ERRORS](#insert-preview) |

`ALTER SYSTEM` の通常の管理権限は `SYS` または対象データベースの `ALTER` です。権限付与の例は[GRANT](/ja/dbms/sql/syntax/user-auth-syntax/#grant-revoke)を参照してください。セッションの終了とキャンセルには、次の対象別の制限も適用されます。

## ALTER SYSTEM {#alter-system}

{{< sql_syntax name="system" >}}

### コマンド一覧 {#command-list}

| コマンド | 説明 |
|--------|------|
| `KILL SESSION n` | 指定セッションを強制終了 |
| `CANCEL SESSION n` | セッションを維持し、実行中のクエリだけをキャンセル |
| `CHECKPOINT` | メモリバッファーを直ちにディスクへ同期 |
| `FREEZE` | 全 DML を一時停止（バックアップ準備用） |
| `UNFREEZE` | FREEZE で停止した DML を再開 |
| `FLUSH AGER` | Ager スレッドを直ちに実行して期限切れデータを整理 |
| `FLUSH SYS_STAT` | クエリオプティマイザー用のシステム統計を更新 |
| `FLUSH PVO_CACHE` | PVO Statement キャッシュを初期化 |
| `FLUSH PAGE_CACHE` | OS ページキャッシュを強制解放 |
| `FLUSH TAG_CACHE` | TAG テーブルのメタデータキャッシュを初期化 |
| `INSTALL LICENSE` | デフォルトパスのライセンスファイルをインストール |
| `INSTALL LICENSE = 'path'` | 指定パスのライセンスファイルをインストール |
| `CHECK DISK_USAGE` | LOG テーブルのディスク使用量を再計算 |
| `SET property = value` | システムプロパティの動的変更 |

---

### KILL SESSION / CANCEL SESSION {#kill-session--cancel-session}

明示的トランザクションのキャンセルやタイムアウト後は、接続をプールに返す前に[トランザクションとカーソルの状態](/ja/dbms/tables/transaction/transaction/#cancel-recovery)を確認してください。

```text
alter_system_kill_session_stmt   ::= 'ALTER SYSTEM KILL SESSION'   session_id
alter_system_cancel_session_stmt ::= 'ALTER SYSTEM CANCEL SESSION' session_id
```

まず対象の接続を特定します。`V$STMT` で見つけた文の `SESS_ID` を `V$SESSION.ID` と照合してください。以下の 6 と 12 は例のセッション番号です。接続ユーザーと実行中の文を確認せずにこの番号を使うと、別の処理を中断するおそれがあります。

```sql
-- 現在のセッション一覧を確認
SELECT id, user_id, client_type FROM v$session;
```

**現在の文だけを停止**するには同じユーザーまたは SYS が `CANCEL SESSION` を使用します。実行中だった文が終了し、接続を再利用できることを確認してください。

```sql
ALTER SYSTEM CANCEL SESSION 6;
```

**接続そのものを終了**する場合にだけ SYS が `KILL SESSION` を実行します。終了後、未確定のトランザクションと自動再接続による再試行の結果を確認してください。

```sql
ALTER SYSTEM KILL SESSION 12;
```

---

### CHECKPOINT {#checkpoint}

```text
alter_system_checkpoint_stmt ::= 'ALTER SYSTEM CHECKPOINT'
```

メモリにバッファーされたデータを直ちにディスクへ同期します。

```sql
ALTER SYSTEM CHECKPOINT;
```

---

### FREEZE / UNFREEZE {#freeze--unfreeze}

```text
alter_system_freeze_stmt   ::= 'ALTER SYSTEM FREEZE'
alter_system_unfreeze_stmt ::= 'ALTER SYSTEM UNFREEZE'
```

ファイルシステムのスナップショットなどで一貫性が必要なときは DML を一時停止します。適用範囲と書き込みの停止時間を先に確認してください。点検に失敗した場合も `UNFREEZE` を実行し、収集プログラムの書き込みが再開したことを確認します。[オンラインバックアップ](/ja/dbms/sql/syntax/backup-restore-mount-syntax/)には目的に合ったバックアップ構文を使います。

```sql
ALTER SYSTEM FREEZE;
-- (バックアップまたは点検を実行)
ALTER SYSTEM UNFREEZE;
```

---

### FLUSH {#flush}

```text
alter_system_flush_stmt ::=
    'ALTER SYSTEM FLUSH'
    ( 'AGER'
    | 'SYS_STAT'
    | 'PVO_CACHE'
    | 'PAGE_CACHE'
    | 'TAG_CACHE' )
```

```sql
-- Agerを即時実行（期限切れデータを整理）
ALTER SYSTEM FLUSH AGER;

-- クエリオプティマイザーの統計を更新
ALTER SYSTEM FLUSH SYS_STAT;

-- PVO Statementキャッシュを初期化
ALTER SYSTEM FLUSH PVO_CACHE;

-- OSページキャッシュを強制解放
ALTER SYSTEM FLUSH PAGE_CACHE;

-- TAGメタデータキャッシュを初期化
ALTER SYSTEM FLUSH TAG_CACHE;
```

---

### INSTALL LICENSE {#install-license}

```text
-- デフォルトパス ($MACHBASE_HOME/conf/license.dat)
alter_system_install_license_stmt ::= 'ALTER SYSTEM INSTALL LICENSE'

-- 指定パス
alter_system_install_license_path_stmt ::= 'ALTER SYSTEM INSTALL LICENSE' '=' "'" path "'"
```

インストールするファイルの場所に合わせて 2 つのコマンドから 1 つだけを実行します。パスは DB サーバー側が基準です。完了後に[ライセンスの種類と使用量](/ja/dbms/operations/license/)を確認します。すでに参照が制限されている場合は[エラー 3038 の確認手順](/ja/dbms/troubleshooting/express-3038/)に従います。

```sql
-- デフォルトパスからインストール
ALTER SYSTEM INSTALL LICENSE;

-- 指定パスからインストール
ALTER SYSTEM INSTALL LICENSE = '/tmp/new_license.dat';
```

---

### CHECK DISK_USAGE {#check-disk_usage}

```text
alter_system_check_disk_stmt ::= 'ALTER SYSTEM CHECK DISK_USAGE'
```

`V$STORAGE` の `DC_TABLE_FILE_SIZE` 値をファイルシステムから再計算します。プロセス障害や停電後に使用量が不正確な場合に使用します。

```sql
ALTER SYSTEM CHECK DISK_USAGE;
```

---

### SET (システムプロパティの動的変更) {#set-dynamic-system-properties}

```text
alter_system_set_stmt ::=
    'ALTER SYSTEM SET' property_name '=' value_expr

value_expr ::=
    value
  | property_name '|'  number   -- ビットOR（フラグ追加）
  | property_name '&' '~' number -- ビットAND NOT（フラグ削除）
```

以下は変更可能なプロパティの例です。現在値を記録し、対応範囲内で 1 項目ずつ変更します。

| プロパティ | 説明 |
|------|------|
| `QUERY_PARALLEL_FACTOR` | クエリの並列処理スレッド数 |
| `DEFAULT_DATE_FORMAT` | デフォルトの日付形式（例 `'YYYY-MM-DD HH24:MI:SS'`） |
| `TRACE_LOG_LEVEL` | トレースログレベル（ビットフラグ） |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | ディスク列指向ページキャッシュの最大サイズ |
| `MAX_SESSION_COUNT` | 最大セッション数 |
| `SESSION_IDLE_TIMEOUT_SEC` | セッションのアイドルタイムアウト（秒） |
| `PROCESS_MAX_SIZE` | プロセスの最大メモリサイズ |
| `TAG_CACHE_MAX_MEMORY_SIZE` | TAG キャッシュの最大メモリサイズ |
| `PVO_CACHE_ENABLE` | PVO キャッシュの有効化（0/1） |
| `PVO_CACHE_MAX_MEMORY_SIZE` | PVO キャッシュの最大メモリサイズ |

```sql
-- 値を直接設定
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET DEFAULT_DATE_FORMAT = 'YYYY-MM-DD HH24:MI:SS';
-- 変更前の現在値を確認
SELECT NAME, VALUE, MIN, MAX
  FROM V$PROPERTY
 WHERE NAME = 'MAX_SESSION_COUNT';

-- ビットフラグの追加（OR）
ALTER SYSTEM SET TRACE_LOG_LEVEL = TRACE_LOG_LEVEL | 0x00000004;

-- ビットフラグの削除（AND NOT）
ALTER SYSTEM SET TRACE_LOG_LEVEL = TRACE_LOG_LEVEL & ~0x00000001;

-- 16進数で設定
ALTER SYSTEM SET TRACE_LOG_LEVEL = 0x00000003;
```

---

## ALTER SESSION {#alter-session}

{{< sql_syntax name="session" >}}

[INSERT_ERROR_PREVIEW / CLEAR_INSERT_ERRORS](#insert-preview)

セッション単位のパラメーターを変更します。

```text
alter_session_stmt ::=
    'ALTER SESSION SET' session_property_name '=' value
```

### セッション設定の確認 {#settings90}

{{< dbms_since "v9.0.0" >}}

| ALTER SESSION SET | 値 |
|---|---|
| [STANDARD_CONFORMING_STRINGS](/ja/dbms/sql/syntax/string-literals/) | ON, OFF (既定) |
| [TIMEZONE](/ja/dbms/reference/configuration/configuration-timezone/#zone90) | `'UTC'`, `'+0900'`, `'America/New_York'` |
| [DETAILED_ERRORS](/ja/dbms/reference/error-codes/#sqlstate) | ON, OFF (既定) |

```sql
SELECT ID, TIMEZONE, TIMEZONE_OFFSET, STANDARD_CONFORMING_STRINGS,
       DETAILED_ERRORS FROM V$SESSION;
```

`TIMEZONE_OFFSET` は秒単位で読み取り専用です。接続をプールに返す前に設定を戻します。

`ERR-02391` の詳細診断は `SQLSTATE=21000` を表示します。`POSITION` は元の SQL で位置が分かるときだけ表示されます。更新済み SDK では OFF でも
SQLSTATE を取得できます。[同順位の解消方法](/ja/dbms/troubleshooting/tie-conflict/#compatibility)

### SET SQL_LOGGING {#set-sql_logging}

{{< dbms_since "v8.5.0" >}}

現在のセッションのビットマスクを `0`～`15` の 10 進数で指定します。変更は直ちに適用されます。新規セッションは[サーバー設定値](/ja/dbms/reference/configuration/configuration/#sql_logging)（既定値 `11`）を継承します。

| ビット値（10 進数） | 記録する対象 |
|---|---|
| `1` | 解析・検証・最適化を含む SQL 準備段階のエラー |
| `2` | 直接実行モードで成功した DDL |
| `4` | SELECT・INSERT など、DML に分類された成功ステートメント |
| `8` | 成功した DELETE ステートメント |

必要なビット値を足します。`3` は `1 + 2`、`11` は `1 + 2 + 8` で、`15` は 4 ビットすべてを有効にします。`0` にするとこの SQL ログを無効にします。通常の DELETE はビット値 `8` に当たります。一部の ROLLUP DELETE は DML と DELETE の両方に分類されます。

```sql
ALTER SESSION SET SQL_LOGGING = 15;
SELECT ID, SQL_LOGGING FROM V$SESSION;
ALTER SESSION SET SQL_LOGGING = 0;
```

PREPARE エラーの記録にはビット値 `1` が必要です。SQL 実行経路の EXECUTE エラーは、該当する成功ログのビットが無効でも、ビットマスクが `0` より大きければ記録されます。FETCH 経路のエラーの記録にはビット値 `2` が必要です。DDL が PREPARE 段階で失敗した場合は PREPARE の規則が適用されます。管理コマンドが記録されるかどうかは分類と実行経路によって決まります。この設定はステートメント単位のトレースログを制御します。Append の呼び出しや行ごとの変更履歴を監査するには、別の設定が必要です。

### SET DEFAULT_DATE_FORMAT {#set-default_date_format}

```sql
ALTER SESSION SET DEFAULT_DATE_FORMAT = 'YYYY-MM-DD HH24:MI:SS';
ALTER SESSION SET DEFAULT_DATE_FORMAT = 'YYYYMMDD';
```

### SET SHOW_HIDDEN_COLS {#set-show_hidden_cols}

`SELECT *` で隠し列（`_arrival_time`）も表示するか設定します。

```sql
ALTER SESSION SET SHOW_HIDDEN_COLS = 1;  -- 隠し列を表示
ALTER SESSION SET SHOW_HIDDEN_COLS = 0;  -- 隠し列を非表示（デフォルト）
```

### SET FEEDBACK_APPEND_ERROR {#set-feedback_append_error}

Append API のエラーメッセージをクライアントへ送信するか設定します。

```sql
ALTER SESSION SET FEEDBACK_APPEND_ERROR = 1;  -- エラーメッセージを送信（サーバーのデフォルト）
ALTER SESSION SET FEEDBACK_APPEND_ERROR = 0;  -- エラーメッセージを送信しない
```

### SET MAX_QPX_MEM {#set-max_qpx_mem}

単一 SQL の GROUP BY、DISTINCT、ORDER BY で使用できる最大メモリ（バイト）です。

```sql
ALTER SESSION SET MAX_QPX_MEM = 1073741824;  -- 1GB
```

### SET DDL_LOCK_TIMEOUT {#set-ddl_lock_timeout}

Standard Edition で競合する DDL ロックの待機時間を秒単位で指定します。デフォルトは `0`、範囲は `0`~`1000000` です。
`0` の場合は待機せず、直ちに `ERR-02031: Resource busy (<object>)` を返します。

```sql
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;  -- Wait up to 10 seconds
```

実行中の DDL の待機時間は変わらず、新しい値は次の DDL から適用します。セッションごとの現在値は
`V$SESSION.DDL_LOCK_TIMEOUT` で確認します。

```sql
SELECT id, user_name, ddl_lock_timeout
  FROM v$session
 WHERE closed = 0
 ORDER BY id;
```

競合範囲とエラー処理は[DDL の同時実行とロック](/ja/dbms/sql/syntax/ddl-syntax/#ddl-concurrency)を参照してください。

### SET SESSION_IDLE_TIMEOUT_SEC {#set-session_idle_timeout_sec}

アイドル状態のセッションで接続を維持する最大時間（秒）です。

```sql
ALTER SESSION SET SESSION_IDLE_TIMEOUT_SEC = 300;  -- 5 minutes
```

### SET QUERY_TIMEOUT {#set-query_timeout}

クエリ実行の最大待機時間（秒）です。超過するとクエリを自動中止します。

```sql
ALTER SESSION SET QUERY_TIMEOUT = 60;  -- 60 seconds
```

---

## 関連ビュー {#related-views}

| ビュー | 説明 |
|----|------|
| `v$session` | 現在の接続セッション一覧とセッション別パラメーター |
| `v$storage` | ディスク使用量情報（`DC_TABLE_FILE_SIZE` など） |
| `v$license_info` | インストール済みライセンス情報 |
| `v$property` | システムプロパティと現在値 |

```sql
-- セッション一覧を参照
SELECT id, user_id, client_type, login_time FROM v$session;

-- システムプロパティを確認
SELECT name, value FROM v$property WHERE name = 'TRACE_LOG_LEVEL';
```

---

## 関連ドキュメント {#related-documentation}

- [ALTER SYSTEM 運用ガイド](/ja/dbms/operations/admin/alter-system/) - 詳細な運用手順とコマンド別の動作説明
- [GRANT/REVOKE](/ja/dbms/sql/syntax/user-auth-syntax/#grant-revoke) - ALTER SYSTEM 権限の付与

## TRANSACTION_BUSY_TIMEOUT_MS {#transaction_busy_timeout_ms}

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.7 で現在の接続の書き込み競合時の待機時間を設定し、V$SESSION で確認します。次の SQL は 8.7 でのみ実行してください。

```sql
ALTER SESSION SET TRANSACTION_BUSY_TIMEOUT_MS = 0;
SELECT ID, TRANSACTION_BUSY_TIMEOUT_MS FROM V$SESSION;
```

9.0 の `QUERY_TIMEOUT` は DML のロック待ちを含むクエリ実行時間を制限します。Standard Edition の DDL 待機には `DDL_LOCK_TIMEOUT` を使います。どちらも秒単位なので、旧設定のミリ秒値をそのまま転記しないでください。

[9.0.0 以降でサポートされないプロパティ](/ja/dbms/reference/configuration/configuration/#removed-properties-900)

## ALTER SYSTEM FLUSH RESULT_CACHE {#alter-system-flush-result_cache}

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5 では `ALTER SYSTEM FLUSH RESULT_CACHE` でキャッシュされたクエリ結果を消去していました。`V$RS_CACHE_LIST` と `V$RS_CACHE_STAT` で状態を確認します。引き続き対応している PVO Cache は実行計画を再利用し、クエリ結果は保存しません。

[8.5 からの移行](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## ロードエラーのプレビューと初期化 {#insert-preview}

{{< dbms_since "v9.0.0" >}}

`INSERT_ERROR_PREVIEW` が既定値の `OFF` でも、`VALIDATE` と `ON ERROR IGNORE` は診断情報を収集します。`INSERT ... SELECT` と `COPY ... FROM FILE` の両方が対象です。この設定で決まるのは、拒否された**値の一部**を保存するかどうかです。エラー番号や理由だけが必要ならオフのままにします。

| 確認する情報 | 同じ接続で参照するビュー |
|---|---|
| 実行した作業と、拒否された行数・保存された行数 | `V$INSERT_RESULT` |
| エラーごとの該当行数 | `V$INSERT_ERROR_SUMMARY` |
| 入力のどの行・列で何のエラーが発生したか | `V$INSERT_ERRORS` |

[列対応の実習](/ja/dbms/sql/syntax/validate/#mapping)の空の `ZZ_MAP` と 3 行が入った `ZZ_SOURCE` を使います。プレビューを確認するには検証の**前**に有効にします。前の検証で保存していない値は復元できません。

```sql
ALTER SESSION SET INSERT_ERROR_PREVIEW=ON;

VALIDATE INSERT INTO ZZ_MAP BY NAME
SELECT NOTE AS LABEL, DEVICE_NO AS ID
FROM ZZ_SOURCE ORDER BY SEQ;

SELECT ERROR_NO, REASON, COLUMN_NAME, VALUE_KIND, VALUE_LENGTH,
       VALUE_PREVIEW, TRUNCATED
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;

```

2 行目のキー重複と 3 行目の長さ超過が確認できます。診断に必要な情報を確認し、エラー情報を消すときだけ次の文を実行します。

```sql
ALTER SESSION SET CLEAR_INSERT_ERRORS=ON;
SELECT COUNT(*) FROM V$INSERT_ERRORS;
```

CSV の読み取りエラーではレコードの先頭、対象エラーでは確認可能な入力値の一部を最大 256 バイト表示します。バイナリは 16 進数、切り詰め時は `TRUNCATED=1` です。メッセージや値に機密情報が含まれる場合があります。

`CLEAR_INSERT_ERRORS=ON` は 3 つの診断ビューとプレビュー設定を初期化します。最後のクエリ結果は 0 です。接続をプールに返す前に必要な結果を保存し、初期化してください。

通常の取り込みや `ON ERROR STOP` だけを実行した後は、前回の診断が残っている場合があります。`EXECUTION_ID` と対象テーブルを併せて確認してください。[CSV の検証と再取り込み](/ja/dbms/ingestion/validate-load/)・[エラー原因別の対処](/ja/dbms/files/read/troubleshooting/#load-errors)・[3 つの診断ビューの列](/ja/dbms/reference/system-catalog/virtual-table-full/#insert-errors)
