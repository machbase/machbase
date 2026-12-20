---
type: dbms
title: READ の権限とリモートファイルの運用
weight: 100
toc: true
description: ローカルとリモートのファイルを読むアカウントと権限、一時ディスク領域、実行計画内のファイル統計を確認します。
nextstep: files/read/troubleshooting
aliases:
  - /dbms/dfq/operations/
  - /dbms-9.0/dfq/operations/
---

{{< dbms_since "v9.0.0" >}}

DB サーバーが読み取れるパスでも、現在のユーザーの DB 権限によってはクエリが拒否されます。入力場所と操作の目的に合わせて権限を確認してください。

| ユーザーの操作 | DB で確認する権限 | サーバー側の確認 |
|---|---|---|
| ローカルファイルまたは `file://` の読み込み | [READ ON DIRECTORY](#directory-privileges) | サーバー実行アカウントのファイル読み取り権限 |
| `@所有者.名前/パス` の照会 | [READ ON STAGE](/ja/dbms/files/stage/privileges/#actions) | 所有者、有効状態、ファイルへのアクセス |
| HTTP、FTP、S3 での読み込み | [READ ON ENDPOINT](#endpoint-read-permissions) | 接続先アドレスと[認証設定](#remote-read-auth) |
| VIEW 内の READ | VIEW を照会するユーザーの SELECT 権限と元データの READ 権限 | 実行時に元データが存在し、アクセス可能か |
| 複数の URI の一括読み込み | [すべての接続先](#list-privileges) | 各ファイルの権限と有効期限 |
| 格納の可否だけを検査 | [READ と格納先の INSERT](#load-access) | テーブルの所有者、名前、読み込み場所 |
| 結果をファイルに出力 | 元データの照会と[直接指定の COPY またはステージの WRITE](/ja/dbms/files/export/operations/) | 保存先の書き込み権限と空き容量 |

`LIMIT` で戻り行数を減らしても、元データの確認に必要な転送量や一時領域がそれに比例して減るわけではありません。リモートファイルなら[ダウンロードと一時領域](#remote-read-spool)、大きなカメラデータなら[バイナリのサイズ](#binary-size)も確認してください。

## ディレクトリ権限 {#directory-privileges}

SYS が既存ユーザー `analyst` にディレクトリ権限を付与します。ディレクトリはサーバー上の絶対パスで指定します。次の 1 文目は権限を付与し、**2 文目は取り消します**。
ユーザーにファイルを読み取らせる場合は 1 文目だけを実行します。

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

指定したディレクトリとその配下の通常ファイルが許可されます。明示した READ、引用符付きの FROM、raw、inspect に同じ範囲を適用します。
OS の読み取り権限も必要です。複数ファイルや glob ではファイルごとに確認します。REVOKE は次の実行と新たなファイルのオープンから適用され、すでに開いたカーソルは従来どおり終了します。

承認済みのパスにはシンボリックリンクや途中の親ディレクトリへの移動を使わないでください。Windows ではドライブ文字付きのローカル絶対パスを使います。
UNC、デバイスパス、ジャンクション、再解析ポイントなど安全に許可できないパスは拒否されます。相対パスはサーバーの作業ディレクトリが基準です。ファイルの存在確認だけでも権限が必要です。

## ファイルの変更と整合性 {#file-changes-and-consistency}

ファイルが定期的に置き換わる場合、同じ SQL でも結果の内容が変わることがあります。

| 必要な整合性 | 選択する方法 | 注意点 |
|---|---|---|
| 現在のファイルを通常どおり照会 | 既定の `best_effort` | 実行中に元データ全体は固定されない |
| 1 回のクエリで内容を固定 | 対応する入力で `source.consistency=strong` を指定 | コピー、検査、一時領域が必要 |
| 受け取った元ファイルと一致するか照合 | [SHA-256 の確認](/ja/dbms/files/read/remote-read/file-http/#query-scope-and-source-verification) | 期待したハッシュと異なれば `SOURCE_CHANGED` |

ソースのリビジョンやマッピングのトークンと、構造を示すスキーマ ID は異なります。再取得時に SOURCE_CHANGED や MAPPING_CHANGED が返ったら、古いトークンを別の設定で使い回さず再探索します。
SQL 入力にはファイルのスナップショットオプションを付けません。

## 並列処理、メモリ、一時ディスク {#parallelism-memory-and-temporary-disk-space}

| 確認項目 | 適用範囲 |
|---|---|
| `parallel`, `threads` | CSV と TSV、JSON と JSONL は形式別の並列処理規則に従います。`CPU_COUNT` と実際のワーカー数を確認します。 |
| 同期読み込み | Parquet、NumPy、MCAP、HDF5、LeRobot には CSV のワーカー数の規則をそのまま適用できません。 |
| `MAX_QPX_MEM` | SQL 作業メモリのほかに、レコードサイズ、展開、一時保存、メタデータの形式別の上限も適用されます。 |

一部の処理では利用可能なメモリが不足すると一時ディスクを使います。内部デコーダーの総メモリ使用量は `MAX_QPX_MEM` の値と異なる場合があります。
エラーやディスク不足で中断したときは、一部の行しか返っていない可能性があります。

## キャンセルと計測 {#cancellation-and-measurement}

時間制限は `QUERY_TIMEOUT` で設定します。中断するときは `SQLCancel` または管理用接続からのセッションキャンセルを使い、開いているカーソルを閉じます。
一部の行しか届いていなければ最終結果として使わないでください。

`EXPLAIN FULL` はクエリを実際に実行します。ファイル構造の推定、クエリの実行、クライアントでの全行の受信とデコードは別々の段階です。単純な件数集計とファイルの内容全体を転送する処理の負荷も区別してください。

LIMIT で読み込みに成功してもファイル全体の検査は完了していません。圧縮チャンクの破損は、そのチャンクを読むときに初めて見つかることがあります。LeRobot のメディア一覧では動画の存在、内容、時刻の整合性をすべて確認できるわけではありません。

## CSV/TSV の並列処理と実行統計 {#csv-tsv-parallelism-and-execution-statistics}

`threads` は同時に投入できるタスク数の上限です。範囲は 1～32、既定値は `min(4, CPU_COUNT)` です。CPU_COUNT が既定の 1 なら auto でも逐次実行になり、threads=1 も逐次実行です。
auto は入力サイズと実測圧縮率を使って、デコード対象の入力が推定または実測で 8 MiB 以上になると並列処理を開始します。true は小さな入力でも並列処理を要求しますが、実際にワーカーが使われる保証はありません。

```sql
EXPLAIN FULL SELECT id,label FROM READ('/srv/dfq/sensor.csv',
 'parallel=auto','threads=4','type.label=TEXT') ORDER BY label LIMIT 3;
```

CSV_PARALLEL の requested、effective、used、worker_rows、auto_decision を確認します。小さなサンプルでは逐次実行が正常です。
workers は実行時に使用したワーカーの実数なので threads と異なる場合があります。decoded_bytes は UTF-8 にデコードした後の論理バイト数で、物理ディスクの I/O とは異なります。

TEXT_TOPN は K=LIMIT+OFFSET、seen、stored、peak_rows、peak_bytes、transitions を表示します。
候補のメモリが足りなければ一時ディスクのソートに移行します。小さな LIMIT でも全入力の読み取りと式の検査がなくなるわけではありません。GROUP_CONCAT の 32 KiB 上限は維持します。

## EXPLAIN FULL の READ 実行統計 {#read-counters-in-explain-full}

- `READ_SCAN` はリーダーが走査で返した行を数えます。`row=` で選択する前に走査した行も含みます。選択した行の位置を読み直して値を組み立てるときは行数が増えません。
- `READ_INPUT.source_bytes` は DATA 実行中にソースインターフェースが返したバイト数です。`decoded_bytes` は CSV と JSON の変換入力、NPY と NPZ の NPY デコーダー入力、MCAP のデコードしたメッセージ入力を数えます。HDF5 と Parquet ではデコーダーが渡した数値、文字列、バイナリの論理バイト数を集計します。LeRobot はステップの Parquet ファイルのカウンターを合算します。
- `READ_ARRAY` は SQL の結果に渡した native ARRAY のペイロードを記録します。

### source_bytes がファイルサイズを超える場合 {#source-bytes}

[メッセージ件数の実習](/ja/dbms/files/read/formats/mcap/#count-messages)で使う `frame.mcap` は 811,715 バイトです。
次の文はクエリを実行して統計を表示します。

```sql
EXPLAIN FULL SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);
```

既定の実行計画で `READ_SCAN` と `READ_INPUT` を確認します。

```text
READ_SCAN rows=201
READ_INPUT source_bytes=2555244 decoded_bytes=801612
```

Linux x86-64 の Machbase 9.0 Standard Edition で同じファイルを照会する例です。`READ` の最後のオプションだけを変更して比較します。

| 設定 | メッセージ数 | `source_bytes` | `decoded_bytes` |
|---|---:|---:|---:|
| 省略 | 201 | 2,555,244 | 801,612 |
| `decode=auto` | 201 | 2,555,244 | 801,612 |
| `decode=none` | 201 | 2,509,934 | 0 |

`source_bytes` は実行中に入力層が返したバイトの累計です。同じ範囲を再度読むとその分が加算されます。MCAP はチャンクの CRC を検査し、インデックスの位置や時刻を原本と照合します。
整合性検査を維持しながら、読み取り済みのメッセージヘッダーを再利用できます。

`decoded_bytes` はデコード処理に渡されたメッセージのバイト数です。配列を TEXT に変換する処理が減っても入力バイト数は同じ場合があります。`decode=none` で 0 なら、ペイロードの解析を省略したことを示します。

値はバージョンや読み取り経路で変わります。実行時間は別に測定し、ディスク読み取り量は OS 統計、[HTTP 転送量](/ja/dbms/files/read/remote-read/file-http/#mcap-transfer)はサーバーログで確認します。

[04-explain.sql](/assets/dbms-9.0/dfq/mcap-count/04-explain.sql)

## BINARY のサイズとメモリを確認する {#binary-size}

READ が返す BINARY の 1 値の上限は 64 MiB（67,108,864 バイト）です。リーダーのレコードサイズや作業メモリの上限に先に達する場合があります。
実際のサイズは `LENGTH` または SDK が受け取ったバイト数で確認します。

```sql
SELECT LENGTH(image) AS bytes
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);
```

[実習ファイル](/ja/dbms/files/read/#binary-lab)の 2 行は 10,016 バイトと 2,672 バイトです。`LIMIT` は行数を制限します。
大きな 1 値を分割する場合は該当形式の [RAW 表現](/ja/dbms/files/read/extract/#binary-or-raw)を確認し、複数行は[ストリーミング](/ja/dbms/files/read/clients/#stream)で処理します。

## リモート ENDPOINT 読み取り権限 {#endpoint-read-permissions}

ローカルパスと `file://` にはディレクトリ権限を適用します。リモートアクセスでは SYS が現在のデータベースの既存ユーザーに**実際の接続先と認証情報の取得元**の組み合わせを許可します。
VIEW 経由でも実行ユーザーの権限を確認し、VIEW 自体の SELECT 権限も必要です。

| 認証句 | 実際の要求に使う認証 |
|---|---|
| 省略 | 公開 HTTP(S)、匿名 S3 と FTP(S)、署名付き HTTPS URL、TFTP |
| `PROFILE 'production'` | AWS 共有ファイルの該当プロファイルのキー |
| `USING ENVIRONMENT` | サーバーの AWS 認証情報の環境変数 |
| `USING NETRC` | サーバーの .netrc ファイルの FTP と FTPS アカウント |

アカウントやビューの作成、権限変更は[専用の実習環境](/ja/dbms/files/read/remote-read/#setup)だけで行います。
アカウント `DFQ_REMOTE_LAB` またはビュー名 `DFQ_REMOTE_LAB_VIEW` がすでに使われていたら、別の実習用 DB を用意してください。
実習サービスが生成する `/tmp/dfq-read-lab/sql/grant.sql` は、ディレクトリ、公開 HTTP、同じ S3 アドレスの 2 種類の認証情報の取得元、FTPS アカウント、VIEW の SELECT 権限をそれぞれ設定します。
以下は本書の実習ポートを使ったリモート権限の設定部分です。

```sql
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' PROFILE 'dfq-lab' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' USING ENVIRONMENT TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'ftps://127.0.0.1:18990' USING NETRC TO DFQ_REMOTE_LAB;
```

- スキーム、ホスト、有効ポートを正規化して比較します。`https://files.example`と `https://files.example:443`は同じ対象です。パスやホストパターンで権限を分けません。
- `s3://` には変換後の実際の HTTP(S) アドレスを使います。virtual 方式ではバケット名を含むホストが、path 方式ではエンドポイントのホストが権限の対象です。SQL でアドレスを上書きしたら、変更先に合わせて権限を付与してください。
- 接続設定を `AWS_PROFILE` から読み込む場合でも、キーを環境変数から取得するなら `USING ENVIRONMENT` の権限が必要です。実際の認証情報の取得元に合わせて権限を付与してください。
- リモートリクエストの前とリダイレクト先ごとに権限を確認します。認証情報または署名付き URL を使うリクエストは別の接続先にリダイレクトできません。HTTPS から HTTP への切り替えも拒否されます。
- `REVOKE` は次の実行時に適用されます。準備済みの SQL を再実行するときも権限を再確認します。

両方のアドレスへの権限をまとめて試す場合は、次の節の `multi-analyst.sql` まで実行してから以下の権限を取り消してください。

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

まず `analyst.sql` で一般ユーザーの取得結果を確認します。権限を取り消した後に同じ VIEW を照会すると `ACCESS_DENIED` になります。
構文は [ENDPOINT READ 権限](/ja/dbms/sql/syntax/user-auth-syntax/#read-on-endpoint)を参照してください。

### 2 番目のファイルの権限を確認する {#list-privileges}

ローカルの各ファイルにはディレクトリ権限と OS 権限、リモートの各アドレスには接続先と認証方式に対応した権限が必要です。先頭ホストの権限だけでは別の接続先は読めません。

[実習環境](/ja/dbms/files/read/remote-read/#multi-lab)で管理者が `grant.sql` を 1 回実行した後、`DFQ_REMOTE_LAB` で `multi-analyst.sql` を実行します。
前の節でアカウントを作成済みなら再作成しないでください。両方のアドレスに権限があれば結果は 4 です。

```sql
SELECT COUNT(*) AS n
FROM READ(
    'http://127.0.0.1:18081/multi-1.csv',
    'http://127.0.0.1:18080/multi-2.csv',
    'header=true'
);
```

SYS で `revoke-http.sql` を実行して 2 番目のアドレスへの権限を取り消すと、同じユーザーの次の実行は ACCESS_DENIED で失敗します。
準備済みの SQL も実行時に権限を再確認します。実習後は SYS で `cleanup.sql` を実行します。

1 文で指定できるリモートファイルは最大 4,096 で、強い整合性を指定した入力集合は最大 256 です。リーダー固有の上限がより小さい場合はそちらが適用されます。
ファイルが変わる可能性のある準備済みの文は、再実行時にソースと権限を確認してください。強い整合性で変更を検出した場合や転送がキャンセルされた場合は、途中の結果を全体の結果として使わないでください。
[転送と一時領域](#remote-read-spool)も確認します。

## TLS とアカウントファイル {#remote-read-auth}

| サーバー設定 | 役割 |
|---|---|
| `READ_REMOTE_CA_FILE` | TLS のサーバー証明書を検証する PEM CA バンドルのパス |
| `READ_REMOTE_NETRC_FILE` | FTP と FTPS のホスト別アカウント情報を参照するサーバー上のファイルパス |

CA 省略時は Linux で`/etc/ssl/certs/ca-certificates.crt`、macOS で`/etc/ssl/cert.pem`、Windows で`MACHBASE_HOME/conf/read-remote-ca.pem`を使います。
HTTPS、HTTPS S3、明示的 FTP TLS、FTPS は信頼チェーンとホスト名を検証します。

管理者が .netrc ファイルに接続先ホストの `machine` エントリを登録します。

```text
machine archive.example
    login read-service
    password <FTP_PASSWORD>
```

ファイルの権限はサーバーの実行アカウントが読み取れる範囲に制限します。ファイルの指定がない場合や一致するホストの項目がない場合は匿名 FTP(S) を使います。
ファイルを読み取れない場合や一致した項目のアカウント情報が不完全な場合はエラーになります。`default` でほかのホストのアカウントを代用することはありません。
URL の `user:password@` や READ オプションに認証情報を直接書かないでください。

SYS は READ の呼び出しで `source.tls.ca_file` と `source.ftp.netrc_file` を指定し、その呼び出しに使うサーバー上のファイルを選べます。
省略時はサーバーの設定を使います。一般ユーザーは呼び出しごとにサーバーのファイルパスを指定できず、VIEW 経由でも同じ制限が適用されます。[FTP の TLS オプション](/ja/dbms/files/read/remote-read/ftp-tftp/)を参照してください。

## リモートダウンロードと一時領域 {#remote-read-spool}

HTTP(S) や S3 で必要な範囲から取得するには、リモートサービスが有効な Range 応答と強い ETag を返す必要があります。[同じ SQL での範囲要求と全体応答の比較](/ja/dbms/files/read/remote-read/ranges/)で、最初のリクエストと最初の応答を区別できます。

下表の CSV、JSONL、MCAP の条件は単一のリモートファイルに対する通常のデータクエリに適用します。複数のファイルを読む場合は[リストの制約](/ja/dbms/files/read/multiple-files/)も確認してください。

| 単一ファイル | 先に一部の範囲だけを読み込める条件 |
|---|---|
| CSV | `auto_detect=false` を指定し、ヘッダー、区切り文字、列型をファイルに合わせる |
| JSONL | `sample_size` に正の値を指定 |
| MCAP | トピックを選択して `remote_range=true` を指定 |
| Parquet | ファイル末尾の構造情報とクエリに必要な列の位置を確認できる場合 |

### Parquet の列検証と読み取り範囲 {#parquet-column-checks}

Parquet ではファイル末尾のメタデータを読み、行グループと列の位置を特定します。適用可能な時刻条件は Parquet 統計で行グループを絞り込みます。
統計がなければ該当グループを読み込んで SQL 条件を評価します。同じクエリの実行中にオブジェクトのバージョンが変わると `SOURCE_CHANGED` を返します。

既定の `validate_columns=all` はアクセスした行のすべての native 列を検証します。リモートの Parquet を native で読むときに `validate_columns=projected` を指定すると、出力、フィルター、結合に必要な列の値を検証します。
実際の転送には隣接する列やメタデータも含まれることがあります。読み込まなかった列の値のエラーは検査対象外です。

小さな Parquet ファイルでも列や行グループが多いと、複数回の Range GET が必要です。リクエストごとに遅延が生じるため、転送量が同程度でも所要時間は変わります。
全列を連続して読む場合、サーバーは隣接範囲を先読みしてリクエスト数を減らします。そのため LIMIT で早く終了すると、返された行に必要な量を超えて転送されることがあります。
同じ行グループの近接する列範囲はまとめて要求し、離れた範囲は最大 4 つまで同時に要求できます。小さな `LIMIT` で最初の行グループ内に結果が収まっても、列チャンクや行グループが大きければ、戻り行よりはるかに多くのバイトを読み込むことがあります。
複数の S3 オブジェクトを読む場合は接続やファイルのメタデータを再利用できますが、開き直すたびにアクセス権とバージョンを確認します。

### ファイル全体を取得する場合 {#full-download}

内容を固定する必要があれば `source.consistency=strong` を使います。全体の転送と一時領域が必要です。

Range 非対応の場合や強い ETag がない場合はファイル全体をダウンロードします。自動検出を有効にした CSV、全行で構造を推定する JSONL、既定の MCAP クエリ、物理 RAW、SHA-256 による整合性検証を要求したクエリも全体を取得します。
部分応答の範囲が不正な場合や読み込み中に元データが変わった場合はエラーです。ファイル全体は `DBS_PATH` 配下の非公開の一時ファイルに保存します。
既定の場所は `MACHBASE_HOME/dbs` です。

`READ_REMOTE_MAX_SPOOL_BYTES` の既定値は **1 TB**（1,000,000,000,000 バイト）です。同じ SQL 文のリモートファイル、ネストした SQL ソース、ほかの READ の一時保存を合算します。
一時ファイルを作成または書き込みできなければ `IO_ERROR`、上限を超えると `LIMIT_EXCEEDED` です。クエリの終了、エラー、キャンセル、切断時にファイルと予約領域が解放されます。

| 実行方式 | ダウンロードしたファイルの保持期間 |
|---|---|
| `machsql -f` の通常の SELECT のように 1 回のリクエストで準備と実行 | 同じ READ の準備時に取得したファイルを実行時に引き継ぎます。 |
| PREPARE と EXECUTE を分離 | 準備時にスキーマを確認してファイルを閉じ、実行のたびに現在の権限と認証情報で元データを取得 |

`source.consistency=strong` または `source.expected_revision=sha256:...` を指定すると、受信した元のバイト列の SHA-256 を計算します。
ハッシュが異なれば `SOURCE_CHANGED` になります。既定の best_effort の一時ファイルでは SHA-256 のリビジョンを公開しません。
実行時にキーを読み直すので、新しい認証情報は次回の実行から適用される場合があります。環境変数を変更する場合はサーバープロセスに新しい値が渡るようにしてください。

転送中の SQL を中止するには、別の SYS セッションで `V$SESSION.ID` を確認し、`ALTER SYSTEM CANCEL SESSION <SID>` を実行します。
SQLCLI でのキャンセルや切断でも転送が中止され、一時領域が解放されます。中断したファイルはリーダーに渡しません。[リモート READ のエラー対処](/ja/dbms/files/read/troubleshooting/#remote-read-errors)を参照してください。

### 転送量を確認する {#remote-parquet-io}

{{< dbms_since "v9.0.0" >}}

以下の公開 S3 の例は AWS 認証情報なしで実行できます。一般 DB ユーザーには匿名リクエスト用の ENDPOINT 権限が必要です。`EXPLAIN FULL` はクエリを実行します。

```sql
EXPLAIN FULL
SELECT VendorID
FROM READ(
    's3://athena-examples-us-east-1/notebooks/yellow_tripdata_2016-01.parquet',
    'format=parquet', 'source.s3.region=us-east-1',
    'source.s3.auth=anonymous', 'validate_columns=projected'
)
LIMIT 5;
```

`PARQUET_IO` で次のフィールドを確認します。実際の行は `EXPLAIN FULL` を外して照会してください。転送量はファイル構造、選択列、条件によって変わります。

| フィールド | 意味 |
|---|---|
| list_requests | S3 オブジェクト一覧の要求数 |
| selected_files | 選択したファイル数 |
| row_groups | 実際に読み込んだ行グループ数 |
| transferred_bytes | リモートから転送したバイト数 |

<a id="dfe--copy"></a>

## ファイルの出力権限と一時領域 {#export-privileges-and-temporary-space}

入力の `READ` と出力の権限を別々に確認します。出力先を直接指定する場合は `COPY`、ステージ名を使う場合は `WRITE` が必要です。テーブルやビューをエクスポートするには SELECT 権限も必要です。準備済みの文でも実行のたびに権限を確認します。

ファイル変換時は[入力用の一時領域](#remote-read-spool)に NPY、NPZ、HDF5 の作業ファイルと HTTPS 出力が一緒に含まれることがあります。
[エクスポート権限と一時領域](/ja/dbms/files/export/operations/)を確認してください。

## ファイル検証とロードの権限 {#load-access}

`VALIDATE COPY` にもファイル読み取り権限と対象の INSERT 権限が必要です。既存の LOADER と SYS 所有の ZZ_MAP の例です。管理者は必要なディレクトリとテーブルだけを許可します。

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO LOADER;
GRANT INSERT ON SYS.ZZ_MAP TO LOADER;
```

他の所有者のテーブルは `SYS.ZZ_MAP` と指定します。READ 権限を取り消すと検証とロードの両方が失敗します。COPY TO の出力権限は別です。
