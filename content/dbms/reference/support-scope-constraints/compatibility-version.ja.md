---
type: dbms
title: "バージョン別の動作変更とサポート終了履歴"
weight: 100
toc: true
description: "使用中の機能名から移行方法を探し、サポート終了と動作変更を区別します。"
aliases:
  - /dbms-9.0/reference/support-scope-constraints/compatibility-version/
---

移行を計画するときは、**従来のサーバーでしかできない作業** を最初に洗い出してください。たとえば、8.5 の STREAM 定義を残したり、8.7 の物理 DB からデータをエクスポートしたりするには、従来の環境が必要です。元のインストールホーム、設定、復元可能なバックアップを維持したまま、[現行サーバーのビルド、エディション、ファイル形式](/ja/dbms/operations/install/validation-checklist/#version)を記録します。

| インストール済みのバージョン | 最初に確認すること |
|---|---|
| 8.5 | [8.7 以降サポートされない項目](#removed-features-870)を確認。9.0 へ直接移行する場合は [9.0 のサポート終了項目](#removed-features-900)も確認 |
| 8.7 | [SQL と SDK の動作変更](#upgrade90)と[ストレージ形式](#dbms-90-array-meta) |
| 9.0 | [再設定が必要な項目とサポートが終了した機能](#removed-features-900) |

> **8.5・8.7 から 9.0 へ移行する場合**、物理 DB ファイルとバックアップイメージの META が異なります。
> 以前のバックアップを 9.0 で直接マウントしたり復元したりしないでください。
> [旧サーバーでエクスポート → 別 DB にロード → 結果を照合](/ja/dbms/operations/install/upgrade/#storage-format-migration)の順に進めます。

[インストールとデータ移行の手順](/ja/dbms/operations/install/upgrade/)で移行前後の確認作業を調べます。

{{< dbms_since >}}

8.5 または 8.7 から移行する前に互換性を確認してください。非対応の表示は、その機能をサポートしなくなった最初のバージョンを示します。

## 9.0 への SQL とアプリケーションの移行 {#upgrade90}

{{< dbms_version_status "changed" "v9.0.0" >}}

8.5 または 8.7 から移行する前に更新処理と入力ファイルを確認します。次の変更は既存プログラムの結果に影響します。

| 項目 | 以前の動作または依存関係 | 9.0 での確認 |
|---|---|---|
| [DDL](/ja/dbms/tables/transaction/transaction/#ddl90) | 8.7 では明示的トランザクション内の DDL に制限あり | 実行前に先行の変更がコミットされる場合がある。DML と分け、失敗した段階を確認 |
| [TRUNCATE](/ja/dbms/tables/transaction/transaction/#truncate-and-rollback) | 8.7 の TRANSACTION では全行削除を取り消せた | 9.0 では確定する。取り消す可能性があれば明示的トランザクション内で DELETE を使用 |
| [SQL](/ja/dbms/sql/syntax/#one-statement) | 1 回の要求で複数の文を送信 | 2850 を避けるため文ごとに分割 |
| [DATETIME](/ja/dbms/sql/functions/datetime/#iso90) | `.1` が 1 ミリ秒 | 自動認識は 100 ミリ秒のため書式を指定 |
| ISO | 現地時刻末尾の文字 Z | UTC を示すため現地時刻では削除 |
| [READ](/ja/dbms/files/read/read-options/#file90) | INTEGER, DATETIME, LONG | BOOLEAN、DATE、TIME の対応を確認 |
| [SQLSTATE](/ja/dbms/reference/error-codes/#sqlstate) | 42000 と 23000 だけを比較 | 詳細コードまたは先頭 2 文字で分類 |
| [複数の INNER JOIN](/ja/dbms/sql/syntax/select-syntax/#inner-join-errors) | 結合条件のエラーを 1 つの番号で処理 | 後続テーブルを先に参照した場合は [ERR-02393](/ja/dbms/reference/error-codes/#join-future) を確認。必要な入力が欠けている ERR-02101 と区別 |

新しい型を使うには、[サーバーと SDK の両方で Native 4.0.5 に対応していること](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)を確認してください。8.7 の 4.0.4 接続では、新しい日付・時刻型を ISO 文字列で受け渡します。TRUE、FALSE を列名として使用していた場合は `"TRUE"` のように引用します。Cluster では Broker と Warehouse のバージョンをそろえ、新しい型を格納した DB を旧バージョンで開かないでください。

## 8.7.0 の後方互換性 {#backward-compatibility-in-8-7-0}

{{< dbms_since "v8.7.0" >}}

### クライアントドライバーの互換性 {#client-driver-compatibility}

| サーバーバージョン | 8.5 クライアントドライバー | 8.7.0 クライアントドライバー |
|-----------|:---------------------:|:---------------------:|
| 8.7.0 サーバー | 制限付き互換 | 完全互換 |
| 8.5 サーバー | 完全互換 | 下位互換 |

- 8.7.0 サーバーに 8.5 クライアントドライバーを使用すると、一部の新機能が動作しない場合があります。
- 旧バージョンのサーバーまたはドライバーの組み合わせでは、Nullable メタデータが従来の値や判定不能の値で返される場合があります。この値に依存するアプリケーションでは、サーバーと SDK の両方を 8.7.0 へアップグレードしてください。
- 8.7.0 で追加された CAST の対象型と長さ・精度のオプションは、8.7.0 サーバーで使います。このバージョンから、要素数を変えずに数値 ARRAY 全体を `CAST(array_expression AS TYPE[N])` で変換する構文も使えます。Cluster Edition では、すべてのノードを CAST と ARRAY に対応する同一バージョンで構成します。構文と変換規則の詳細は [CAST 関数](/ja/dbms/sql/functions/functions-full/#cast)を参照してください。
- 8.7.0 サーバーは `CREATE INDEX IF NOT EXISTS` に対応しています。同じ DB、同じ所有者のインデックス名が一致すると、既存の定義を維持します。再デプロイ後は実際の列とインデックスの種類を再確認してください。旧サーバーではこの構文は使えません。動作の詳細は [INDEX 構文](/ja/dbms/sql/syntax/index-syntax/#create-index-if-not-exists)を参照してください。
- 8.7.0 Standard Edition サーバーでは、TAG データ UPDATE の NAME と BASETIME の条件値に位置指定または名前付きバインドパラメーターを使用できます。旧サーバーでは同じプリペアド UPDATE が `ERR-02190` で拒否される場合があります。条件の形式と SDK API は[TAG データ UPDATE のバインド](/ja/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)を参照してください。
- 8.7.0 サーバーの BASE DISTANCE TAG 統計ビューは、軸列を `*_DISTANCE` という名前と元の `DOUBLE`、`LONG`、`ULONG` 型で提供します。従来の `*_TIME` 名はエイリアスとして提供せず、既存テーブルもサーバー再起動後に新しいスキーマを使用します。BASE TIME TAG の `*_TIME DATETIME` スキーマは維持します。アプリケーションの SQL と結果マッピングは[TAG 別統計ビュー](/ja/dbms/tables/tag/query-analysis/#tag-stat-axis-schema)の変換表に従って変更してください。
- 8.7.0 Standard Edition では SELECT/JOIN 計画の改善により、テーブルのスキャン順序とソートしていない結果の返却順序が旧バージョンと異なる場合があります。結果の順序が必要な場合は `ORDER BY` を使用し、アップグレード後は[SELECT/JOIN オプティマイザー](/ja/dbms/operations/tuning/performance-query-tuning/#select-join-optimizer)の手順に従って結果と実行計画を併せて確認してください。
- 8.7.0 JDBC ドライバーは、複数ホスト URL で接続段階の I/O エラーが発生すると次のホストへの接続を試みます。旧ドライバーが最初のホストの一部のソケットエラーで接続を終了する環境では、8.7.0 JDBC ドライバーに置き換え、[複数ホストへの接続](/ja/dbms/connect/jdbc/#jdbc-multi-host)の URL とタイムアウト設定を確認してください。
- 8.7 で数値 ARRAY と選択列 Append が導入されました。9.0 の可変長・大規模 ARRAY には Native 4.0.5 以降に対応したサーバーと SDK を使用します。Cluster Edition では全ノードを一緒にアップグレードします。SQL と API の詳細は[数値 ARRAY 型](/ja/dbms/sql/types/array/)と [Sparse ARRAY と選択列 Append API](/ja/dbms/connect/data-input-load-export/array-append/) を参照してください。
- ARRAY 列は、Standard Edition の LOG、VOLATILE、LOOKUP、TRANSACTION、TAG METADATA と Cluster Edition の LOG テーブルで `ADD COLUMN` と `DROP COLUMN` をサポートします。既存行への DEFAULT 適用のテーブル別の違いは[DDL 構文](/ja/dbms/sql/syntax/ddl-syntax/#add-column)を確認してください。
- 配列の要素位置は 0 から始まります。先頭位置を 1 としていた SQL、疎なオブジェクト、要素ごとの Append の対象だけ、位置を 1 ずつ減らします。要素の順序を変えて保存し直す必要はありません。この規則と [META が異なる環境へのデータ移行](#dbms-90-array-meta)は別の話です。
- サーバーと SDK のバージョンの組み合わせによる機能差は、[サーバーと SDK の互換性](/ja/dbms/reference/support-scope-constraints/compatibility-xma-protocol/)を参照してください。

<a id="removed-features-870"></a>

### 8.7.0 で削除された機能 {#features-removed-in-8-7-0}

{{< dbms_since "v8.5.0" >}} 8.5 で使用していた設定と運用 SQL は[設定リファレンス](/ja/dbms-8.5/configuration/property/)と[システム・セッションコマンド](/ja/dbms-8.5/sql-reference/sys-session-manage/)で確認してください。

Machbase 8.7.0 では、次の機能とインターフェースを提供しません。削除された設定、SQL、C API には互換レイヤーがないため、アップグレード前に設定ファイル、運用 SQL、アプリケーションを変更してください。

| 8.5 の機能またはインターフェース | 8.7.0 の状態 | ユーザーへの影響 | 移行方法 |
|--------------------------|------------|-------------|-----------|
| DB HTTP/REST（`/machbase`、`/machiot`、ポート 5657） | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 従来の HTTP クエリと Append リクエストは使用不可 | SQLCLI、ODBC、JDBC、Python、Go、Node.js、.NET SDK を使用 |
| WebAdmin/MWA、静的 ClusterAdmin UI | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Web UI と関連する起動スクリプトは使用不可 | サーバー・クラスタのコマンドラインツールを使用 |
| STREAM SQL とカタログ | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 登録済み STREAM の実行と状態参照は不可 | Fluentd またはアプリケーションのジョブで処理 |
| Result Cache | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 結果キャッシュの設定、状態参照、フラッシュコマンドは使用不可 | インデックス・ROLLUP・クエリ最適化、またはアプリケーションキャッシュを使用 |
| `machcli.h` と `MachCLI*()` | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 従来の C/C++ソースとバイナリはそのまま使用不可 | Machbase SQLCLI または ODBC へ移行 |

#### 8.5 インターフェースの使用手順 {#using-the-8-5-interfaces}

v8.5 のアーカイブには、[HTTP でのデータ照会](/ja/dbms-8.5/table-types/tag-tables/querying-data/)、 [HTTP でのデータ追加](/ja/dbms-8.5/table-types/tag-tables/inserting-data/)、 [STREAM クエリの作成と削除](/ja/dbms-8.5/advanced-features/create-delete/)の手順があります。 8.5 システムの Result Cache を調べるときは、[設定項目](/ja/dbms-8.5/configuration/property/#rs_cache_enable)と [カタログビュー](/ja/dbms-8.5/configuration/virtual-table/#vrs_cache_list)を参照してください。

次の機能は名前が似ていますが、引き続きサポートします。

| 維持する機能 | 説明 |
|-----------|------|
| Machbase SQLCLI | `<machbase_sqlcli.h>` の `SQL*` API。ODBC とは別の API 群 |
| ODBC、JDBC、言語別 SDK | Python、Go、Node.js、.NET を含む対応ドライバーは引き続き使用できます。 |
| PVO Cache | 実行計画オブジェクトを再利用するキャッシュで、削除された Result Cache とは異なります。 |
| Coordinator 管理 REST | データ SQL REST とは別の管理用 API です。Coordinator の `/admin/` パスは引き続き使用できます。 |

#### アップグレード前の設定ファイルの整理 {#clean-up-configuration-before-upgrading}

次のプロパティが 8.7.0 の `machbase.conf` に残っていると、不明なプロパティとして扱われ、サーバーは起動しません。旧サーバー用の元の設定ファイルは保存し、以下のキーは **新しいインストール先に適用するコピーだけから** 削除してください。

```text
HTTP_AUTH
HTTP_ENABLE
HTTP_MAX_MEM
HTTP_PORT_NO
RS_CACHE_APPROXIMATE_RESULT_ENABLE
RS_CACHE_ENABLE
RS_CACHE_MAX_MEMORY_PER_QUERY
RS_CACHE_MAX_MEMORY_SIZE
RS_CACHE_MAX_RECORD_PER_QUERY
RS_CACHE_TIME_BOUND_MSEC
STREAM_THREAD_COUNT
STREAM_WAIT_MS
```

従来の STREAM 定義が必要な場合は、8.5 サーバーを停止する前に `V$STREAMS` と関連 SQL を別途記録します。 8.7.0 では `SYS_STREAM_STMTS`、`V$STREAMS`、`V$HTTP_STATUS`、`V$RS_CACHE_LIST`、 `V$RS_CACHE_STAT` は登録されません。

アップグレード後、次の各クエリの結果が `0` であることを確認します。

```sql
SELECT COUNT(*) AS removed_property_count
FROM V$PROPERTY
WHERE NAME IN (
    'HTTP_AUTH', 'HTTP_ENABLE', 'HTTP_MAX_MEM', 'HTTP_PORT_NO',
    'RS_CACHE_APPROXIMATE_RESULT_ENABLE', 'RS_CACHE_ENABLE',
    'RS_CACHE_MAX_MEMORY_PER_QUERY', 'RS_CACHE_MAX_MEMORY_SIZE',
    'RS_CACHE_MAX_RECORD_PER_QUERY', 'RS_CACHE_TIME_BOUND_MSEC',
    'STREAM_THREAD_COUNT', 'STREAM_WAIT_MS'
);

SELECT COUNT(*) AS removed_table_count
FROM V$TABLES
WHERE NAME IN (
    'SYS_STREAM_STMTS', 'V$HTTP_STATUS', 'V$RS_CACHE_LIST',
    'V$RS_CACHE_STAT', 'V$STREAMS'
);
```

### DDL の同時実行の互換性 {#ddl-concurrency-compatibility}

Machbase 8.7.0 では、Edition によって DDL の同時実行ポリシーが異なります。

| Edition | 8.7.0 の動作 | `DDL_LOCK_TIMEOUT` |
|---------|------------|--------------------|
| Standard | 独立した異なるオブジェクトの DDL を同時に実行可能 | 提供。既定値は `0`（NOWAIT） |
| Cluster | 従来のカタログ範囲の DDL ポリシーを維持 | 提供しない |

Standard Edition で同じオブジェクトや直接関連するオブジェクトの DDL が競合すると、デフォルトでは `ERR-02031: Resource busy (<object>)` が即座に返されます。旧バージョンの待機動作を前提とするデプロイスクリプトには、アップグレード後に次のいずれかを明示的に適用します。

- デプロイ用セッションで `ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds` を使用して待機時間に上限を設定します。
- `ERR-02031` に限り、回数を制限した再試行と待機間隔を適用します。
- 再試行前にオブジェクトの状態を確認し、`already exists`、権限エラー、構文エラーは再試行しません。

競合関係と設定方法の詳細は、[DDL の同時実行とロック](/ja/dbms/sql/syntax/ddl-syntax/#ddl-concurrency)を参照してください。

### バックアップファイルの互換性 {#backup-file-compatibility}

以下は **復元先が 8.7.0 の場合** の表です。9.0 への移行には[物理互換性表](#dbms-90-array-meta)を使います。インスタンス全体を復元するオフライン復元と、バックアップを読み取り専用で開く `MOUNT` ではバージョンの確認方法が異なります。片方の対応状況だけを見て別の手順に進まないでください。

| バックアップのバージョン | 8.7.0 での復元 | 備考 |
|--------------|:-----------:|------|
| 8.5 バックアップ | O | 対象パッチでのオフライン `machadmin -r` の復元条件を確認。META のメジャーバージョンが異なる場合は 8.7.0 での直接 `MOUNT` は不可。ソート付き ROLLUP には下記の例外を適用 |
| 8.7.0 バックアップ | O | |
| 8.4 以前のバックアップ | △ | バージョンによって異なるためテストが必要 |
| ソート付き ROLLUP がある 8.5.13 以降の 8.5 系または 8.7.3 以降の 8.7 系のバックアップ | X | 8.7.3 以降で復元（[ソート付き ROLLUP の互換性](#ordered-rollup-compatibility-873)） |


<a id="ordered-rollup-compatibility-873"></a>

## 8.7.3 のソート付き ROLLUP の互換性 {#ordered-rollup-compatibility-in-8-7-3}

{{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}}

- 複合キー FIRST/LAST とソート付き EXTENSION ROLLUP（`EXTENSION ORDER BY`）は 8.7.3 から対応します。 8.5 では 8.5.13 から対応します。
- ソート付き ROLLUP を含む DB やそのバックアップを 8.7.2 以前で開く、MOUNT する、または復元する運用は非対応です。同じメタバージョンの旧バイナリは検査を通過し、ソート付きオブジェクトを既存 EXT として解釈する可能性があります。戻す場合はソート付き ROLLUP 導入前のバックアップを復元します。
- 8.5.13 でソート付き ROLLUP を作成した DB は、8.7.3 以降にアップグレードします。
- Cluster Edition では、すべての broker・warehouse を同じ対応ビルドで構成します。

詳細は[旧バイナリとロールバック](/ja/dbms/tables/rollup/extension-rollup/#ordered-rollup-compatibility)を参照してください。

<a id="checks-before-replacing-an-installation-ref"></a>

## インストール先を切り替える前の確認 {#checks-before-replacing-an-installation}

[アップグレード手順](/ja/dbms/operations/install/upgrade/)で実行順序と対応プラットフォームを確認してください。META が同じでも、ソート付き ROLLUP を解釈できないパッチがあります。元データを保持し、実際に使うパッチとエディションで復旧テストを行います。

## 9.0 の CAST と文字コード変換 {#9-0-cast-and-character-set-conversion}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 項目 | 9.0 の動作と移行時の確認 |
|---|---|
| 有効な UTF-8 の VARCHAR・CHAR への CAST | バイト数の上限内で完全な文字の境界まで保持。1 文字も入らなければ実際の空値を返す |
| BLOB/BINARY から文字 CAST | HEX でなく UTF-8 デコード。不正 UTF-8 と U+0000 はエラー |
| 文字から BLOB/BINARY CAST | HEX 入力の解釈は従来どおり。通常の文字のエンコードには TEXT_TO_BLOB を使用 |
| CHAR | VARCHAR の別名、空白パディングなし |
| CAST TEXT/CLOB/BLOB/JSON | 従来の 32,767 バイト出力上限 |
| BLOB_TO_TEXT / TEXT_TO_BLOB | charset 必須。出力基準で最大 64 MiB |
| 数値と DATETIME | epoch ナノ秒と-1 の NULL 予約値を維持 |

以前の CAST の HEX 結果を比較・保存していたアプリケーションではクエリを修正します。UTF-8 以外の元データは BLOB_TO_TEXT で文字セットを指定し、小さな値の HEX 文字列が必要な場合は TO_HEX を明示します。バイナリ全体を受信するときはドライバーのバイナリ API またはストリーム API を使います。

実際の空値をバインドしたり結果として受信したりするには、プロトコル 4.0.5 対応のサーバーとドライバーを使います。SQL の空リテラルや従来の空文字列バインドの NULL としての扱いを一律に変更する機能ではありません。Cluster の各ノードは対象の関数に対応した同一バージョンにそろえます。

[CAST](/ja/dbms/sql/functions/functions-full/#cast) と[エンコーディング関数](/ja/dbms/sql/functions/functions-full/#blob_to_text)を参照してください。

<a id="retention-start-at-compatibility"></a>

## 9.0 の保持処理の初回実行時刻 {#initial-retention-schedule-in-9-0}

{{< dbms_since "v9.0.0" >}}

DBMS 9.0 ではテーブルごとの ADD RETENTION に START AT を指定し、初回の基準時刻と次の予定時刻を永続化します。予定情報を保存するためにメタデータのアップグレードが必要です。対応しない旧エンジンでは更新後の DB を起動できません。事前に元データのバックアップと、対応するアップグレード・復元経路を確認します。

既存ジョブは START_TIME と NEXT_RUN_TIME がともに NULL の従来方式を維持します。既存ジョブに任意の開始時刻を割り当てることはありません。新しい割り当てでも START AT を省略した場合、初回の待機、繰り返し、エラー時の再試行は従来どおりです。

Cluster は新しい構文、メタデータ、予定の伝播に対応した同一バージョンのノードで構成します。物理復元では保存済みの予定を維持します。過ぎた回があれば 1 回実行して元の周期に戻ります。MOUNT 時のメタデータ互換性チェック、保持処理の停止、従来の論理 RESTORE 制限は引き続き適用されます。

[入力構文](/ja/dbms/sql/syntax/retention-syntax/#retention-start-at-syntax)と[データ保持ポリシーの運用](/ja/dbms/operations/admin/policy-data-retention/#retention-start-at)を参照してください。

予定のメタデータが不完全な場合や基準時刻と予定時刻に矛盾がある場合は、ロードエラーとして拒否され、従来の方式には自動で戻りません。アップグレードエラーの原因を解消したら、サポートされる同じエンジンで再試行します。内部メタデータの列を直接追加・変更したり、旧エンジンで開いて復旧したりしないでください。

## DBMS 9.0 の物理データと ARRAY の互換性 {#dbms-90-array-meta}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 系列 | プロトコル | Standard META | Cluster META |
|---|---:|---:|---:|
| 8.5 / 8.5-cl | 4.0.2 | パッチにより 12.0、13.0、14.0 | パッチにより 13.0、14.0 |
| 8.7 | 4.0.4 | 17.0 | 17.0 |
| 9.0 | 4.0.5 | 19.0 | 18.0 |

8.5 系では、同じプロトコルでもパッチによって META が異なります。以下は代表的な配布版の META です。実際のインストール環境では `V$VERSION` の `BINARY_META_MAJOR_VERSION`・`BINARY_META_MINOR_VERSION` と `FILE_META_MAJOR_VERSION`・`FILE_META_MINOR_VERSION` を照合してください。

| 配布版 | META |
|---|---|
| 8.5.0~8.5.2 | 12.0 |
| 8.5.3~8.5.9 | 13.0 |
| 8.5.10~8.5.14 | 14.0 |
| 8.5.0-cl~8.5.2-cl | 13.0 |
| 8.5.3-cl~8.5.4-cl | 14.0 |

9.0 での DB 起動、バックアップの MOUNT、物理復元にはサーバーとデータの META のメジャー・マイナーバージョンが両方一致する必要があります。8.7 の `17.0` は 9.0 Standard の `19.0`、Cluster の `18.0` のどちらとも異なります。8.5 や 8.7 の物理ファイルをそのまま 9.0 に接続すると、バージョン不一致で拒否されます。移行計画に論理エクスポートと再ロードを含め、専用の環境で確認してください。META が同じ既存の小さな dense ARRAY 値は読み取れます。

9.0 では既存の `TYPE[N]` 列にも 0～N 個の要素を格納できます。厳密に N 個必要なアプリケーションは保存前に長さを確認します。`ARRAY_LENGTH()` の型を INTEGER に固定している結果バインドやスキーマチェックは LONG に変更します。

ストレージ形式が変わる場合は、META 番号とは別に[論理エクスポートと再ロードの手順](/ja/dbms/operations/install/upgrade/#storage-format-migration)に従ってください。

## 9.0.0 以降でサポートされない機能 {#removed-features-900}

8.5 から直接移行する場合は [8.7.0 以降サポートされない項目](#removed-features-870)も確認してください。従来のファイルは別に保管し、9.0 で使う `machbase.conf` を点検します。下記のメタデータ・SQLite 設定 4 件と TRANSACTION 設定 3 件は 9.0 では認識されないため、起動前に削除してください。`COLLECTOR_TIMEOUT_SEC` は互換性のために受け付けますが、値は使用しません。

| 旧インターフェース | サポート状況 | 移行方法 |
| --- | --- | --- |
| Collector (`machcollector`, `machcollectord`, `machcollectoradmin`, `machregex`) | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 旧サーバーで収集元、解析規則、宛先を記録し、アプリケーションまたは対応ローダーに移行します。 |
| `SYS_COLLECTORS`, `SYS_COLLECTORMANAGERS` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 切り替え前に定義をエクスポートし、この 2 つのカタログを照会する監視 SQL を修正します。 |
| `META_SYNCHRONOUS`, `META_JOURNAL_MODE`, `SQLITE_TRACE_FAILURE`, `SQLITE_LONG_TERM_INTERVAL` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 新しい設定ファイルから旧メタデータと SQLite の設定を取り除きます。 |
| `TRANSACTION_BUSY_TIMEOUT_MS`, `TRANSACTION_SYNCHRONOUS`, `TRANSACTION_JOURNAL_MODE` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 8.7 の設定を取り除き、TRANSACTION_BUSY_TIMEOUT_MS を使う ALTER SESSION と V$SESSION 照会を修正します。 |

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5 と 8.7 で `COLLECTOR_TIMEOUT_SEC` は Collector のタイムアウト（既定 30 秒）を設定しました。9.0 でも設定ファイルの互換性のためキーを受け付け、`V$PROPERTY` に表示しますが、値は使用しません。

9.0 の `QUERY_TIMEOUT` は DML のロック待ちを含むクエリ実行時間を制限します。Standard Edition の DDL 待機には `DDL_LOCK_TIMEOUT` を使います。どちらも秒単位なので、旧設定のミリ秒値をそのまま転記しないでください。

[9.0.0 以降でサポートされないプロパティ](/ja/dbms/reference/configuration/configuration/#removed-properties-900) · [9.0.0 のカタログ変更](/ja/dbms/reference/system-catalog/virtual/#removed-catalogs-900)

## 9.0 Standard のロード互換性 {#load-compatibility}

9.0 Standard では既存の位置順の `INSERT ... SELECT` を使えます。検索結果のエクスポートには [COPY TO FILE](/ja/dbms/files/export/) を使います。旧サーバーからのエクスポートには、そのバージョンのツールを使ってください。[VALIDATE](/ja/dbms/sql/syntax/validate/)、BY NAME、ON ERROR IGNORE は任意です。長さ 0 の値は[新しい TRANSACTION テーブル](/ja/dbms/tables/transaction/table-structure-schema/#empty-values)で保持します。アップグレードだけでは既存の格納形式は変わりません。

## 9.0 Standard · グローバルステージへの移行 {#stage-global}

{{< dbms_version_status "changed" "v9.0.0" >}}

グローバル化前の開発ビルドとの比較です。QP カタログ形式 4 では旧形式 DB の直接オープンやバックアップ復元はできません。[別の新規 DB へ移行](/ja/dbms/stage/restore/#format)します。

M$SYS_STAGES と M$SYS_STAGE_GRANTS の旧 DATABASE_ID（LONG、論理 DB 識別子）は削除されました。[STAGE_ID で結合](/ja/dbms/reference/system-catalog/meta/#stage-grants)します。DROP STAGE は External の実ファイルを残し、Internal の CASCADE は削除します。

### LIST STAGE {#old-list}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

旧例（現在は構文エラー） · `LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;`

従来は配下のファイルをパス順に既定 1,000 件、最大 10,000 件取得しました。同じ範囲には再帰探索を使います。LIKE の % と _ はワイルドカードです。[一覧とページ移動](/ja/dbms/stage/listing/#next-page)

```sql
SELECT RELATIVE_PATH, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM READ('@SYS.PLC_DATA/', 'stage.recursive=true')
WHERE ENTRY_TYPE = 'FILE' AND RELATIVE_PATH LIKE 'part-%'
  AND RELATIVE_PATH > 'part-01.csv'
ORDER BY RELATIVE_PATH LIMIT 100;
```

### INCLUDING STAGES {#old-restore}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

以前は `RESTORE DATABASE D FROM DISK = '/backup/d' INCLUDING STAGES;` で復元時にステージを有効化しました。現在は構文エラーです。指定せず現在の定義と権限を確認します。

論理復元は現在のステージと権限を維持します。全体復元では個人・Internal は空になり External は無効になります。ファイルは別途保管してください。マウント時はアクセスできません。[復元後の確認](/ja/dbms/stage/restore/#verify)

## STAGE · PUT / GET {#stage-transfer}

{{< dbms_since "v9.0.0" >}} Standard Edition

対応する Standard サーバーとクライアントが必要です。CMI 4.0.5 だけでは判別できません。[ログイン時の確認とエラー](/ja/dbms/stage/transfer-errors/#support)

## DISK / S3 · 9.0 Standard {#backup-format}

{{< dbms_version_status "unsupported" "v9.0.0" >}}

旧形式は新エンジンで開いたり変換したりできません。旧環境で完全と親増分を保管し最終パスを 1 回指定して復元後、[論理移行と新しい完全バックアップ](/ja/dbms/backup/migration/)を行います。

{{< dbms_version_status "changed" "v9.0.0" >}}

旧単一 DB で `BACKUP DATABASE INTO DISK = 'old_full';` の結果をマウントした場合は既定 DB 名を追加します。旧 LOG 期間後の増分も拒否されます。以前の Cluster の DISK 対応と Standard の統合機能を区別します。

```sql
BACKUP DATABASE MACHBASEDB INTO DISK = '/backup/default/new_full';
```

[MOUNT DATABASE](/ja/dbms/backup/mount/) · [MOUNT TABLE](/ja/dbms/backup/mount-table/) · 個別 DB またはテーブル専用です。
