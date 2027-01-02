---
type: dbms
title: "V$BACKUP_* · バックアップ状態とポリシー"
weight: 51
toc: true
description: "運用ビュー 6 種類の列、型、照会例です。"
nextstep: backup/monitor
---

{{< dbms_since "v9.0.0" >}} Standard Edition

SYS 専用です。_BYTES はバイト単位です。[容量計画と照会](/ja/dbms/backup/monitor/)

## V$BACKUP_JOBS {#jobs}

```sql
SELECT URI, STATE, FILE_COUNT, LOGICAL_BYTES, UPLOADED_BYTES
    FROM V$BACKUP_JOBS;
```

| 列 | 型 | 意味 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | バックアップ ID |
| `STORAGE` | VARCHAR | 媒体 |
| `SOURCE_NAME` | VARCHAR | 原本名、全体は ALL |
| `TABLE_NAME` | VARCHAR | テーブル名 |
| `OWNER_NAME` | VARCHAR | テーブル所有者 |
| `DATABASE_NAME` | VARCHAR | DB 名 |
| `SCOPE_TYPE` | VARCHAR | 対象範囲 |
| `BACKUP_TYPE` | VARCHAR | 完全・増分・期間 |
| `URI` | VARCHAR | 保存先 |
| `STATE` | VARCHAR | 状態 |
| `START_TIME` | DATETIME | 開始時刻 |
| `ELAPSED_MS` | DOUBLE | 経過ミリ秒 |
| `PARALLELISM` | INTEGER | 並列数 |
| `FILE_COUNT` | LONG | 論理ファイル数 |
| `OBJECT_COUNT` | LONG | オブジェクト数 |
| `LOGICAL_BYTES` | LONG | 論理サイズ |
| `USER_READ_BYTES` | LONG | ユーザーデータ読み取り |
| `TX_ROWS_READ` | LONG | TRANSACTION 読み取り行数 |
| `LOOKUP_ROWS_READ` | LONG | LOOKUP 読み取り行数 |
| `USER_UPLOADED_BYTES` | LONG | ユーザーデータ転送 |
| `META_READ_BYTES` | LONG | メタデータ読み取り |
| `UPLOADED_BYTES` | LONG | 総転送量 |
| `REUSED_BYTES` | LONG | 再利用データ |
| `LAST_ERROR` | VARCHAR | 直近のエラー |


## V$BACKUP_HISTORY {#history}

```sql
SELECT URI, BACKUP_TYPE, STATE, START_TIME, ELAPSED_MS, LAST_ERROR
    FROM V$BACKUP_HISTORY ORDER BY START_TIME DESC;
```

| 列 | 型 | 意味 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | バックアップ ID |
| `STORAGE` | VARCHAR | 媒体 |
| `SOURCE_NAME` | VARCHAR | 原本名、全体は ALL |
| `TABLE_NAME` | VARCHAR | テーブル名 |
| `OWNER_NAME` | VARCHAR | テーブル所有者 |
| `POLICY_NAME` | VARCHAR | ポリシー名 |
| `DATABASE_NAME` | VARCHAR | DB 名 |
| `DATABASE_ID` | LONG | DB ID |
| `SCOPE_TYPE` | VARCHAR | 対象範囲 |
| `BACKUP_TYPE` | VARCHAR | 完全・増分・期間 |
| `URI` | VARCHAR | 保存先 |
| `STATE` | VARCHAR | 状態 |
| `START_TIME` | DATETIME | 開始時刻 |
| `END_TIME` | DATETIME | 元の終了時刻 |
| `ELAPSED_MS` | DOUBLE | 経過ミリ秒 |
| `PARALLELISM` | INTEGER | 並列数 |
| `COMPRESSION` | VARCHAR | 圧縮方式 |
| `FILE_COUNT` | LONG | 論理ファイル数 |
| `OBJECT_COUNT` | LONG | オブジェクト数 |
| `LOGICAL_BYTES` | LONG | 論理サイズ |
| `USER_READ_BYTES` | LONG | ユーザーデータ読み取り |
| `TX_ROWS_READ` | LONG | TRANSACTION 読み取り行数 |
| `LOOKUP_ROWS_READ` | LONG | LOOKUP 読み取り行数 |
| `USER_UPLOADED_BYTES` | LONG | ユーザーデータ転送 |
| `META_READ_BYTES` | LONG | メタデータ読み取り |
| `UPLOADED_BYTES` | LONG | 総転送量 |
| `REUSED_BYTES` | LONG | 再利用データ |
| `COMPRESSION_RATIO` | DOUBLE | 再利用を除く論理サイズ ÷ 転送量 |
| `CHANGE_BOUNDARY` | LONG | 変更追跡境界 |
| `FIRST_BACKUP_UUID` | VARCHAR | 初回完全 ID |
| `SOURCE_UUID` | VARCHAR | 原本 ID |
| `TABLE_ID` | LONG | テーブル ID |
| `RECLAIMED_BYTES` | LONG | 累積回収量 |
| `LAST_ERROR` | VARCHAR | 直近のエラー |


## V$BACKUP_STORAGE {#storage}

```sql
SELECT URI, LOGICAL_BYTES, REUSED_BYTES, COMPRESSION_RATIO
    FROM V$BACKUP_STORAGE;
```

