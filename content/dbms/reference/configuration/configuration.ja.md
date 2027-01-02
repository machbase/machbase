---
type: dbms
title: "Standard の設定項目と既定値"
weight: 10
toc: true
description: "現在の値、メモリや接続数の上限、稼働中に変更できる範囲、8.5・8.7 から 9.0 へ移行する際の変更点を確認します。"
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/configuration/configuration/
---

{{< dbms-lookup "設定キーを探す" "例）PORT_NO、メモリ、CACHE" >}}

接続数が足りない場合、1 つのクエリが大量のメモリを消費する場合、ディスクへの書き込みが止まった場合で、確認する設定は異なります。上の検索欄に `MAX_SESSION_COUNT` などのキーを入力するか、以下から症状に合う表を探してください。

{{< dbms_since >}}

| 現象 | 比較する設定 |
|---|---|
| アイドル状態で接続が切れる | [セッションごとのタイムアウト](#timeout-scope)と `SESSION_IDLE_TIMEOUT_SEC` |
| 切断時に最後の応答が届かない | [TCP 接続を閉じる際の送信待ち時間](#tcp-linger-timeout) |
| メモリ設定値が OS の使用量と異なる | [プロセス、バッファー、クエリ別の上限](#memory-budget)と[現在の使用量](/ja/dbms/reference/system-catalog/virtual/#vsysmem) |
| タグの入力や過去の行の処理が想定と異なる | [TAG 入力](#tag-table-settings)と [LOG 到着時刻の逆転](/ja/dbms/tables/log/arrival-time-model/) |
| 設定を変えても SQL 履歴が記録されない | [SQL_LOGGING](#sql_logging) と[接続ごとの値](/ja/dbms/reference/system-catalog/virtual/#vsession) |
| 以前のサーバーの設定では起動できない | [8.7 で廃止されたキー](#removed-properties-870)、[9.0 で廃止されたキー](#removed-properties-900) |

表の **既定値は 9.0 Standard のサーバー組み込み値** です。`machbase.conf`、ライセンスのポリシー、稼働中の変更によって実際の値は変わります。[照会例](#property-query-examples)で `V$PROPERTY.VALUE` と `DEFLT` を比較してください。別の指定がない限り、サイズはバイト単位で入力します。1 MiB は 1,048,576 バイトです。ここで動的変更の説明がない項目は、適用前に[変更方法](#dynamic-keys)を確認してください。

## サーバーの基本設定 {#basic-server-settings}

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `PORT_NO` | 5656 | 1024~65535 | クライアントの TCP/IP 接続ポート |
| `BIND_IP_ADDRESS` | 0.0.0.0 | - | クライアントリスナーのバインド IP。`0.0.0.0` はすべてのインターフェース |
| `GRANT_REMOTE_ACCESS` | 1 | 0~1 | リモート接続の許可。0 はローカル接続のみ許可 |
| `MAX_SESSION_COUNT` | 1024 | 64~2^64-1 | 同時セッション数の上限。[9.0 の変更点](#resource-default-history)と[起動時に確保する容量](#dynamic-keys)を確認 |
| `MAX_STMT_COUNT_PER_SESSION` | 1024 | 512~2^32-1 | セッション当たりの最大ステートメント数 |
| `SESSION_IDLE_TIMEOUT_SEC` | 0 | 0~2^64-1 | セッションのアイドルタイムアウト（秒）。0 は無効 |
| `SESSION_QUERY_TIMEOUT_SEC` | 0 | 0~2^64-1 | クエリ実行タイムアウト（秒）。0 は無効 |
| `TCP_LINGER_TIMEOUT` | 0 | -1～60 | TCP 接続を閉じる際の[送信待ちデータの扱い](#tcp-linger-timeout)。秒単位、再起動が必要 |
| `UNIX_PATH` | machbase-unix | - | Unix ドメインソケットのファイル名 |
| `DBS_PATH` | ?/dbs | - | データベースファイルの保存先（`?` は `$MACHBASE_HOME`） |
| `PID_PATH` | ?/conf | - | PID ファイルの保存先 |

### TCP 接続を閉じる際の送信待ち時間 {#tcp-linger-timeout}

{{< dbms_since "v9.0.0" >}}

サーバーが TCP 接続を閉じるときに、送信バッファに残っているデータの扱いを指定します。
たとえば、クライアントが最後の検索結果を読み取る前にサーバーが接続を閉じる場合があります。
従来どおり直ちに閉じる場合は、設定を省略するか `0` を指定します。

{{< dbms-figure "tcp-linger" >}}

| 設定値（秒） | サーバーの動作 | 注意点 |
|---|---|---|
| `-1` | `SO_LINGER` を無効にします。 | OS がバックグラウンドで残りのデータを送信できるようになります。 |
| `0`（既定値） | 接続を直ちに閉じます。 | 未送信データが失われたり、クライアントで接続リセットエラーが発生したりする場合があります。 |
| `1`～`60` | 残りのデータを送信するために指定した秒数まで待つことがあります。 | 応答を読み取らないクライアントがあるとセッションの解放が遅れる場合があります。 |

**最大 2 秒待つ場合**は、`$MACHBASE_HOME/conf/machbase.conf` に次の値を設定し、サーバーを再起動します。
実行中に `ALTER SYSTEM SET` で変更することはできません。

```ini
TCP_LINGER_TIMEOUT = 2
```

再起動後に次の SQL で適用値を確認します。8.5・8.7 では設定を追加する前に実行してください。
結果が 0 行の場合、その環境にはこの設定を追加しないでください。

```sql
SELECT NAME, VALUE, TYPE, DEFLT, MIN, MAX
FROM V$PROPERTY
WHERE NAME = 'TCP_LINGER_TIMEOUT';
```

上の例では次の行が返ります。設定行を削除して再起動すると既定値に戻ります。

| NAME | VALUE | TYPE | DEFLT | MIN | MAX |
|---|---:|---|---:|---:|---:|
| TCP_LINGER_TIMEOUT | 2 | SINT32 | 0 | -1 | 60 |

対象は Machbase のクライアント通信（CMI）で使用する TCP 接続です。Unix ドメインソケットには適用されません。
ログイン拒否や単発のキャンセル要求への応答が失われるのを防ぐため、サーバーはこれらの応答を送った接続を閉じる直前に
`SO_LINGER` を無効にします。

クエリ中の遅延は [TCP データ転送](/ja/dbms/connect/concepts-common/#tcp-transfer)、最後の応答の欠落や接続リセットは
[接続終了時のトラブルシューティング](/ja/dbms/troubleshooting/server-connection/#tcp-close)を参照してください。

### DBS_PATH のディレクトリリンク {#db-path-links}

`DBS_PATH` とその親ディレクトリにはディレクトリのシンボリックリンクを使えます。Windows ではジャンクションも利用できます。
サーバーの実行アカウントで実体パスとマウントを確認します。内部ディレクトリやバージョンファイルをリンクに置き換えると起動や削除が拒否される場合があります。STAGE と READ のアクセス規則は別です。

## CPU / スレッド設定 {#cpu-and-thread-settings}

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `CPU_COUNT` | 1 | 0~2^32-1 | 使用する CPU 数。0 はすべて使用 |
| `CPU_PARALLEL` | 1 | 1~2^32-1 | CPU 当たりの並列スレッド数 |
| `CPU_AFFINITY_BEGIN_ID` | 0 | 0~2^32-1 | CPU アフィニティの開始番号 |
| `CPU_AFFINITY_COUNT` | 0 | 0~2^32-1 | CPU アフィニティで使用する CPU 数。0 はすべて |
| `DISK_IO_THREAD_COUNT` | 3 | 1~2^32-1 | ディスク I/O スレッド数 |
| `INDEX_BUILD_THREAD_COUNT` | 3 | 0~2^32-1 | インデックス構築スレッド数。0 はインデックスを作成しない |
| `INDEX_LEVEL_PARTITION_BUILD_THREAD_COUNT` | 3 | 1~1024 | LSM インデックスのマージスレッド数 |
| `INDEX_LEVEL_PARTITION_AGER_THREAD_COUNT` | 1 | 1~1024 | LSM インデックスの不要ファイル削除スレッド数 |
| `QUERY_PARALLEL_FACTOR` | 0 | 0~100 | 並列クエリの実行スレッド数。既定は Standard で 0、Cluster で 4 |

<a id="memory-budget"></a>

## メモリ設定 {#memory-configuration}

`PROCESS_MAX_SIZE` が 17,592,186,044,416 バイト（16 TiB）と表示されても、実際に 16 TiB を割り当てたわけではありません。物理メモリや OS、コンテナの上限が先に適用されることがあります。キャッシュ、クエリ、参照テーブルの上限を合計しても現在の使用量にはなりません。

```sql
SELECT name, value, deflt, min, max
FROM v$property
WHERE name IN ('MAX_SESSION_COUNT', 'PROCESS_MAX_SIZE', 'TAG_TABLE_META_MAX_SIZE',
               'DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE', 'TX_TABLE_BUFFER_SIZE',
               'TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE',
               'DISK_USED_RATIO_CAP', 'TAG_APPEND_BATCH_ROWS')
ORDER BY name;
```

たとえば `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` は次のように表示される場合があります。

| 比較する値 | バイト | 意味 |
|---|---:|---|
| `DEFLT` | 33,554,432 | 個別指定がない場合の 32 MiB |
| `VALUE` | 2,147,483,648 | この例で適用した 2 GiB の上限。Standard の配布サンプルと同じ値 |
| 既定の Express 適用時 | 134,217,728 | 既定の Express で定められた 128 MiB の上限 |

実際の使用量は[システムメモリ](/ja/dbms/reference/system-catalog/virtual/#vsysmem)、[ページキャッシュ](/ja/dbms/reference/system-catalog/virtual-table-full/#vstorage_dc_pagecache)、[LOOKUP・VOLATILE の共有領域](/ja/dbms/reference/system-catalog/virtual-table-full/#vstorage_dc_volatile_table)で確認してください。ライセンスによって固定される値は [Express](/ja/dbms/operations/license/) で確認します。

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `PROCESS_MAX_SIZE` | 16 TiB | 32 MiB~2^64-1 | サーバーが管理するプロセスメモリの上限。起動時にこの量を確保するわけではない |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MAX_SIZE` | 8GB | 256MB~2^64-1 | LOG テーブルの入力バッファー上限。総メモリ予算内で調整 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_MIN_SIZE` | 100MB | 1MB~2^64-1 | サーバー起動時に事前確保するメモリ |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_EXT_SIZE` | 2MB | 1MB~2^64-1 | 列パーティションのメモリブロックサイズ |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_INT_SIZE` | 2MB | 1MB~2^32-1 | データの整合性/復旧用ダブルライトファイルの初期サイズ |
| `DISK_COLUMNAR_TABLESPACE_DWFILE_EXT_SIZE` | 1MB | 1MB~2^32-1 | ダブルライトファイルの拡張サイズ |
| `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE` | 32 MiB | 0~2^64-1 | ディスクページキャッシュの上限。Standard の設定例は 2 GiB |
| `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` | 2GB | 0~2^64-1 | Volatile/Lookup テーブル全体のメモリ上限 |
| `MAX_QPX_MEM` | 1GB | 1MB~2^64-1 | GROUP BY/ORDER BY などのクエリ処理の最大メモリ |
| `MEMORY_ROW_TEMP_TABLE_PAGESIZE` | 32768 | 8KB~2^32-1 | Volatile/Lookup 一時テーブルのページサイズ（バイト） |

### 9.0 で変更された組み込み既定値 {#resource-default-history}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 設定名 | 8.5・8.7 の組み込み既定値 | 9.0 の組み込み既定値 | 移行時の確認 |
|---|---:|---:|---|
| `MAX_SESSION_COUNT` | 4,096 | 1,024 | 複数の接続を同時に維持する収集プログラムやダッシュボードの接続数の合計 |
| `PROCESS_MAX_SIZE` | 8 GiB | 16 TiB | 以前の Standard サンプルは 16 GiB を個別指定。新旧とも最小値は 32 MiB |
| `TAG_TABLE_META_MAX_SIZE` | 500 MiB | 16 TiB | 最小値は引き続き 1 MiB。許容上限は 2^32−1 バイトから 2^64−1 バイトに拡大 |

この表は既定値の比較です。アップグレード時は既存の設定ファイルで指定した値と[ライセンス別の上限](/ja/dbms/operations/license/)を先に確認してください。8.5、8.7 でもページキャッシュの組み込み既定値は 32 MiB、配布サンプルは 2 GiB でした。

## ディスク I/O 設定 {#disk-i-o-settings}

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `DISK_USED_RATIO_CAP` | 0 | 0~99 | ストレージ使用率の基準（%）。0 は無効。[ディスク使用率](/ja/dbms/reference/system-catalog/virtual/#vstorage_usage)で確認 |
| `DISK_BUFFER_COUNT` | 16 | 1~2^32-1 | ディスク I/O バッファー数 |
| `DISK_TABLESPACE_DIRECT_IO_WRITE` | 1 | 0~1 | 書き込みの Direct I/O の有効化。ZFS など非対応のファイルシステムでは 0 に設定 |
| `DISK_TABLESPACE_DIRECT_IO_READ` | 0 | 0~1 | 読み取りの Direct I/O の有効化 |
| `DISK_TABLESPACE_DIRECT_IO_FSYNC` | 0 | 0~1 | Direct I/O での fsync の有効化 |
| `DISK_TABLESPACE_SYNCHRONOUS` | 1 | 0~3 | 同期ポリシー。0=OFF, 1=NORMAL, 2=FULL, 3=EXTRA |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_IO_INTERVAL_MIN_SEC` | 3 | 0~2^32-1 | パーティションファイルをディスクへ反映する間隔（秒） |
| `DISK_COLUMNAR_TABLE_COLUMN_PART_FLUSH_MODE` | 0 | 0~1 | 列パーティションが満杯になったときだけフラッシュするかどうか |
| `DISK_COLUMNAR_TABLE_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | テーブルのチェックポイント間隔（秒） |
| `DISK_COLUMNAR_INDEX_CHECKPOINT_INTERVAL_SEC` | 120 | 1~2^32-1 | インデックスのチェックポイント間隔（秒） |
| `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE` | 1 | 0~1 | LOG 到着時刻の逆転。1（`TRUE`）は直前の時刻に 1 ns を加えて補正、0（`FALSE`）は入力を拒否 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_HIGH_LIMIT_PCT` | 80 | 0~100 | メモリ使用量のしきい値（%）。超過時は入力速度を低下 |
| `DISK_COLUMNAR_TABLESPACE_MEMORY_SLOWDOWN_MSEC` | 1 | 0~2^32-1 | しきい値超過時のレコード当たりの待機時間（ms） |

LOG の `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1` は、明示した過去の時刻をそのまま保存するという意味ではありません。直前の `_ARRIVAL_TIME` より小さい値は補正されます。同じ時刻はこの逆転条件に該当しないため、すべての行の時刻が一意になるわけでもありません。移行時には[時間モデル](/ja/dbms/tables/log/arrival-time-model/)のソート順と対象の状態も確認してください。

## インデックス設定 {#index-settings}

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `DEFAULT_LSM_MAX_LEVEL` | 2 | 0~3 | LSM インデックスのデフォルト最大レベル |
| `INDEX_BUILD_MAX_ROW_COUNT_PER_THREAD` | 100000 | 1~2^32-1 | インデックス構築を開始する未インデックスレコード数 |
| `INDEX_FLUSH_MAX_REQUEST_COUNT_PER_INDEX` | 3 | 1~2^32-1 | インデックス当たりの最大フラッシュ要求数 |
| `INDEX_LEVEL_PARTITION_BUILD_MEMORY_HIGH_LIMIT_PCT` | 70 | 0~100 | LSM インデックス構築時の最大メモリ使用率（%） |
| `DISK_COLUMNAR_INDEX_SHUTDOWN_BUILD_FINISH` | 0 | 0~1 | 終了時にすべてのインデックスをディスクへ反映するかどうか |
| `DISK_COLUMNAR_INDEX_FDCACHE_COUNT` | 0 | 0~2^32-1 | オープンするインデックスパーティションのファイル記述子数 |
| `DISK_COLUMNAR_TABLE_COLUMN_FDCACHE_COUNT` | 0 | 0~2^32-1 | オープンする列のファイル記述子数 |
| `DISK_COLUMNAR_TABLE_COLUMN_MINMAX_CACHE_SIZE` | 100MB | 0~2^64-1 | `_ARRIVAL_TIME` 列の MINMAX キャッシュサイズ（バイト） |

## TAG テーブル設定 {#tag-table-settings}

`TAG_CACHE_MAX_MEMORY_SIZE` は **プール 1 つのサイズ** です。プールを 2 つ、1 プール当たり 512 MiB にすると、合計の上限は 1 GiB です。`TAG_TABLE_META_MAX_SIZE` はメタデータの上限なので個別に確認します。既定の Express は TAG メタデータの上限をプロセスの上限に合わせます。TAG キャッシュのプールごとのサイズはライセンスとは別に調整できます。

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `TAG_CACHE_ENABLE` | 31 | 0~31 | TAG キャッシュの使用範囲（ビット OR）。0=無効, 1=map, 2=row, 4=data file, 8=varchar file, 16=delete vector |
| `TAG_CACHE_MAX_MEMORY_SIZE` | 512MB | 32KB~2^64-1 | TAG キャッシュの 1 プール当たりの最大メモリ（バイト） |
| `TAG_CACHE_POOL_COUNT` | 1 | 1~128 | TAG キャッシュプール数。総上限 = `TAG_CACHE_MAX_MEMORY_SIZE × TAG_CACHE_POOL_COUNT` |
| `TAG_MEMORY_INDEX_TYPE` | 1 | 0~1 | メモリインデックスの種類。0=RBTree, 1=BTree |
| `TAG_MEMORY_INDEX_PANOUT` | 255 | 127~65536 | B-Tree インデックスの次数。`TAG_MEMORY_INDEX_TYPE=1` で適用 |
| `TAGDATA_AUTO_META_INSERT` | 2 | 0~2 | TAG_NAME が存在しない場合の処理。0=失敗、1=名前のみ挿入、2=メタデータを含めて挿入 |
| `TAG_TABLE_META_MAX_SIZE` | 16 TiB | 1 MiB~2^64-1 | TAG メタデータのメモリ上限。プロセス上限と併せて適用 |
| `TAG_PARTITION_COUNT` | 4 | 1~1024 | Tag テーブルの Key Value パーティション数 |
| `TAG_DATA_PART_SIZE` | 16MB | 1MB~1GB | Tag データパーティションサイズ（バイト） |
| `ROLLUP_FETCH_COUNT_LIMIT` | 3000000 | 0~2^32-1 | ROLLUP スレッドが 1 回に取得するデータ件数。0 は無制限 |

### TAG Append のまとめ書き行数 {#tag-append-batch}

{{< dbms_since "v8.5.14" >}} {{< dbms_since "v8.7.4" >}}

`TAG_APPEND_BATCH_ROWS` は 8.5 系では 8.5.14、8.7 系では 8.7.4 から使用できます。Standard で 1 つの Append パケット内の行を同一 TAG パーティションごとにまとめる際に適用します。

| プロパティ | 既定値 | 範囲 | 意味 |
|---|---:|---|---|
| `TAG_APPEND_BATCH_ROWS` | 64 | 1~128 | 1 パーティションにまとめて書き込む最大行数。1 の場合は 1 行ずつ処理 |

最後のまとまりが上限に満たなくても次のパケットを待ちません。収集プログラムの送信バッチサイズや成功件数とは区別してください。通常の `INSERT`、ほかのテーブル、`SQLAppendOpenColumns` で一部の列だけを入力する方式には適用されません。Cluster はこのキーの設定と変更を受け付けますが、入力時にまとめる行数は変えません。[Append 入力とエラー確認](/ja/dbms/ingestion/append/)を参照してください。

## セキュリティ設定 {#security-settings}

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `ENABLE_CASE_SENSITIVE_PASSWORD` | 0 | 0~1 | パスワードの大文字小文字の区別。0 は大文字に変換 |

## セッション / クエリ設定 {#session-and-query-settings}

`TABLE_SCAN_DIRECTION` は TAG 専用の設定ではありません。LOG など、スキャン方向を使用するクエリにも影響する場合があります。最終出力のソート順も保証しません。出力順序は ORDER BY で指定し、実際のアクセスパスは EXPLAIN で確認してください。

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| `TABLE_SCAN_DIRECTION` | 0 | -1~1 | -1=逆方向、0=テーブルタイプの既定値、1=順方向 |
| `DDL_LOCK_TIMEOUT` | 0 | 0~1000000 | {{< dbms_since "v8.7.0" >}} Standard の DDL ロック待ち時間（秒）。0 は即座にエラーを返す |
| `SHOW_HIDDEN_COLS` | 0 | 0~1 | `SELECT *` で `_ARRIVAL_TIME` 列を表示するかどうか |
| `DURATION_BEGIN` | 0 | 0~2^32-1 | `DURATION` を指定しない SELECT のデフォルト開始オフセット（秒） |
| `DURATION_GAP` | 0 | 0~2^31-1 | `DURATION` を指定しない SELECT のデフォルト期間（秒） |
| `LOOKUP_APPEND_UPDATE_ON_DUPKEY` | 0 | 0~1 | Lookup テーブルへの Append 時の重複キー処理。0=失敗、1=UPDATE |
| `LIN_HASH_BIT_SIZE` | 7 | 1~31 | 内部リニアハッシュの初期バケットビット数 |

`machbase.conf` の `DDL_LOCK_TIMEOUT` は、サーバーの再起動後に新しいセッションにコピーされます。現在のセッションの値は `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds` で変更し、`V$SESSION` で確認します。Cluster Edition ではこのプロパティを提供していません。

### 3 種類のタイムアウトを区別する {#timeout-scope}

| 切断や待ちが発生する場面 | 起動時の設定 | 現在の接続での変更 | `V$SESSION` の確認列 |
|---|---|---|---|
| 次の要求を待つアイドル接続 | `SESSION_IDLE_TIMEOUT_SEC` | [SESSION_IDLE_TIMEOUT_SEC](/ja/dbms/sql/syntax/system-session-alter-syntax/#set-session_idle_timeout_sec) | `IDLE_TIMEOUT` |
| 実行中のクエリ、DML ロック待ち | `SESSION_QUERY_TIMEOUT_SEC` | [QUERY_TIMEOUT](/ja/dbms/sql/syntax/system-session-alter-syntax/#set-query_timeout) | `QUERY_TIMEOUT` |
| DDL と競合するロック待ち | `DDL_LOCK_TIMEOUT` | [DDL_LOCK_TIMEOUT](/ja/dbms/sql/syntax/system-session-alter-syntax/#set-ddl_lock_timeout) | `DDL_LOCK_TIMEOUT` |

3 つとも秒単位です。0 はアイドル接続やクエリでは制限時間の解除を表しますが、DDL ロック待ちでは待機せず即座にエラーを返すことを表します。[サーバーと接続別の値の照合](/ja/dbms/reference/system-catalog/virtual/#vsession)で確認してください。

### 接続数と独立読み取りカーソルの上限 {#read-cursors}

上限に達すると新しい読み取りで `ERR-02031: Resource busy (TRANSACTION read sessions)` が発生することがあります。

Standard では 1 接続で複数の独立した読み取りカーソルを使用できます。接続 A に 3 個、B に 2 個あれば、接続は 2 本でもカーソルは 5 個です。

起動時の `MAX_SESSION_COUNT` を N とすると、全接続で共有する独立読み取りカーソルの上限は `N + floor(N / 4)` です。

| MAX_SESSION_COUNT | 独立読み取りカーソル上限 |
|---:|---:|
| 65 | 81 |
| 1,024 | 1,280 |
| 4,096 | 5,120 |

新規読み取りが拒否されたら不要な ResultSet とカーソルを閉じます。実行中に接続上限を変更してもカーソル上限は変わりません。増やす場合は `machbase.conf` を変更し、再起動後に[起動時メモリ](/ja/dbms/operations/admin/diagnosis-observability/#store-memory)を確認します。

## TRANSACTION 設定 {#transaction-settings}

{{< dbms_since "v9.0.0" >}}

[9.0.0 以降でサポートされないプロパティ](#removed-properties-900)

同じ行や一意キーへの書き込みでは、相手のトランザクションが終了するまで待機する場合があります。行もキーも重ならない書き込みは並行できます。ロック待機中の DML にも `QUERY_TIMEOUT`（秒）とキャンセルが適用されます。オブジェクトの DDL ロックには別の `DDL_LOCK_TIMEOUT`（秒）を使います。

[2 接続での実習](/ja/dbms/tables/transaction/locking-conflict-timeout/)

### TRANSACTION 共有バッファのサイズ {#tx-table-buffer-size}

TRANSACTION テーブルの読み書きには、すべての接続が同じバッファを使います。
Standard と Express では、起動時に確保するサイズを `TX_TABLE_BUFFER_SIZE` で指定します。

| プロパティ | 既定値 | 最小値 | 適用時点 |
|---|---|---|---|
| `TX_TABLE_BUFFER_SIZE` | 134217728 バイト（128 MiB） | 1048576 バイト（1 MiB） | DB 作成時またはサーバー起動時 |

{{< dbms-figure "tx-buffer" >}}

#### 32 MiB に設定する

メモリに制約のあるエッジサーバーで共有バッファを小さくする例です。ディスクの読み書きが増える場合があります。
変更前後の[メモリ使用量とディスク I/O](/ja/dbms/operations/tuning/cache-tuning-memory/)を比較してください。

`$MACHBASE_HOME/conf/machbase.conf` に次の値を設定し、サーバーを再起動します。
既存の DB をそのまま使えます。実行中に `ALTER SYSTEM SET` で変更することはできません。

```ini
TX_TABLE_BUFFER_SIZE = 32M
```

バイト数を整数で指定するか、末尾に `K`、`M`、`G` のいずれか 1 文字を付けます。小文字も使えます。
単位が上がるごとに 1,024 倍になります。`1024K` は 1 MiB、`32M` は 33554432 バイト、
`1G` は 1024 MiB です。`32MB` は指定できません。

#### 設定値と実際のブロック数を確認する

```sql
SELECT NAME, VALUE, TYPE, DEFLT, MIN, MAX
FROM V$PROPERTY
WHERE NAME = 'TX_TABLE_BUFFER_SIZE';
```

`32M` で再起動した後の結果です。`VALUE`、`DEFLT`、`MIN`、`MAX` の単位はバイトです。

| NAME | VALUE | TYPE | DEFLT | MIN | MAX |
|---|---:|---|---:|---:|---:|
| TX_TABLE_BUFFER_SIZE | 33554432 | UINT64 | 134217728 | 1048576 | 18446744073709551615 |

`MAX` は `UINT64` で表現できる最大値です。実際に確保できるサイズは、ストレージのブロック数の上限、
`PROCESS_MAX_SIZE`、システムの空きメモリによって制限されます。

`VALUE` には設定したバイト数が表示されます。実際のサイズは **8 KiB（8192 バイト）単位で切り捨て**ます。

| 設定 | VALUE | ブロック数 | 実際のサイズ |
|---|---:|---:|---:|
| `1024K` | 1048576 | 128 | 1 MiB |
| `32M` | 33554432 | 4096 | 32 MiB |
| `33554433` | 33554433 | 4096 | 32 MiB |
| `128M` | 134217728 | 16384 | 128 MiB |
| `256M` | 268435456 | 32768 | 256 MiB |

たとえば `33554433` を指定すると、余った 1 バイトはバッファに含まれません。
直近の起動ログで次の記録を確認してください。既定のログは `$MACHBASE_HOME/trc/machbase.trc` です。
`TRACE_LOGFILE_PATH` を変更した場合はそのディレクトリを確認します。

```text
TX_TABLE_BUFFER_SIZE=33554433 bytes, shared_buffers=4096 blocks
```

`0`、`-1`、`1048575` は最小値を下回るため指定できません。サイズが大きすぎて DB の作成や起動に
失敗した場合は、[設定の復旧手順](/ja/dbms/troubleshooting/server-connection/#tx-buffer-recovery)を参照してください。

#### 共有バッファとアイドル読み取りセッションプールの比較

| 項目 | 共有バッファ | アイドル読み取りセッションプール |
|---|---|---|
| 保持するもの | テーブルのデータ | 再利用する読み取りセッション |
| Standard の既定値 | 128 MiB | 128 MiB |
| 既定の Express | 128 MiB、変更可能 | 64 MiB 固定 |
| `0` の指定 | 指定不可 | 変更可能なエディションではプールを無効化 |

アイドルセッションの保持に使うメモリを減らすには、次の `TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE` を調整します。

### アイドル状態の読み取りセッションのメモリ {#memory-for-idle-read-sessions}

| プロパティ | 既定値 | 範囲 | 意味 |
|---|---|---|---|
| `TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE` | 128 MiB | 0～9,223,372,036,854,775,807 バイト | TRANSACTION のアイドル読み取りセッションプールの上限。0 はアイドルプールを無効化 |

9.0 Standard ではサーバー再起動後に適用されます。保持できるアイドルセッション数の上限 128 件も同時に適用されます。クライアント同時接続数の `MAX_SESSION_COUNT` とは用途が異なります。既定の Express のプール上限は 64 MiB で、EXPRESS-UP では適用したライセンスの値に従います。

## ログ / 診断設定 {#logging-and-diagnostics}

| プロパティ | 既定値 | 範囲 | 説明 |
|----------|--------|------|------|
| [`SQL_LOGGING`](#sql_logging) | 11 | 0~15 | SQL トレースログのサーバー既定ビットマスクです。新規セッションはこの値を継承します。 |
| `TRACE_LOG_LEVEL` | 277 | 0~2^32-1 | サーバー内部モジュールの診断ログを選択するビットマスク |
| `TRACE_LOGFILE_PATH` | ?/trc | - | トレースログファイルの保存先 |
| `TRACE_LOGFILE_SIZE` | 10MB | 1MB~2^32-1 | トレースログファイルの最大サイズ（バイト） |
| `TRACE_LOGFILE_COUNT` | 1000 | 1~2^32-1 | トレースログファイルの最大数 |
| `DUMP_TRACE_INFO` | 300 | 0~2^32-1 | DBMS の状態を trc に記録する間隔（秒）。0 は無効 |
| `DUMP_APPEND_ERROR` | 0 | 0~1 | Append API のエラーを trc に記録するかどうか。テスト目的のみの使用を推奨 |
| `FEEDBACK_APPEND_ERROR` | 1 | 0~1 | Append のエラーデータをクライアントに送信するかどうか |
| `GEN_CORE_FILE` | 1 | 0~1 | 異常終了時の core ファイル生成の有効化 |
| `GEN_CALLSTACK_FOR_ABORT_ERROR` | 0 | 0~1 | 異常終了時のコールスタック記録の有効化 |

### SQL_LOGGING {#sql_logging}

{{< dbms_since "v8.5.0" >}}

`machbase.conf` で `SQL_LOGGING` を指定してサーバーを再起動すると、新しい既定値が適用されます。新しいセッションはサーバーの値を継承します。再起動が必要なプロパティなので `ALTER SYSTEM SET SQL_LOGGING` は `ERR-02290` を返します。現在のセッションでの変更方法とビットの定義は [SET SQL_LOGGING](/ja/dbms/sql/syntax/system-session-alter-syntax/#set-sql_logging) を参照してください。

```ini
SQL_LOGGING = 11
```

SQL ログは `TRACE_LOGFILE_PATH` 配下の共通ファイル `machbase.trc` に記録されます。`TRACE_LOG_LEVEL` はサーバー内部モジュールの診断ログを制御します。この値が `0` でも、`SQL_LOGGING` で有効にした SQL ログは記録されることがあります。

## 8.7.0 以降で非対応のプロパティ {#removed-properties-870}

{{< dbms_version_status "unsupported" "v8.7.0" >}}

以下のプロパティは 8.5 系で使用します。以降のバージョンのサーバーを起動する前に `machbase.conf` から削除してください。移行先は[8.7.0 で削除された機能](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)を参照してください。

以下は 8.5 サーバーの組み込み既定値です。配布設定ファイルでは異なる場合があります。Cluster 管理用の `HTTP_ADMIN_PORT` などは残してください。

| プロパティ | 旧既定値 | 従来の用途 | サポート状況 |
| --- | --- | --- | --- |
| `HTTP_AUTH` | 0 | DB HTTP 認証 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_ENABLE` | 1 | DB HTTP サービスの有効化 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_MAX_MEM` | 512 MiB | HTTP のメモリ上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `HTTP_PORT_NO` | 5657 | DB HTTP 待受ポート | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_APPROXIMATE_RESULT_ENABLE` | 0 | 近似結果のキャッシュ利用 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_ENABLE` | 1 | 結果キャッシュの有効化 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_PER_QUERY` | 16 MiB | クエリ別キャッシュメモリ上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_MEMORY_SIZE` | 512 MiB | キャッシュ全体のメモリ上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_MAX_RECORD_PER_QUERY` | 10,000 | クエリ別の行数上限 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `RS_CACHE_TIME_BOUND_MSEC` | 1,000 ms | キャッシュ対象の実行時間しきい値 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_THREAD_COUNT` | 4 | STREAM ワーカースレッド数 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |
| `STREAM_WAIT_MS` | 10 ms | STREAM 待機間隔 | {{< dbms_version_status "unsupported" "v8.7.0" >}} |

## 9.0.0 以降でサポートされないプロパティ {#removed-properties-900}

9.0 サーバーを起動する前に、`machbase.conf` から次の 7 つのキーを削除します。以前のサーバー用の設定ファイルは別に保管します。

| プロパティ | 旧既定値 | 従来の用途 | サポート状況 |
| --- | --- | --- | --- |
| `TRANSACTION_BUSY_TIMEOUT_MS` | 30,000 → 0 ms | 8.7 で再試行できる書き込み競合の待機時間です。-1 は解除またはキャンセルまで待ち、0 は即時に返します。 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_SYNCHRONOUS` | 2 | 8.7 の TRANSACTION 耐久性。1 = NORMAL、2 = FULL。 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `TRANSACTION_JOURNAL_MODE` | 4 | 8.7 の TRANSACTION ジャーナルモード（0〜4）。0 = DELETE、4 = WAL。 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_SYNCHRONOUS` | Standard 2 / Cluster 1 | メタデータの同期レベル（0〜3） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `META_JOURNAL_MODE` | Standard 0 / Cluster 4 | メタデータのジャーナルモード（0〜5） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_TRACE_FAILURE` | 1 | SQLite 失敗時のトレース設定（0 または 1） | {{< dbms_version_status "unsupported" "v9.0.0" >}} |
| `SQLITE_LONG_TERM_INTERVAL` | 1,000,000 | SQLite 長時間処理の基準間隔 | {{< dbms_version_status "unsupported" "v9.0.0" >}} |

`TRANSACTION_BUSY_TIMEOUT_MS` の既定値は 8.7.0～8.7.2 では 30,000 ms で、8.7.3 から 0 ms に変わりました。

9.0 の `QUERY_TIMEOUT` は DML のロック待ちを含むクエリ実行時間を制限します。Standard Edition の DDL 待機には `DDL_LOCK_TIMEOUT` を使います。どちらも秒単位なので、旧設定のミリ秒値をそのまま転記しないでください。

### COLLECTOR_TIMEOUT_SEC {#collector_timeout_sec}

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5 と 8.7 で `COLLECTOR_TIMEOUT_SEC` は Collector のタイムアウト（既定 30 秒）を設定しました。9.0 でも設定ファイルの互換性のためキーを受け付け、`V$PROPERTY` に表示しますが、値は使用しません。

[9.0.0 以降でサポートされない機能](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)

## プロパティの参照例 {#property-query-examples}

```sql
-- 現在適用されているすべてのプロパティ値を参照
SELECT name, value, type FROM v$property ORDER BY name;

-- 特定のプロパティの詳細を参照
SELECT name, value, min, max
  FROM v$property
 WHERE name = 'MAX_SESSION_COUNT';
```

### 稼働中に変更できる設定 {#dynamic-keys}

以下は [ALTER SYSTEM SET](/ja/dbms/sql/syntax/system-session-alter-syntax/) で変更できる代表的な設定です。`V$PROPERTY` にある名前がすべて動的変更に対応するわけではありません。現在のサーバーでは稼働中に変更した値を使い、次回起動時に使う値は設定ファイルで管理します。

| 適用対象 | 変更できる項目の例 | 確認する制約 |
|---|---|---|
| 接続とアイドルセッション | `MAX_SESSION_COUNT`, `SESSION_IDLE_TIMEOUT_SEC` | Standard で起動時に確保した容量を超える場合は、設定ファイルを変更して再起動 |
| 診断とクエリ | `TRACE_LOG_LEVEL`, `DUMP_APPEND_ERROR`, `QUERY_PARALLEL_FACTOR`, `DEFAULT_DATE_FORMAT` | 診断ログとセッションの SQL ログの設定を区別 |
| TAG の入力と集計 | `TAG_APPEND_BATCH_ROWS`, `TAG_CACHE_MAX_MEMORY_SIZE`, `ROLLUP_FETCH_COUNT_LIMIT` | Standard では次の Append パケットからまとめ書きの行数を適用 |
| メモリとインデックス | `PROCESS_MAX_SIZE`, `DISK_COLUMNAR_PAGE_CACHE_MAX_SIZE`, `TAG_TABLE_META_MAX_SIZE`, `DEFAULT_LSM_MAX_LEVEL` | Express で固定された値は稼働中に変更不可 |
| その他 | `LOOKUP_APPEND_UPDATE_ON_DUPKEY`、`LIN_HASH_BIT_SIZE`、[PVO キャッシュ設定](/ja/dbms/reference/configuration/pvo-cache/) | PVO のシャード数変更には再起動が必要 |

次は **サーバー全体の診断ログ設定を変更する例** です。実行前に権限と既存の値を確認してください。

```sql
ALTER SYSTEM SET TRACE_LOG_LEVEL = 3;
```

次のように、クエリのタイムアウトの **起動設定名** を `ALTER SYSTEM SET` に使うと、`ERR-02290` で拒否されます。通常の変更手順に含めないでください。

```text
ALTER SYSTEM SET SESSION_QUERY_TIMEOUT_SEC = 30;
```

現在の接続だけを変更するには [ALTER SESSION SET QUERY_TIMEOUT](/ja/dbms/sql/syntax/system-session-alter-syntax/#set-query_timeout) を使います。新しい接続の既定値を変えるには `machbase.conf` に `SESSION_QUERY_TIMEOUT_SEC` を指定し、サーバーを再起動します。

## VECTOR_IVF_MEMORY_LIMIT {#vector_ivf_memory_limit}

{{< dbms_since "v9.0.0" >}}

| 項目 | 値 |
|---|---|
| 対象 | Standard Edition の IVF インデックス |
| 単位 | バイト |
| 既定値 | 1073741824 (1 GiB) |
| 最小 | 1048576 (1 MiB) |
| 最大 | 9223372036854775807 |
| 動的変更 | 非対応。設定ファイルを変更し、サーバーを再起動 |

```ini
VECTOR_IVF_MEMORY_LIMIT=1073741824
```

IVF の構築、キャッシュ、検索に使うサーバー全体のメモリ予算です。既定の 1 GiB では BUILD に 512 MiB、CACHE と SEARCH に各 256 MiB を割り当てます。HNSW、通常の SQL メモリ、DB バッファー、OS のファイルキャッシュ、プロセスの RSS 全体の上限ではありません。

SEARCH は 1 作業につき検索予算の 1/8 を予約し、最大 8 作業を受け付けます。処理後もメモリが残ると、新しい予約に使える容量が減る場合があります。予算不足で待機するときは、開いたままのカーソルとトランザクションの継続時間も確認します。値を上げる前に OS とほかのサーバー処理のメモリ使用量を合わせて確認してください。

[V$VECTOR_IVF_MEMORY](/ja/dbms/reference/system-catalog/search-indexes/#ivf-memory) で予約量、実使用量、残存量を区別して確認します。

## リモート READ 設定 {#read-remote-properties}

{{< dbms_since "v9.0.0" >}}

以下の項目は Standard Edition のサーバーの `machbase.conf` に指定します。

| プロパティ | 既定値 | 意味 |
|---|---|---|
| `READ_REMOTE_CA_FILE` | プラットフォームの既定 CA | READ と COPY の TLS 証明書検証用サーバー PEM ファイル。Windows の既定ファイルは `MACHBASE_HOME/conf/read-remote-ca.pem` |
| `READ_REMOTE_NETRC_FILE` | 未指定 | FTP と FTPS で使用するサーバー側の .netrc ファイル |
| `READ_REMOTE_MAX_SPOOL_BYTES` | `1000000000000` | 文ごとのリモート READ 入力、配列変換、HTTPS PUT に使う一時ファイルの同時使用量の合計上限。範囲は 1～9,223,372,036,854,775,807 |

一時領域にはリモートファイル、ネストした SQL 入力、同じ文で使うほかの READ の一時領域も含まれます。[サーバーでファイル全体を受信する場合](/ja/dbms/files/read/operations/#full-download)と[範囲リクエスト](/ja/dbms/files/read/remote-read/ranges/)を区別してください。[認証ファイルと一時領域の運用](/ja/dbms/files/read/operations/#remote-read-spool)で、1 つの SQL 文が同時に使う容量を確認します。

## STAGE {#stage-storage}

{{< dbms_since "v9.0.0" >}} Standard Edition

| 設定 | 既定値 | 内容 |
|---|---|---|
| `STAGE_HOME` | `$MACHBASE_HOME/stage` | DB パスと重ならない専用の絶対パス |
| `STAGE_USER_QUOTA` | 10737418240 | 所有者別 10 GiB |
| `STAGE_TOTAL_QUOTA` | 107374182400 | 全体 100 GiB |

DISK 保存先は STAGE_HOME と親子関係のない場所に分けます。[例](/ja/dbms/backup/disk/) · [S3 設定](/ja/dbms/backup/s3/)

再起動後に適用します。上限は正のバイト数または K、M、G で指定します。[パスの制約と使用量](/ja/dbms/stage/usage/#settings)
