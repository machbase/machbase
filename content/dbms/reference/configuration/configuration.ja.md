---
type: docs
title: '20.2.1 設定プロパティ辞典'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/configuration/configuration/
---

{{< dbms_since >}}

`$MACHBASE_HOME/conf/machbase.conf`で設定するStandard Editionの主なプロパティの辞典です。
特に記載がない場合はサーバーの再起動が必要です。

## サーバーの基本設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `PORT_NO` | 5656 | 1024~65535 | クライアントのTCP/IP接続ポート |
| `BIND_IP_ADDRESS` | 0.0.0.0 | - | クライアントリスナーのバインドIP。`0.0.0.0`はすべてのインターフェース |
| `GRANT_REMOTE_ACCESS` | 1 | 0~1 | リモート接続の許可。0はローカル接続のみ許可 |
| `MAX_SESSION_COUNT` | 4096 | 64~2^64-1 | 同時セッションの最大数 |
| `MAX_STMT_COUNT_PER_SESSION` | 1024 | 512~2^32-1 | セッション当たりの最大ステートメント数 |
| `SESSION_IDLE_TIMEOUT_SEC` | 0 | 0~2^64-1 | セッションのアイドルタイムアウト（秒）。0は無効 |
| `SESSION_QUERY_TIMEOUT_SEC` | 0 | 0~2^64-1 | クエリ実行タイムアウト（秒）。0は無効 |
| `UNIX_PATH` | machbase-unix | - | Unixドメインソケットのファイル名 |
| `DBS_PATH` | ?/dbs | - | データベースファイルの保存先（`?`は`$MACHBASE_HOME`） |
| `PID_PATH` | ?/conf | - | PIDファイルの保存先 |

## CPU / スレッド設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `CPU_COUNT` | 1 | 0~2^32-1 | 使用するCPU数。0はすべて使用 |
| `CPU_PARALLEL` | 1 | 1~2^32-1 | CPU当たりの並列スレッド数 |
| `CPU_AFFINITY_BEGIN_ID` | 0 | 0~2^32-1 | CPUアフィニティの開始番号 |
| `CPU_AFFINITY_COUNT` | 0 | 0~2^32-1 | CPUアフィニティで使用するCPU数。0はすべて |
| `DISK_IO_THREAD_COUNT` | 3 | 1~2^32-1 | ディスクI/Oスレッド数 |
| `INDEX_BUILD_THREAD_COUNT` | 3 | 0~2^32-1 | インデックス構築スレッド数。0はインデックスを作成しない |
| `INDEX_LEVEL_PARTITION_BUILD_THREAD_COUNT` | 3 | 1~1024 | LSMインデックスのマージスレッド数 |
| `INDEX_LEVEL_PARTITION_AGER_THREAD_COUNT` | 1 | 1~1024 | LSMインデックスの不要ファイル削除スレッド数 |
| `QUERY_PARALLEL_FACTOR` | 0 | 0~100 | 並列クエリ実行スレッド数。Standardのデフォルト値は0、Clusterは4 |

## メモリ設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `PROCESS_MAX_SIZE` | 8GB | 1GB~2^64-1 | サーバープロセスの最大メモリ（バイト）。配布サンプルでは`16GB`の場合がある |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MAX_SIZE` | 8GB | 256MB~2^64-1 | LOGテーブルの入力バッファー上限。総メモリ予算内で調整 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MIN_SIZE` | 100MB | 1MB~2^64-1 | サーバー起動時に事前確保するメモリ |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_EXT_SIZE` | 2MB | 1MB~2^64-1 | 列パーティションのメモリブロックサイズ |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_INT_SIZE` | 2MB | 1MB~2^32-1 | データの整合性/復旧用ダブルライトファイルの初期サイズ |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_EXT_SIZE` | 1MB | 1MB~2^32-1 | ダブルライトファイルの拡張サイズ |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | 2GB | 0~2^64-1 | ページキャッシュの最大サイズ（バイト） |
| `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` | 2GB | 0~2^64-1 | Volatile/Lookupテーブル全体のメモリ上限 |
| `MAX_QPX_MEM` | 1GB | 1MB~2^64-1 | GROUP BY/ORDER BYなどのクエリ処理の最大メモリ |
| `MEMORY_ROW_TEMP_TABLE_PAGESIZE` | 32768 | 8KB~2^32-1 | Volatile/Lookup一時テーブルのページサイズ（バイト） |

