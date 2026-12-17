---
type: docs
title: '20.3.2 仮想テーブル辞典'
weight: 20
toc: true
aliases:
  - /dbms-9.0/reference/system-catalog/virtual/
---

{{< dbms_since >}}

仮想テーブル（動的ビュー）は`V$`で始まり、Machbaseサーバーの現在の運用状態をテーブル形式で表します。読み取り専用で、クエリのたびに最新の状態を返します。

## 仮想テーブル一覧

| カテゴリー | テーブル名 | 説明 |
|---------|------------|------|
| セッション/システム | `V$VERSION` | サーバーバージョン情報 |
| セッション/システム | `V$SESSION` | 現在の接続セッション一覧 |
| ロード | [`V$INSERT_RESULT`](../virtual-table-full/#vinsert-result) | 検証・ロード結果 |
| ロード | [`V$INSERT_ERRORS`](../virtual-table-full/#vinsert-errors) | 拒否行の詳細 |
| ロード | [`V$INSERT_ERROR_SUMMARY`](../virtual-table-full/#vinsert-error-summary) | 原因別の拒否件数 |
| データベース | `V$DATABASES` | アクティブ/マウント済みデータベースの状態 |
| データベース | `V$DATABASE_OPERATIONS` | データベースのライフサイクル操作履歴 |
| セッション/システム | `V$STMT` | 実行中のSQL文 |
| セッション/システム | `V$PROPERTY` | 現在のサーバー設定値 |
| セッション/システム | `V$SYSMEM` | システムのメモリ使用量 |
| セッション/システム | `V$SYSSTAT` | システム統計情報 |
| セッション/システム | `V$SYSTIME` | システム時間統計 |
| ストレージ | `V$STORAGE` | ストレージファイルサイズの概要 |
| ストレージ | `V$STORAGE_USAGE` | ディスク使用量と使用率の上限 |
| ストレージ | `V$STORAGE_TABLES` | テーブル別のストレージ使用量 |
| ストレージ | `V$STORAGE_MOUNT_DATABASES` | マウント済みバックアップデータベース |
| タグRollup | `V$ROLLUP` | Rollupジョブの状態 |
| TAGテーブル | `V$<TABLE>_STAT` | テーブル別のタグ・軸統計。実際の名前はTAGテーブル名から生成 |
| ライセンス | `V$LICENSE_INFO` | ライセンス情報 |
| ロック | `V$MUTEX` | ロック状況 |

`V$<TABLE>_STAT`はTAGテーブルごとに動的に作成されるため、固定のグローバル仮想テーブル一覧とは
区別します。時間軸・距離軸別の列名と型は
[TAG別統計ビュー](/dbms/tag-table-usage/query-analysis/#tag-stat-axis-schema)を参照してください。

## V$VERSION

サーバーバージョン情報を参照します。

| 列名 | 説明 |
|----------|------|
| `BINARY_SIGNATURE` | サーバーバージョン文字列 |

```sql
SELECT binary_signature FROM v$version;
```

## V$DATABASES

論理データベースとマウント済みデータベースの状態を参照します。`DATABASE_ID`は論理カタログの
識別子であり、`TABLESPACE_ID`とは異なります。

| 列 | 説明 |
|------|------|
| `DATABASE_ID` | 論理データベース識別子 |
| `SOURCE_DATABASE_ID` | マウント済みバックアップの元のデータベース識別子 |
| `NAME` | データベース名またはマウントのエイリアス |
| `KIND` | `ACTIVE`または`MOUNTED` |
| `ACCESS_MODE` | `READ_WRITE`または`READ_ONLY` |
| `CAN_USE` | `USE`で選択できるかどうか |
| `STATE` | ライフサイクルの状態 |
| `IS_DEFAULT` | デフォルトの`MACHBASEDB`かどうか |

```sql
SELECT database_id, name, kind, access_mode, can_use, state, is_default
  FROM v$databases
 ORDER BY database_id;
```

## V$DATABASE_OPERATIONS

`CREATE`、`ALTER`、`DROP`、`BACKUP`、`RESTORE`、`MOUNT`、`UMOUNT`操作の状態とエラーを参照します。
`FAILED_NEEDS_ACTION`状態の場合は、実際の`V$DATABASES`の状態とサーバーログも確認してください。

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

## V$SESSION

現在の接続セッションの一覧と状態を表示します。

| 列名 | 説明 |
|----------|------|
| `ID` | セッション識別子 |
| `CLOSED` | 接続が閉じているかどうか（0: アクティブ） |
| `USER_ID` | ユーザー識別子 |
| `LOGIN_TIME` | 接続時刻 |
| `CLIENT_TYPE` | 接続クライアントのタイプ |
| `USER_NAME` | ユーザー名 |
| `USER_IP` | ユーザーIPアドレス |
| `SQL_LOGGING` | セッションのSQLトレースログ用ビットマスクです。初期値はサーバーの設定値（既定値`11`）を継承します。[SET SQL_LOGGING](../../sql/syntax/system-session-alter-syntax/#set-sql_logging)を参照してください。 |
| `IDLE_TIMEOUT` | アイドル状態のセッションを終了するまでの時間（秒） |
| `QUERY_TIMEOUT` | クエリ応答の待機時間 |

```sql
-- 現在のアクティブセッション一覧
SELECT id, user_name, user_ip, client_type, login_time
  FROM v$session
 WHERE closed = 0
 ORDER BY login_time;
```

`V$PROPERTY.VALUE`で現在のサーバー設定値を確認します。`V$SESSION`の各行は、該当するセッションのビットマスクを示します。

```sql
SELECT NAME, VALUE FROM V$PROPERTY WHERE NAME = 'SQL_LOGGING';
SELECT ID, SQL_LOGGING FROM V$SESSION;
```

## V$STMT

現在実行中または待機中のSQL文の情報を表示します。

| 列名 | 説明 |
|----------|------|
| `ID` | クエリ識別子 |
| `SESS_ID` | クエリを実行したセッションの識別子 |
| `STATE` | クエリ状態 |
| `RECORD_SIZE` | SELECT実行時の結果レコードサイズ |
| `QUERY` | クエリのテキスト |

```sql
-- 実行中のクエリの確認
SELECT id, sess_id, state, query
  FROM v$stmt
 WHERE state LIKE 'Execute in progress%'
    OR state LIKE 'Fetch in progress%'
    OR state LIKE 'Append in progress%';
```

## V$PROPERTY

サーバーに設定されたすべてのプロパティ値を参照します。

| 列名 | 説明 |
|----------|------|
| `NAME` | プロパティ名 |
| `VALUE` | 現在の設定値 |
| `TYPE` | データ型 |
| `DEFLT` | デフォルト値 |
| `MIN` | 最小値 |
| `MAX` | 最大値 |

```sql
-- 特定設定値の確認
SELECT name, value, deflt
  FROM v$property
 WHERE name IN ('PORT_NO', 'TRACE_LOG_LEVEL', 'MAX_SESSION_COUNT');

-- デフォルト値と異なる設定のみ参照
SELECT name, value, deflt
  FROM v$property
 WHERE value != deflt
 ORDER BY name;
```

## 8.7.0 以降で非対応のカタログ {#removed-catalogs-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

以下のカタログは 8.5 系で使用します。移行先とアップグレード後の確認手順は
[8.7.0 で削除された機能](../../support-scope-constraints/compatibility-version/#removed-features-870)を参照してください。

| 機能 | カタログ | サポート状況 |
|---|---|---|
| DB HTTP/REST | `V$HTTP_STATUS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| Result Cache | `V$RS_CACHE_LIST`, `V$RS_CACHE_STAT` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| STREAM SQL | `SYS_STREAM_STMTS`, `V$STREAMS` | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

従来の列と照会の例は[8.5 システムカタログ](../../../../dbms-8.5/configuration/virtual-table/)を参照してください。

## V$STORAGE_USAGE

ストレージシステムのディスク使用状況を表示します。

| 列名 | 説明 |
|----------|------|
| `TOTAL_SPACE` | データディレクトリがあるストレージの総容量 |
| `USED_SPACE` | 使用中の容量 |
| `USED_RATIO` | 使用率（%） |
| `RATIO_CAP` | 使用量の上限（超過時は取り込みを停止） |

```sql
SELECT total_space, used_space, used_ratio, ratio_cap
  FROM v$storage_usage;
```

## V$SYSMEM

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

## V$LICENSE_INFO

サーバーのライセンス情報を参照します。

| 列名 | 説明 |
|----------|------|
| `ID` | ライセンスID |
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

## 全仮想テーブル一覧の確認

```sql
-- 現在のサーバーで参照できる全V$仮想テーブル一覧
SELECT name
  FROM v$tables
 WHERE name LIKE 'V$%'
 ORDER BY name;
```

> 仮想テーブルは読み取り専用です。Cluster Editionでのみ提供するテーブル（V$NODE_STATUS、V$REPLICATIONなど）は、Standard Editionでは参照できません。

## 9.0.0のカタログ変更 {#removed-catalogs-900}

| カタログ項目 | 従来の用途 | サポート状況 |
| --- | --- | --- |
| `SYS_COLLECTORS` | 登録済みCollector | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SYS_COLLECTORMANAGERS` | Collectorマネージャーと接続先 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `V$SESSION.TRANSACTION_BUSY_TIMEOUT_MS` | 8.7のセッション書き込み待機時間（ミリ秒） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

[9.0.0以降でサポートされない機能](../../support-scope-constraints/compatibility-version/#removed-features-900)
