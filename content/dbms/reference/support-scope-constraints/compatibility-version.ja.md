---
type: docs
title: '20.6.10 バージョンと互換性'
weight: 100
toc: true
aliases:
  - /dbms-9.0/reference/support-scope-constraints/compatibility-version/
---

{{< dbms_since >}}

8.5または8.7から移行する前に互換性を確認してください。非対応の表示は、その機能をサポートしなくなった最初のバージョンを示します。

## 9.0 への SQL とアプリケーションの移行 {#upgrade90}

{{< dbms_version_status "changed" "v9.0.0" >}}

8.5 または 8.7 から移行する前に更新処理と入力ファイルを確認します。次の変更は既存プログラムの結果に影響します。

| 項目 | 以前の動作または依存関係 | 9.0 での確認 |
|---|---|---|
| [DDL](../../../rdb-table-usage/transaction/#ddl90) | トランザクション中は拒否 | 先行変更が確定するため処理を分離 |
| [SQL](../../sql/syntax/#one-statement) | 複数の文を一括送信 | 2850 を避けるため1文ずつ送信 |
| [DATETIME](../../sql/functions/datetime/#iso90) | `.1` が1ミリ秒 | 自動認識は100ミリ秒のため書式を指定 |
| ISO | 現地時刻末尾の文字 Z | UTC を示すため現地時刻では削除 |
| [READ](../../../dfq/read-options/#file90) | INTEGER, DATETIME, LONG | BOOLEAN、DATE、TIME の対応を確認 |
| [SQLSTATE](../../error-codes/#sqlstate) | 42000、23000 のみ比較 | 詳細コードまたは先頭2文字で分類 |

9.0 のサーバーと SDK で Native 4.0.5 を使います。8.7 の 4.0.4 接続では新しい日時型を ISO 文字列で交換します。既存の列名は `"TRUE"`、`"FALSE"`
のように引用します。Broker と Warehouse の版を揃え、新しい型を保存した DB を旧版で開かないでください。

## 8.7.0の後方互換性

{{< dbms_since "v8.7.0" >}}

### クライアントドライバーの互換性

| サーバーバージョン | 8.5クライアントドライバー | 8.7.0クライアントドライバー |
|-----------|:---------------------:|:---------------------:|
| 8.7.0サーバー | 限定的な互換性 | 完全互換 |
| 8.5サーバー | 完全互換 | 後方互換 |

- 8.7.0サーバーに8.5クライアントドライバーを使用すると、一部の新機能が動作しない場合があります。
- 旧バージョンのサーバーまたはドライバーの組み合わせでは、Nullableメタデータが従来の値や判定不能の値で返される場合があります。この値に依存するアプリケーションでは、サーバーとSDKの両方を8.7.0へアップグレードしてください。
- CASTのすべての変換先の型と長さ・精度オプションを使用するSQLは、8.7.0サーバーでサポートします。同じ要素数の数値ARRAY全体を`CAST(array_expression AS TYPE[N])`で変換する構文も、このバージョンから使用できます。Cluster Editionでは全ノードをCASTとARRAYに対応した同じバージョンにそろえてください。詳細な構文と変換規則は[CAST関数](/dbms/reference/sql/functions/functions-full/#cast)を参照してください。
- 8.7.0サーバーは`CREATE INDEX IF NOT EXISTS`をサポートします。同じデータベースと所有者に同名のインデックスがある場合、既存の定義を維持して成功するため、繰り返しデプロイした後に実際のインデックスの対応関係を確認してください。旧サーバーではこの構文は使用できません。詳細は[INDEX構文](/dbms/reference/sql/syntax/index-syntax/#create-index-if-not-exists)を参照してください。
- 8.7.0 Standard Editionサーバーでは、TAGデータUPDATEのNAMEとBASETIMEの条件値に位置指定または名前付きバインドパラメーターを使用できます。旧サーバーでは同じプリペアドUPDATEが`ERR-02190`で拒否される場合があります。条件の形式とSDK APIは[TAGデータUPDATEのバインド](/dbms/reference/sql/syntax/dml-syntax/tag-data-update-syntax/#tag-data-update-predicate-bind)を参照してください。
- 8.7.0サーバーのBASE DISTANCE TAG統計ビューは、軸列を`*_DISTANCE`という名前と元の`DOUBLE`、`LONG`、`ULONG`型で提供します。従来の`*_TIME`名はエイリアスとして提供せず、既存テーブルもサーバー再起動後に新しいスキーマを使用します。BASE TIME TAGの`*_TIME DATETIME`スキーマは維持します。アプリケーションのSQLと結果マッピングは[TAG別統計ビュー](/dbms/tag-table-usage/query-analysis/#tag-stat-axis-schema)の変換表に従って変更してください。
- 8.7.0 Standard EditionではSELECT/JOIN計画の改善により、テーブルのスキャン順序とソートしていない結果の返却順序が旧バージョンと異なる場合があります。結果の順序が必要な場合は`ORDER BY`を使用し、アップグレード後は[SELECT/JOINオプティマイザー](/dbms/performance-tuning/performance-query-tuning/#select-join-optimizer)の手順に従って結果と実行計画を併せて確認してください。
- 8.7.0 JDBCドライバーは、複数ホストURLで接続段階のI/Oエラーが発生すると次のホストへの接続を試みます。旧ドライバーが最初のホストの一部のソケットエラーで接続を終了する環境では、8.7.0 JDBCドライバーに置き換え、[複数ホストへの接続](/dbms/development-tools-integration/jdbc/#jdbc-multi-host)のURLとタイムアウト設定を確認してください。
- Machbase DBMS 8.7.0は、固定長の数値ARRAYと選択列Appendをサポートします。9.0 の可変長と大きな ARRAY にはサーバーと SDK の両方で Native 4.0.5 以上が必要です。ARRAYを使用するアプリケーションはDBMS 8.7.0サーバーと対応機能を含むSDKビルドを併用し、Cluster Editionでは全ノードを一緒にアップグレードしてください。SQLとAPIの詳細は[数値ARRAY型](/dbms/reference/sql/types/array/)と[Sparse ARRAYと選択列Append API](/dbms/development-tools-integration/data-input-load-export/array-append/)を参照してください。
- ARRAY列は、Standard EditionのLOG、VOLATILE、LOOKUP、TRANSACTION、TAG METADATAとCluster EditionのLOGテーブルで`ADD COLUMN`と`DROP COLUMN`をサポートします。既存行へのDEFAULT適用のテーブル別の違いは[DDL構文](/dbms/reference/sql/syntax/ddl-syntax/#add-column)を確認してください。
- ARRAYの公開の位置指定は0始まりです。初期の1始まりのARRAY SQL、疎なオブジェクト、添字付きAppendターゲットを使用するコードでは、各位置を1減らしてください。保存済みARRAYデータと密なARRAYの要素順序は変わらないため、データ移行は不要です。
- サーバーとSDKのバージョンの組み合わせによる機能差は、[サーバーとSDKの互換性](../compatibility-xma-protocol/)を参照してください。

<a id="removed-features-870"></a>

### 8.7.0で削除された機能

{{< dbms_since "v8.5.0" >}} 8.5の設定と運用SQLについては、[8.5設定リファレンス](../../../../dbms-8.5/configuration/property/)と[8.5システム・セッションコマンド](../../../../dbms-8.5/sql-reference/sys-session-manage/)を参照してください。

Machbase 8.7.0では、次の機能とインターフェースを提供しません。削除された設定、SQL、C APIには
互換レイヤーがないため、アップグレード前に設定ファイル、運用SQL、アプリケーションを変更してください。

| 8.5の機能またはインターフェース | 8.7.0の状態 | ユーザーへの影響 | 移行方法 |
|--------------------------|------------|-------------|-----------|
| DB HTTP/REST（`/machbase`、`/machiot`、ポート5657） | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 従来のHTTPクエリとAppendリクエストは使用不可 | SQLCLI、ODBC、JDBC、Python、Go、Node.js、.NET SDKを使用 |
| WebAdmin/MWA、静的ClusterAdmin UI | {{< dbms_version_status "unsupported" "v8.7.0" >}} | Web UIと関連する起動スクリプトは使用不可 | サーバー・クラスターのコマンドラインツールを使用 |
| STREAM SQLとカタログ | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 登録済みSTREAMの実行と状態参照は不可 | Fluentdまたはアプリケーションのジョブで処理 |
| Result Cache | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 結果キャッシュの設定、状態参照、フラッシュコマンドは使用不可 | インデックス・ROLLUP・クエリ最適化、またはアプリケーションキャッシュを使用 |
| `machcli.h`と`MachCLI*()` | {{< dbms_version_status "unsupported" "v8.7.0" >}} | 従来のC/C++ソースとバイナリはそのまま使用不可 | Machbase SQLCLIまたはODBCへ移行 |

#### 8.5 インターフェースの使用手順

v8.5 のアーカイブには、[HTTP でのデータ照会](../../../../dbms-8.5/table-types/tag-tables/querying-data/)、
[HTTP でのデータ追加](../../../../dbms-8.5/table-types/tag-tables/inserting-data/)、
[STREAM クエリの作成と削除](../../../../dbms-8.5/advanced-features/create-delete/)の手順があります。
8.5 システムの Result Cache を調べるときは、[設定項目](../../../../dbms-8.5/configuration/property/#rs_cache_enable)と
[カタログビュー](../../../../dbms-8.5/configuration/virtual-table/#vrs_cache_list)を参照してください。

次の機能は名前が似ていますが、引き続きサポートします。

| 維持する機能 | 説明 |
|-----------|------|
| Machbase SQLCLI | `<machbase_sqlcli.h>`の`SQL*` API。ODBCとは別のAPI群です。 |
| ODBC、JDBC、言語別SDK | Python、Go、Node.js、.NETを含む対応ドライバーは引き続き使用できます。 |
| MachEngine API | 従来の`Mach*` APIを引き続き使用できます。 |
| PVO Cache | 実行計画オブジェクトを再利用するキャッシュで、削除されたResult Cacheとは異なります。 |
| Coordinator管理REST | データSQL RESTとは別の管理用APIです。Coordinatorの`/admin/`パスは引き続き使用できます。 |

#### アップグレード前の設定ファイルの整理

次のプロパティが8.7.0の`machbase.conf`に残っていると、不明なプロパティとして扱われ、
サーバーが起動しません。バイナリを置き換える前にすべて削除してください。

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

従来のSTREAM定義が必要な場合は、8.5サーバーを停止する前に`V$STREAMS`と関連SQLを別途記録します。
8.7.0では`SYS_STREAM_STMTS`、`V$STREAMS`、`V$HTTP_STATUS`、`V$RS_CACHE_LIST`、
`V$RS_CACHE_STAT`は登録されません。

アップグレード後、次の各クエリの結果が`0`であることを確認します。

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

### DDLの同時実行の互換性

Machbase 8.7.0では、EditionによってDDLの同時実行ポリシーが異なります。

| Edition | 8.7.0の動作 | `DDL_LOCK_TIMEOUT` |
|---------|------------|--------------------|
| Standard | 独立した異なるオブジェクトのDDLを同時に実行可能 | 提供。デフォルト値は`0`（NOWAIT） |
| Cluster | 従来のカタログ範囲のDDLポリシーを維持 | 提供しない |

Standard Editionで同じオブジェクトや直接関連するオブジェクトのDDLが競合すると、デフォルトでは
`ERR-02031: Resource busy (<object>)`が即座に返されます。旧バージョンの待機動作を前提とする
デプロイスクリプトには、アップグレード後に次のいずれかを明示的に適用します。

- デプロイ用セッションで`ALTER SESSION SET DDL_LOCK_TIMEOUT = seconds`を使用して待機時間に上限を設定します。
- `ERR-02031`に限り、回数を制限した再試行と待機間隔を適用します。
- 再試行前にオブジェクトの状態を確認し、`already exists`、権限エラー、構文エラーは再試行しません。

競合関係と設定方法の詳細は、[DDLの同時実行とロック](/dbms/reference/sql/syntax/ddl-syntax/#ddl-concurrency)を参照してください。

### バックアップファイルの互換性

| バックアップのバージョン | 8.7.0での復元 | 備考 |
|--------------|:-----------:|------|
| 8.5バックアップ | O | `MOUNT`または`machadmin -r`を使用 |
| 8.7.0バックアップ | O | |
| 8.4以前のバックアップ | △ | バージョンによって異なるためテストが必要 |
| ソート付きROLLUPを含む8.5.13以降・8.7.3以降のバックアップ | X | 8.7.3以降で復元（[ソート付きROLLUPの互換性](#ordered-rollup-compatibility-873)） |

<a id="ordered-rollup-compatibility-873"></a>

## 8.7.3のソート付きROLLUPの互換性

{{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}}

- 複合キーFIRST/LASTとソート付きEXTENSION ROLLUP（`EXTENSION ORDER BY`）は8.7.3から対応します。
  8.5では8.5.13から対応します。
- ソート付きROLLUPを含むDBやそのバックアップを8.7.2以前で開く、MOUNTする、または復元する運用は非対応です。
  同じメタバージョンの旧バイナリは検査を通過し、ソート付きオブジェクトを既存EXTとして解釈する可能性があります。
  戻す場合はソート付きROLLUP導入前のバックアップを復元します。
- 8.5.13でソート付きROLLUPを作成したDBは、8.7.3以降にアップグレードします。
- Cluster Editionでは、すべてのbroker・warehouseを同じ対応ビルドで構成します。

詳細は[旧バイナリとロールバック](/dbms/tag-rollup-usage/extension-rollup/#ordered-rollup-compatibility)を参照してください。

## 正式なアップグレード手順

実行順序、対応プラットフォーム、事前確認は[アップグレード](../../../installation-deployment-upgrade/upgrade/)を参照してください。
このページではSQL・サーバー・クライアントの互換性に関する事実のみを管理します。

## 9.0のCASTと文字コード変換

{{< dbms_version_status "changed" "v9.0.0" >}}

| 項目 | 9.0の動作と移行時の確認 |
|---|---|
| 有効UTF-8のVARCHAR/CHAR CAST | バイト長内の完全な文字境界まで保持。1文字も入らなければ実際の空結果 |
| BLOB/BINARYから文字CAST | HEXでなくUTF-8デコード。不正UTF-8とU+0000はエラー |
| 文字からBLOB/BINARY CAST | HEX入力の解釈は維持。文字のエンコードにはTEXT_TO_BLOB |
| CHAR | VARCHARの別名、空白パディングなし |
| CAST TEXT/CLOB/BLOB/JSON | 従来の32,767バイト出力上限 |
| BLOB_TO_TEXT / TEXT_TO_BLOB | charset必須。出力基準で最大64 MiB |
| 数値とDATETIME | epochナノ秒と-1のNULL予約値を維持 |

以前のHEX CASTを比較・保存していたアプリはSQLを修正してください。
非UTF-8入力にはBLOB_TO_TEXTで文字コードを明示します。小さい値のHEX文字列にはTO_HEXを使います。
全バイナリはドライバーのbinary/stream APIで受け取ります。
実際の空bindと結果にはprotocol 4.0.5対応のサーバー・ドライバーを使います。
SQLの空リテラルや従来の空文字bindのNULL規則を一括変更する機能ではありません。
Clusterは対応する同じ版のノードで構成します。
[CAST](../../sql/functions/functions-full/#cast)と[文字コード関数](../../sql/functions/functions-full/#blob_to_text)を参照してください。

<a id="retention-start-at-compatibility"></a>

## 9.0のRetention初回実行時刻

{{< dbms_since "v9.0.0" >}}

テーブル別のADD RETENTIONへSTART ATを指定し、基準と次回予定を永続化します。
予定を保存するメタデータの更新が必要で、更新後のDBを未対応の旧エンジンでは実行できません。
事前に元のバックアップ、対応する移行・復元経路を確認してください。
既存ジョブはSTART_TIME/NEXT_RUN_TIMEがNULLの従来方式を維持し、任意の開始時刻を付けません。
新規でもSTART AT省略時は従来の初回待機、繰り返し、再試行です。

Clusterは構文・メタ・予定伝播に対応する同じ版で構成します。
物理復元は予定を保ち、過ぎた回を1回実行して元の周期へ戻ります。
MOUNT時のメタ互換検査とworker非実行、従来の論理RESTORE制約も維持します。
[構文](../../sql/syntax/retention-syntax/#retention-start-at-syntax)と
[保持ポリシー運用](../../../operations-configuration-recovery/policy-data-retention/#retention-start-at)を参照してください。

不完全な予定メタや基準と予定の不一致はロードエラーとし、従来方式へ黙って切り替えません。
原因を解消し、対応する同じエンジンで再試行します。
内部メタ列を直接変更したり、旧版エンジンで開いて復旧したりしないでください。

## DBMS 9.0の物理データとARRAY互換性 {#dbms-90-array-meta}

{{< dbms_version_status "changed" "v9.0.0" >}}

| 系列 | プロトコル | Standard META | Cluster META |
|---|---|---|---|
| 8.5 / 8.5-cl | 4.0.2 | 14.0 | 14.0 |
| 8.7 | 4.0.4 | 17.0 | 17.0 |
| 9.0 | 4.0.5 | 19.0 | 18.0 |

起動、バックアップMOUNT、物理RESTOREにはMETAのmajor/minor両方の一致が必要です。
8.7の物理データ・バックアップは9.0で不一致として拒否します。
論理エクスポートと再ロードを計画し、専用環境で検証してください。同じMETAの小さいdense ARRAYは読めます。
9.0では既存TYPE[N]列にも0〜N要素を保存できます。
正確にN要素が必要なアプリは保存前に長さを検査してください。
ARRAY_LENGTHのINTEGER固定の結果バインドやスキーマ検査はLONGへ変更します。

ストレージ形式が変わる場合は、META番号とは別に[論理エクスポートと再ロードの手順](../../../installation-deployment-upgrade/upgrade/#storage-format-migration)に従ってください。

## 9.0.0以降でサポートされない機能 {#removed-features-900}

8.5から直接移行する場合は[8.7.0以降の非対応項目](#removed-features-870)も確認してください。

| 旧インターフェース | サポート状況 | 移行方法 |
| --- | --- | --- |
| Collector (`machcollector`, `machcollectord`, `machcollectoradmin`, `machregex`) | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 旧サーバーで収集元、解析規則、宛先を記録し、アプリケーションまたは対応ローダーに移行します。 |
| `SYS_COLLECTORS`, `SYS_COLLECTORMANAGERS` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 切り替え前に定義を保存し、このカタログを参照する監視SQLを修正します。 |
| `META_SYNCHRONOUS`, `META_JOURNAL_MODE`, `SQLITE_TRACE_FAILURE`, `SQLITE_LONG_TERM_INTERVAL` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 新しい設定ファイルから旧メタデータとSQLiteの設定を取り除きます。 |
| `TRANSACTION_BUSY_TIMEOUT_MS`, `TRANSACTION_SYNCHRONOUS`, `TRANSACTION_JOURNAL_MODE` | {{< dbms_version_status "unsupported" "v9.0.0" >}} | 8.7の設定を取り除き、TRANSACTION_BUSY_TIMEOUT_MSを使うALTER SESSIONとV$SESSION照会を修正します。 |

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5と8.7の`COLLECTOR_TIMEOUT_SEC`はCollectorのタイムアウト（既定30秒）を設定しました。9.0でも設定ファイルの互換性のためキーを受け付け、`V$PROPERTY`に表示しますが、値は使用しません。

9.0の`QUERY_TIMEOUT`はDMLのロック待ちを含むクエリ実行時間を制限します。Standard EditionのDDL待機には`DDL_LOCK_TIMEOUT`を使います。どちらも秒単位なので、旧設定のミリ秒値をそのまま転記しないでください。

[9.0.0以降でサポートされないプロパティ](../../configuration/configuration/#removed-properties-900) · [9.0.0のカタログ変更](../../system-catalog/virtual/#removed-catalogs-900)

## 9.0 Standard のロード互換性 {#load-compatibility}

既存の位置順 INSERT SELECT と COPY TO FILE は引き続き利用できます。
[VALIDATE](../../sql/syntax/validate/)、BY NAME、ON ERROR IGNORE は任意です。
長さ 0 の値は[新しい TRANSACTION テーブル](../../../rdb-table-usage/table-structure-schema/#empty-values)で保持します。
アップグレードで既存の保存形式は変わりません。