## ディスクI/O設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `DISK_BUFFER_COUNT` | 16 | 1~2^32-1 | ディスクI/Oバッファー数 |
| `DISK_TABLESPACE_DIRECT_IO_WRITE` | 1 | 0~1 | 書き込みのDirect I/Oの有効化。ZFSなど非対応のファイルシステムでは0に設定 |
| `DISK_TABLESPACE_DIRECT_IO_READ` | 0 | 0~1 | 読み取りのDirect I/Oの有効化 |
| `DISK_TABLESPACE_DIRECT_IO_FSYNC` | 0 | 0~1 | Direct I/Oでのfsyncの有効化 |
| `DISK_TABLESPACE_SYNCHRONOUS` | 1 | 0~3 | 同期ポリシー。0=OFF, 1=NORMAL, 2=FULL, 3=EXTRA |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_IO_INTERVAL_MIN_SEC` | 3 | 0~2^32-1 | パーティションファイルをディスクへ反映する間隔（秒） |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_FLUSH_MODE` | 0 | 0~1 | 列パーティションが満杯になったときだけフラッシュするかどうか |
| `DISK_COLUMNAR_TABLE_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | テーブルのチェックポイント間隔（秒） |
| `DISK_COLUMNAR_INDEX_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | インデックスのチェックポイント間隔（秒） |
| `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` | 1 | 0~1 | LOGの時刻逆転時、1=直前の時刻+1nsに補正、0=入力を拒否 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_HIGH_LIMIT_PCT` | 80 | 0~100 | メモリ使用量のしきい値（%）。超過時は入力速度を低下 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_MSEC` | 1 | 0~2^32-1 | しきい値超過時のレコード当たりの待機時間（ms） |

LOGの`DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1`は、明示した過去の時刻をそのまま
保存するという意味ではありません。直前の`_ARRIVAL_TIME`より小さい値は補正されます。
同じ時刻はこの逆転条件に該当しないため、すべての行の時刻が一意になるわけでもありません。
移行時には[時間モデル](/dbms/log-table-usage/arrival-time-model/)のソート順と対象の状態も確認してください。