| 列 | 型 | 意味 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | バックアップ ID |
| `STORAGE` | VARCHAR | 媒体 |
| `SOURCE_NAME` | VARCHAR | 原本名、全体は ALL |
| `TABLE_NAME` | VARCHAR | テーブル名 |
| `OWNER_NAME` | VARCHAR | テーブル所有者 |
| `URI` | VARCHAR | 保存先 |
| `STATE` | VARCHAR | 状態 |
| `LOGICAL_BYTES` | LONG | 論理サイズ |
| `UPLOADED_BYTES` | LONG | 総転送量 |
| `REUSED_BYTES` | LONG | 再利用データ |
| `COMPRESSION_RATIO` | DOUBLE | 再利用を除く論理サイズ ÷ 転送量 |
| `FILE_COUNT` | LONG | 論理ファイル数 |
| `OBJECT_COUNT` | LONG | オブジェクト数 |


## V$BACKUP_CHANGE_TRACKING {#change-tracking}

```sql
SELECT URI, USER_READ_BYTES, USER_UPLOADED_BYTES, META_READ_BYTES,
       TX_ROWS_READ, LOOKUP_ROWS_READ, REUSED_BYTES, REBUILT_BYTES
    FROM V$BACKUP_CHANGE_TRACKING;
```

| 列 | 型 | 意味 |
|---|---|---|
| `BACKUP_UUID` | VARCHAR | バックアップ ID |
| `SOURCE_UUID` | VARCHAR | 原本 ID |
| `STORAGE` | VARCHAR | 媒体 |
| `SOURCE_NAME` | VARCHAR | 原本名、全体は ALL |
| `TABLE_NAME` | VARCHAR | テーブル名 |
| `OWNER_NAME` | VARCHAR | テーブル所有者 |
| `DATABASE_NAME` | VARCHAR | DB 名 |
| `DATABASE_ID` | LONG | DB ID |
| `STATE` | VARCHAR | 状態 |
| `URI` | VARCHAR | 保存先 |
| `CHANGE_BOUNDARY` | LONG | 変更追跡境界 |
| `USER_READ_BYTES` | LONG | ユーザーデータ読み取り |
| `TX_ROWS_READ` | LONG | TRANSACTION 読み取り行数 |
| `LOOKUP_ROWS_READ` | LONG | LOOKUP 読み取り行数 |
| `USER_UPLOADED_BYTES` | LONG | ユーザーデータ転送 |
| `META_READ_BYTES` | LONG | メタデータ読み取り |
| `REUSED_BYTES` | LONG | 再利用データ |
| `REBUILT_BYTES` | LONG | 再構成データ |


## V$BACKUP_RECLAIM {#reclaim}

```sql
SELECT URI, STATE, RECLAIMED_BYTES FROM V$BACKUP_RECLAIM;
```

| 列 | 型 | 意味 |
|---|---|---|
| `STORAGE` | VARCHAR | 媒体 |
| `SOURCE_NAME` | VARCHAR | 原本名、全体は ALL |
| `TABLE_NAME` | VARCHAR | テーブル名 |
| `OWNER_NAME` | VARCHAR | テーブル所有者 |
| `BACKUP_UUID` | VARCHAR | バックアップ ID |
| `URI` | VARCHAR | 保存先 |
| `STATE` | VARCHAR | 状態 |
| `END_TIME` | DATETIME | 元の終了時刻 |
| `RECLAIMED_BYTES` | LONG | 累積回収量 |
| `LAST_ERROR` | VARCHAR | 直近のエラー |


## V$BACKUP_POLICIES {#policies}

```sql
SELECT POLICY_NAME, STATE, NEXT_RUN, RUN_COUNT, LAST_ERROR
    FROM V$BACKUP_POLICIES;
```

| 列 | 型 | 意味 |
|---|---|---|
| `POLICY_NAME` | VARCHAR | ポリシー名 |
| `POLICY_UUID` | VARCHAR | ポリシー ID |
| `URI` | VARCHAR | 保存先 |
| `FAILURE_COUNT` | LONG | 失敗回数 |
| `STORAGE` | VARCHAR | 媒体 |
| `SOURCE_NAME` | VARCHAR | 原本名、全体は ALL |
| `TABLE_NAME` | VARCHAR | テーブル名 |
| `OWNER_NAME` | VARCHAR | テーブル所有者 |
| `DATABASE_NAME` | VARCHAR | DB 名 |
| `SCOPE_TYPE` | VARCHAR | 対象範囲 |
| `STATE` | VARCHAR | 状態 |
| `RUN_COUNT` | LONG | 成功回数 |
| `LAST_RUN` | DATETIME | 前回実行 |
| `NEXT_RUN` | DATETIME | 次回予定 |
| `INTERVAL_SEC` | LONG | 実行間隔（秒） |
| `DAILY_AT` | VARCHAR | 日次時刻 |
| `CRON_EXPR` | VARCHAR | CRON 式 |
| `UTC_OFFSET` | INTEGER | 作成時の UTC オフセット |
| `FULL_EVERY` | LONG | 完全の周期 |
| `RETAIN_DAYS` | INTEGER | 保持日数 |
| `KEEP_LAST` | LONG | 最低保持件数 |
| `PARALLELISM` | INTEGER | 並列数 |
| `COMPRESSION` | VARCHAR | 圧縮方式 |
| `LAST_ERROR` | VARCHAR | 直近のエラー |