## インデックス設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `DEFAULT_LSM_MAX_LEVEL` | 2 | 0~3 | LSMインデックスのデフォルト最大レベル |
| `INDEX_BUILD_MAX_ROW_COUNT_PER_THREAD` | 100000 | 1~2^32-1 | インデックス構築を開始する未インデックスレコード数 |
| `INDEX_FLUSH_MAX_REQUEST_COUNT_PER_INDEX` | 3 | 1~2^32-1 | インデックス当たりの最大フラッシュ要求数 |
| `INDEX_LEVEL_PARTITION_BUILD_MEMORY_HIGH_LIMIT_PCT` | 70 | 0~100 | LSMインデックス構築時の最大メモリ使用率（%） |
| `DISK_COLUMNAR_INDEX_SHUTDOWN_BUILD_FINISH` | 0 | 0~1 | 終了時にすべてのインデックスをディスクへ反映するかどうか |
| `DISK_COLUMNAR_INDEX_FDCACHE_COUNT` | 0 | 0~2^32-1 | オープンするインデックスパーティションのファイル記述子数 |
| `DISK_COLUMNAR_TABLE_COLUMN_FDCACHE_COUNT` | 0 | 0~2^32-1 | オープンする列のファイル記述子数 |
| `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | 100MB | 0~2^64-1 | `_ARRIVAL_TIME`列のMINMAXキャッシュサイズ（バイト） |

## TAGテーブル設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `TAG_CACHE_ENABLE` | 31 | 0~31 | TAGキャッシュの使用範囲（ビットOR）。0=無効, 1=map, 2=row, 4=data file, 8=varchar file, 16=delete vector |
| `TAG_CACHE_MAX_MEMORY_SIZE` | 512MB | 32KB~2^64-1 | TAGキャッシュプール1つ当たりの最大メモリ（バイト） |
| `TAG_CACHE_POOL_COUNT` | 1 | 1~128 | TAGキャッシュプール数。総上限 = `TAG_CACHE_MAX_MEMORY_SIZE × TAG_CACHE_POOL_COUNT` |
| `TAG_MEMORY_INDEX_TYPE` | 1 | 0~1 | メモリインデックスの種類。0=RBTree, 1=BTree |
| `TAG_MEMORY_INDEX_PANOUT` | 255 | 127~65536 | B-Treeインデックスの次数。`TAG_MEMORY_INDEX_TYPE=1`で適用 |
| `TAGDATA_AUTO_META_INSERT` | 2 | 0~2 | TAG_NAMEが存在しない場合の処理。0=失敗、1=名前のみ挿入、2=メタデータを含めて挿入 |
| `TAG_TABLE_META_MAX_SIZE` | 524288000 | 1MB~2^32-1 | TAGDATAテーブルのメタデータの最大メモリ（バイト） |
| `TAG_PARTITION_COUNT` | 4 | 1~1024 | TagテーブルのKey Valueパーティション数 |
| `TAG_DATA_PART_SIZE` | 16MB | 1MB~1GB | Tagデータパーティションサイズ（バイト） |
| `ROLLUP_FETCH_COUNT_LIMIT` | 3000000 | 0~2^32-1 | ロールアップスレッドが1回にフェッチするデータ数。0は無制限 |

## セキュリティ設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `ENABLE_CASE_SENSITIVE_PASSWORD` | 0 | 0~1 | パスワードの大文字小文字の区別。0は大文字に変換 |

## セッション / クエリ設定

`TABLE_SCAN_DIRECTION`はTAG専用の設定ではありません。LOGなど、スキャン方向を使用する
クエリにも影響する場合があります。最終出力のソート順も保証しません。
出力順序はORDER BYで指定し、実際のアクセスパスはEXPLAINで確認してください。

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| `TABLE_SCAN_DIRECTION` | 0 | -1~1 | -1=逆方向、0=テーブルタイプのデフォルト値、1=順方向 |
| `DDL_LOCK_TIMEOUT` | 0 | 0~1000000 | Standard EditionのDDLロック待機時間（秒）。0は即座にエラーを返す |
| `SHOW_HIDDEN_COLS` | 0 | 0~1 | `SELECT *`で`_ARRIVAL_TIME`列を表示するかどうか |
| `DURATION_BEGIN` | 0 | 0~2^32-1 | `DURATION`を指定しないSELECTのデフォルト開始オフセット（秒） |
| `DURATION_GAP` | 0 | 0~2^31-1 | `DURATION`を指定しないSELECTのデフォルト期間（秒） |
| `LOOKUP_APPEND_UPDATE_ON_DUPKEY` | 0 | 0~1 | LookupテーブルへのAppend時の重複キー処理。0=失敗、1=UPDATE |
| `LIN_HASH_BIT_SIZE` | 7 | 1~31 | 内部リニアハッシュの初期バケットビット数 |

`machbase.conf`の`DDL_LOCK_TIMEOUT`は、サーバー再起動後に新規セッションへコピーされます。
現在のセッションの値は`ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds`で変更し、`V$SESSION`で確認します。
Cluster Editionではこのプロパティを提供しません。

## TRANSACTION設定

{{< dbms_since "v9.0.0" >}}

[9.0.0以降でサポートされないプロパティ](#removed-properties-900)

同じ行や一意キーへの書き込みでは、相手のトランザクションが終了するまで待機する場合があります。行もキーも重ならない書き込みは並行できます。ロック待機中のDMLにも `QUERY_TIMEOUT`（秒）とキャンセルが適用されます。オブジェクトのDDLロックには別の `DDL_LOCK_TIMEOUT`（秒）を使います。

[2接続での実習](/dbms/rdb-table-usage/locking-conflict-timeout/)

## ログ / 診断設定

| プロパティ | デフォルト値 | 範囲 | 説明 |
|----------|--------|------|------|
| [`SQL_LOGGING`](#sql_logging) | 11 | 0~15 | SQLトレースログのサーバー既定ビットマスクです。新規セッションはこの値を継承します。 |
| `TRACE_LOG_LEVEL` | 277 | 0~2^32-1 | サーバー内部モジュールの診断ログを選択するビットマスク |
| `TRACE_LOGFILE_PATH` | ?/trc | - | トレースログファイルの保存先 |
| `TRACE_LOGFILE_SIZE` | 10MB | 1MB~2^32-1 | トレースログファイルの最大サイズ（バイト） |
| `TRACE_LOGFILE_COUNT` | 1000 | 1~2^32-1 | トレースログファイルの最大数 |
| `DUMP_TRACE_INFO` | 300 | 0~2^32-1 | DBMSの状態をtrcに記録する間隔（秒）。0は無効 |
| `DUMP_APPEND_ERROR` | 0 | 0~1 | Append APIのエラーをtrcに記録するかどうか。テスト目的のみの使用を推奨 |
| `FEEDBACK_APPEND_ERROR` | 1 | 0~1 | Appendのエラーデータをクライアントに送信するかどうか |
| `GEN_CORE_FILE` | 1 | 0~1 | 異常終了時のcoreファイル生成の有効化 |
| `GEN_CALLSTACK_FOR_ABORT_ERROR` | 0 | 0~1 | 異常終了時のコールスタック記録の有効化 |

### SQL_LOGGING {#sql_logging}

{{< dbms_since "v8.5.0" >}}

`machbase.conf`で`SQL_LOGGING`を設定し、サーバーを再起動すると新しい既定値が適用されます。
新規セッションはサーバーの値を継承します。このプロパティには再起動が必要なため、
`ALTER SYSTEM SET SQL_LOGGING`は`ERR-02290`を返します。現在のセッションでの変更方法と
ビットの定義は[SET SQL_LOGGING](../../sql/syntax/system-session-alter-syntax/#set-sql_logging)を参照してください。

```ini
SQL_LOGGING = 11
```

SQLログは`TRACE_LOGFILE_PATH`配下の共通の`machbase.trc`に記録されます。
`TRACE_LOG_LEVEL`はサーバー内部モジュールの診断ログを制御します。この値が`0`の場合も、
`SQL_LOGGING`で有効にしたSQLログは記録されることがあります。

## 8.7.0 以降で非対応のプロパティ {#removed-properties-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

以下のプロパティは 8.5 系で使用します。以降のバージョンのサーバーを起動する前に
`machbase.conf` から削除してください。移行先は[8.7.0 で削除された機能](../../support-scope-constraints/compatibility-version/#removed-features-870)を参照してください。

以下は8.5サーバーの組み込み既定値です。配布設定ファイルでは異なる場合があります。Cluster管理用の`HTTP_ADMIN_PORT`などは残してください。

| プロパティ | 旧既定値 | 従来の用途 | サポート状況 |
| --- | --- | --- | --- |
| `HTTP_AUTH` | 0 | DB HTTP認証 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_ENABLE` | 1 | DB HTTPサービスの有効化 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_MAX_MEM` | 512 MiB | HTTPのメモリ上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_PORT_NO` | 5657 | DB HTTP待受ポート | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_APPROXIMATE_RESULT_ENABLE` | 0 | 近似結果のキャッシュ利用 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_ENABLE` | 1 | 結果キャッシュの有効化 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_PER_QUERY` | 16 MiB | クエリ別キャッシュメモリ上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_SIZE` | 512 MiB | キャッシュ全体のメモリ上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_RECORD_PER_QUERY` | 10,000 | クエリ別の行数上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_TIME_BOUND_MSEC` | 1,000 ms | キャッシュ対象の実行時間しきい値 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_THREAD_COUNT` | 4 | STREAMワーカースレッド数 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_WAIT_MS` | 10 ms | STREAM待機間隔 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

## 9.0.0以降でサポートされないプロパティ {#removed-properties-900}

9.0の起動前に`machbase.conf`から次の7つのキーを取り除きます。旧サーバー用の設定ファイルは別に保管します。

| プロパティ | 旧既定値 | 従来の用途 | サポート状況 |
| --- | --- | --- | --- |
| `TRANSACTION_BUSY_TIMEOUT_MS` | 30,000 → 0 ms | 8.7で再試行できる書き込み競合の待機時間です。-1は解除またはキャンセルまで待ち、0は即時に返します。 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_SYNCHRONOUS` | 2 | 8.7のTRANSACTION耐久性。1 = NORMAL、2 = FULL。 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_JOURNAL_MODE` | 4 | 8.7のTRANSACTIONジャーナルモード（0〜4）。0 = DELETE、4 = WAL。 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_SYNCHRONOUS` | Standard 2 / Cluster 1 | メタデータの同期レベル（0〜3） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_JOURNAL_MODE` | Standard 0 / Cluster 4 | メタデータのジャーナルモード（0〜5） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_TRACE_FAILURE` | 1 | SQLite失敗時のトレース設定（0または1） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_LONG_TERM_INTERVAL` | 1,000,000 | SQLite長時間処理の基準間隔 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

`TRANSACTION_BUSY_TIMEOUT_MS`の既定値は8.7.0〜8.7.2では30,000ミリ秒、8.7.3以降の8.7系では0ミリ秒です。

9.0の`QUERY_TIMEOUT`はDMLのロック待ちを含むクエリ実行時間を制限します。Standard EditionのDDL待機には`DDL_LOCK_TIMEOUT`を使います。どちらも秒単位なので、旧設定のミリ秒値をそのまま転記しないでください。

### COLLECTOR_TIMEOUT_SEC

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5と8.7の`COLLECTOR_TIMEOUT_SEC`はCollectorのタイムアウト（既定30秒）を設定しました。9.0でも設定ファイルの互換性のためキーを受け付け、`V$PROPERTY`に表示しますが、値は使用しません。

[9.0.0以降でサポートされない機能](../../support-scope-constraints/compatibility-version/#removed-features-900)

## プロパティの参照例

```sql
-- 現在適用されているすべてのプロパティ値を参照
SELECT name, value, type FROM v$property ORDER BY name;

-- 特定のプロパティの詳細を参照
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'MAX_SESSION_COUNT';
```

動的に変更できるプロパティは、サーバーを再起動せずに`ALTER SYSTEM SET`で変更できます。

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
ALTER SYSTEM SET SESSION_QUERY_TIMEOUT_SEC = 30;
```

## VECTOR_IVF_MEMORY_LIMIT

{{< dbms_since "v9.0.0" >}}

| 項目 | 値 |
|---|---|
| 対象 | Standard EditionのIVF |
| 単位 | バイト |
| 既定 | 1073741824（1 GiB） |
| 最小 | 1048576（1 MiB） |
| 最大 | 9223372036854775807 |
| 動的変更 | 不可。設定変更後に再起動 |

```ini
VECTOR_IVF_MEMORY_LIMIT=1073741824
```

IVFの構築、キャッシュ、検索に使うサーバー全体の予算です。
既定1 GiBではBUILDが512 MiB、CACHEとSEARCHが各256 MiBです。
HNSW、一般SQL、DBバッファー、OSファイルキャッシュ、プロセスRSS全体の上限ではありません。
SEARCHは1作業に予算の1/8を予約し、最大8作業を受け付けます。
終了後の残存メモリで次の予約余地が減る場合があり、待機時はカーソルとトランザクションの存続期間も確認します。
増量前にOSと他のサーバーメモリも調べてください。
[V$VECTOR_IVF_MEMORY](../../system-catalog/search-indexes/#ivf-memory)で予約、実使用、残存を確認できます。

## リモートREAD設定 {#read-remote-properties}

{{< dbms_since "v9.0.0" >}}

Standard Editionのサーバーmachbase.confに指定します。

| プロパティ | 既定 | 意味 |
|---|---|---|
| READ_REMOTE_CA_FILE | プラットフォームの既定CA | READとCOPYのTLS検証用サーバーPEM。WindowsはMACHBASE_HOME/conf/read-remote-ca.pem |
| READ_REMOTE_NETRC_FILE | 未指定 | FTP/FTPS用のサーバー.netrc |
| READ_REMOTE_MAX_SPOOL_BYTES | 1000000000000 | 1文で同時に使うリモートREAD入力、配列変換、HTTPS PUTの一時領域の合計上限。1〜9,223,372,036,854,775,807バイト |

リモートファイル、入れ子SQL入力、同じ文の他のREAD一時保存も含みます。
[認証ファイルと一時領域](../../../dfq/operations/#remote-read-spool)を参照してください。
