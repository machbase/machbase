---
type: docs
title: '12.10 権限と運用'
weight: 100
toc: true
aliases:
  - /dbms-9.0/dfq/operations/
---

{{< dbms_since "v9.0.0" >}}

ローカルファイルの照会にはDBとサーバーOSの権限が必要です。リモート照会は実際の接続先と
認証情報の取得元に対する権限を使います。VIEWのREAD権限は実行ユーザーで検査します。

## ディレクトリ権限

SYSが既存の絶対ディレクトリに権限を与えます。analystは既存ユーザーの例です。

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

対象ディレクトリと配下の通常ファイルを許可します。明示READ、引用したFROM、raw、
inspectに同じ境界を適用します。OS読み取り権限も必要です。複数ファイルやglobでは
各ファイルを検査します。REVOKEは次の実行・新しいopenから適用し、開いているcursorは
従来の寿命に従って終了します。

承認パスにシンボリックリンクや途中の親ディレクトリ移動を使わないでください。
Windowsはドライブ付きのローカル絶対パスを使い、UNC、デバイスパス、junction/reparse point
など、安全に承認できないパスは許可しません。相対パスはサーバーの作業ディレクトリ基準です。
ファイルの存在確認を目的とする権限のない照会も許可しません。

## ファイル変更と一貫性

best_effortは、実行中のファイル全体を不変snapshotとして保証するものではありません。
固定内容が必要なら対応するsource.consistency=strongを使います。大きなsourceや
複数sourceにはコピー、検査、一時領域のコストがあるため、必要範囲とreader上限を確認します。

原本revision・mapping tokenと構造のschema IDは異なります。再照会でSOURCE_CHANGEDや
MAPPING_CHANGEDが出たら、古いtokenを別設定で再利用せず再探索します。
SQL入力にはファイルsnapshotオプションを付けません。

## 並列処理、メモリ、一時ディスク

CSV/TSV・JSON/JSONLのparallel=auto/true/falseとthreads上限はreaderごとに適用されます。
CPU_COUNTと実効ワーカー数を確認し、autoが常に速いとは考えないでください。
Parquet、NumPy、MCAP、HDF5、LeRobotの同期実行を同じ並列規則と解釈しないでください。

MAX_QPX_MEM、SQL結果の型上限、readerごとのレコード、展開、spool、metadata予算を
合わせて適用します。対応する演算はメモリ不足で一時ディスクに移行できますが、
全decoder内部heapに同じhard capを保証するものではありません。エラーや容量不足で
切れた結果を正常終了として扱わないでください。

## キャンセルと計測

QUERY_TIMEOUT、SQLCancel、管理接続からのセッションキャンセルを使い、開いたcursorを
片付けます。中止された要求の一部行を完全な結果として使わないでください。
EXPLAIN FULLは実際にクエリを実行します。prepare、推論、実行、全件fetch、
デコード、後処理の時間を分け、単純集計と原文全体の転送を同列に比較しないでください。

LIMIT成功はファイル全体の検査成功ではありません。圧縮chunkの破損は該当chunkを読む際に
見つかる場合があります。LeRobotのメディア一覧は、映像の存在、内容、時刻整合性の
すべてを検証するものではありません。

## CSV/TSVの並列処理と実行統計

threadsは同時投入する作業の上限1〜32で、既定はmin(4,CPU_COUNT)です。
CPU_COUNT既定値1ではautoも逐次実行となり、threads=1も逐次です。autoは入力サイズと
実測圧縮率を使い、デコード入力が8 MiB以上と推定または観測されると並列処理を開始します。
trueは小さな入力にも並列経路を要求しますが、実際のワーカー使用を保証しません。

```sql
EXPLAIN FULL SELECT id,label FROM READ('/srv/dfq/sensor.csv',
 'parallel=auto','threads=4','type.label=TEXT') ORDER BY label LIMIT 3;
```

CSV_PARALLELのrequested、effective、used、worker_rows、auto_decisionを確認します。
小さなサンプルでは逐次実行が正常です。workersは実行中に使った固有ワーカー数なので、
threadsとは異なる場合があります。decoded_bytesはUTF-8変換後の論理バイト数です。

TEXT_TOPNはK=LIMIT+OFFSET、seen、stored、peak_rows、peak_bytes、transitionsを表示します。
候補のメモリが足りなければ一時ディスクのソートに移行します。小さなLIMITでも全入力の
読み取りと式の検査がなくなるわけではありません。GROUP_CONCATの32 KiB上限は維持します。

## EXPLAIN FULLのREAD実行カウンター

- `READ_SCAN`はreaderが走査で返した行を数えます。`row=`の選択前に走査した行も含みます。
  選択行の位置を読み直して値を作る処理では行数を増やしません。
- `READ_INPUT.source_bytes`はDATA実行中にsourceインターフェースが返したバイトです。
  `decoded_bytes`はCSV・JSONの変換入力、NPY・NPZのNPY decoder入力、MCAPの
  デコード済みメッセージ入力を数えます。HDF5・Parquetはdecoderが渡した数値、
  文字列、バイナリの論理バイトを数え、LeRobotは段階Parquetファイルの値を合算します。
- `READ_ARRAY`はSQL結果に渡したnative ARRAY payloadを記録します。

### source_bytes がファイルサイズを超える場合 {#source-bytes}

[メッセージ件数の実習](../formats/mcap/#count-messages)で使う `frame.mcap` は 811,715 バイトです。次の文はクエリを実行して統計を表示します。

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

Linux x86-64 の Machbase 9.0 Standard Edition で同じファイルを読み、`READ` の最後の `decode` オプションだけを変えた例です。

| 設定 | メッセージ数 | `source_bytes` | `decoded_bytes` |
|---|---:|---:|---:|
| 省略 | 201 | 2,555,244 | 801,612 |
| `decode=auto` | 201 | 2,555,244 | 801,612 |
| `decode=none` | 201 | 2,509,934 | 0 |

`source_bytes` は実行中に入力層が返したバイトの累計です。同じ範囲を再度読むとその分が加算されます。MCAP はチャンクの CRC
を検査し、インデックスの位置や時刻を原本と照合します。整合性検査を維持しながら、読み取り済みのメッセージヘッダーを再利用できます。

`decoded_bytes` はデコーダーに渡したメッセージのバイト数です。配列の TEXT 変換を省いても入力バイト数は変わらない場合があります。`decode=none` の 0
は本文のデコードを省略したことを示します。

値はバージョンや読み取り経路で変わります。実行時間は別に測定し、ディスク読み取り量は OS
統計、[HTTP 転送量](../remote-read/file-http/#mcap-transfer)はサーバーログで確認します。

[04-explain.sql](/assets/dbms-9.0/dfq/mcap-count/04-explain.sql)

## BINARY のサイズとメモリを確認する {#binary-size}

READ で返す BINARY は1値あたり最大 64 MiB（67,108,864 バイト）です。リーダーのレコード上限やメモリ制限が先に適用される場合があります。実際のバイト数は `LENGTH`
または SDK で確認します。

```sql
SELECT LENGTH(image) AS bytes
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);
```

[実習](../#binary-lab)の2行は 10,016 バイトと 2,672 バイトです。`LIMIT` は行数を制限します。大きな値を分割する場合は
[RAW 表現](../extract/#binary-or-raw)を確認し、複数行は[ストリーミング](../clients/#save-images)で処理します。

## リモートENDPOINT読み取り権限 {#endpoint-read-permissions}

ローカルパスと`file://`にはディレクトリ権限を適用します。リモート要求ではSYSが、
現在のデータベースの既存ユーザーに、**実際の接続先と認証元**の組み合わせを許可します。
VIEW経由でも実行ユーザーの権限を確認し、VIEW自体のSELECTも必要です。

| 認証句 | 実際の要求に使う認証 |
|---|---|
| 省略 | 公開HTTP(S)、匿名S3・FTP(S)、事前署名HTTPS URL、TFTP |
| `PROFILE 'production'` | 指定AWS共有ファイルプロファイルのキー |
| `USING ENVIRONMENT` | サーバーのAWS認証情報の環境変数 |
| `USING NETRC` | サーバー.netrcのFTP・FTPSアカウント |

生成した`/tmp/dfq-read-lab/sql/grant.sql`は、ディレクトリ、公開HTTP、同じS3先の
2種類の認証元、FTPSアカウント、VIEWのSELECTを設定します。実習ポートを使う
リモート権限部分は次のとおりです。

```sql
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' PROFILE 'dfq-lab' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'https://localhost:19000' USING ENVIRONMENT TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'ftps://127.0.0.1:18990' USING NETRC TO DFQ_REMOTE_LAB;
```

- スキーム、ホスト、有効ポートを正規化して比較します。`https://files.example`と
  `https://files.example:443`は同じ対象です。パスやホストパターンで権限を分けません。
- `s3://`は変換後のHTTP(S)アドレスを使います。virtualはバケット付きホスト、pathは
  endpointホストが権限対象です。SQLでendpointを変えたら、その宛先に権限を与えます。
- AWS_PROFILEから接続設定を読んでも、キーを環境変数から得るならUSING ENVIRONMENT権限が
  必要です。実際の認証元に合わせて許可します。
- 要求前とredirect先ごとに検査します。認証情報や事前署名を使う要求は別の接続先へ
  redirectできません。HTTPSからHTTPへの移行も拒否します。
- REVOKEは次の実行に適用します。準備済みSQLの再実行でも権限を検査します。

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

analyst.sqlで許可後の結果を確認します。上の権限を回収した後、同じVIEWを照会すると
ACCESS_DENIEDになります。[ENDPOINT READ構文](../../reference/sql/syntax/user-auth-syntax/#read-on-endpoint)も参照してください。

### 2番目のファイルの権限を確認する {#list-privileges}

ローカルの各ファイルにはディレクトリ権限と OS 権限、リモートの各アドレスには接続先と認証方式に対応した権限が必要です。先頭ホストの権限だけでは別の接続先は読めません。

[実習環境](../remote-read/#multi-lab)で SYS として `grant.sql`、続いて DFQ_REMOTE_LAB として `multi-analyst.sql` を実行します。両方の権限があれば結果は 4 です。

```sql
SELECT COUNT(*) AS n
FROM READ(
    'http://127.0.0.1:18081/multi-1.csv',
    'http://127.0.0.1:18080/multi-2.csv',
    'header=true'
);
```

SYS で `revoke-http.sql` を実行して2番目の権限を取り消すと、同じユーザーの次の実行は ACCESS_DENIED になります。準備済み SQL でも実行時に再確認します。最後に
SYS で `cleanup.sql` を実行します。

1文のリモートファイルは最大4,096件、strong の集合は最大256件です。リーダーの上限が小さければそちらを適用します。再実行時には入力と権限を確認します。strong の変更検出や取り消し後の部分結果を全件として扱わず、[転送と一時領域](#remote-read-spool)も確認してください。

## TLSとアカウントファイル {#remote-read-auth}

| サーバー設定 | 役割 |
|---|---|
| READ_REMOTE_CA_FILE | TLSのサーバー証明書検証に使うPEM CAバンドル |
| READ_REMOTE_NETRC_FILE | FTP・FTPSのホスト別アカウントを検索するサーバーファイル |

CA省略時はLinuxで`/etc/ssl/certs/ca-certificates.crt`、macOSで`/etc/ssl/cert.pem`、
Windowsで`MACHBASE_HOME/conf/read-remote-ca.pem`を使います。HTTPS、HTTPS S3、
明示的FTP TLS、FTPSは信頼チェーンとホスト名を検証します。

管理者は対象ホストのmachine項目を.netrcに登録します。

```text
machine archive.example
    login read-service
    password <FTP_PASSWORD>
```

サーバー実行アカウントが読み取れるよう、ファイル権限を制限します。ファイルを指定
しない場合やホスト一致項目がない場合は匿名FTP(S)を使います。読み取り失敗や一致項目の
不完全なアカウント情報はエラーです。defaultで別ホストのアカウントを代用しません。
URLのuser:password@やREADオプションに直接アカウントを入れないでください。

SYSはREADの`source.tls.ca_file`と`source.ftp.netrc_file`で、呼び出しごとのサーバーファイルを
指定できます。省略するとサーバー設定を使います。一般ユーザーは直接パスを指定できず、
VIEW経由でもこの制約を適用します。[FTP TLS](../remote-read/ftp-tftp/)を参照してください。

## リモートダウンロードと一時領域 {#remote-read-spool}

HTTP(S)とS3のParquetでは、有効なRange応答と強いETagがあれば、footerと必要な範囲を読みます。
適用可能な時刻条件とParquet統計でrow groupを絞ります。使用できる統計がないグループは読み込んでから
SQL条件を評価します。同じ照会中にオブジェクトの版が変わると `SOURCE_CHANGED` が返ります。

既定の `validate_columns=all` は、アクセスした行のすべてのnative列を検証します。
リモートnative Parquetで `validate_columns=projected` を指定すると、出力・フィルター・JOINに必要な列だけを
読み込んで検証します。読み込まなかった列の値のエラーは検証範囲外です。

小さなParquetファイルでも、列や行グループが多いとRange GETが何度も発生します。
転送量が同じでも、リクエストごとの遅延によって処理時間が変わります。
全列を連続して読む場合、サーバーは隣接範囲を先読みしてリクエスト数を減らします。
LIMITで早期終了すると、返される行に必要な量より多く転送する場合があります。
対象列だけの検証で十分な場合は `validate_columns=projected` を検討してください。
固定した内容が必要な場合は `source.consistency=strong` を使用します。全体の転送と一時領域が必要です。

Rangeに対応していない場合や強いETagがない場合は全体をダウンロードします。CSV、物理RAW、
SHA-256による一貫性検証を指定した照会も全ファイルを取得します。全体のダウンロードには
`DBS_PATH` 配下の非公開一時ファイルを使います。既定の場所は `MACHBASE_HOME/dbs` です。

READ_REMOTE_MAX_SPOOL_BYTESの既定値は**1 TB（1,000,000,000,000バイト）**です。
同じSQL文のリモートファイル、入れ子SQL source、他のREAD一時保存を合算します。
一時ファイルの作成・書き込み失敗はIO_ERROR、上限超過はLIMIT_EXCEEDEDです。
終了、エラー、キャンセル、切断時にファイルと予約領域を解放します。

| 実行方式 | ダウンロードの寿命 |
|---|---|
| machsql -fの通常SELECTのように1要求内で準備・実行 | 同じREADの準備段階のファイルを実行へ渡す |
| PREPAREとEXECUTEを分離 | 準備でスキーマを確認してファイルを閉じ、実行ごとに現在の権限と認証で再取得 |

`source.consistency=strong`または`source.expected_revision=sha256:...`では、受信した
原本バイトのSHA-256を計算します。ハッシュ不一致はSOURCE_CHANGEDです。
既定best_effortの一時ファイルには公開SHA-256 revisionを発行しません。
実行時にキーを読み直すため、次の実行に新しいキーが適用される場合があります。
環境変数を変える場合は、実際にサーバープロセスへ値が渡るように設定してください。

転送中のSQLを止めるには別のSYSセッションでV$SESSION.IDを確認し、
`ALTER SYSTEM CANCEL SESSION <SID>`を実行します。SQLCLIのキャンセルや切断でも転送と
一時領域を解放します。中断されたファイルをreaderには渡しません。
[リモートREADのエラー対処](../troubleshooting/#remote-read-errors)も参照してください。

### 転送量を確認する {#remote-parquet-io}

{{< dbms_since "v9.0.0" >}}

以下の公開S3の例はAWS認証情報なしで実行できます。一般DBユーザーには匿名リクエスト用の
ENDPOINT権限が必要です。`EXPLAIN FULL` はクエリを実行します。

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

`PARQUET_IO` で次のフィールドを確認します。実際の行は `EXPLAIN FULL` を外して照会してください。
転送量はファイル構造、選択列、条件によって変わります。

| フィールド | 意味 |
|---|---|
| list_requests | S3オブジェクト一覧の要求数 |
| selected_files | 選択したファイル数 |
| row_groups | 実際に読んだrow group数 |
| transferred_bytes | リモートから転送したバイト数 |

## DFE · COPY

現在のデータベースでSYSが既存ユーザーに宛先のCOPY権限を付与します。テーブルやビューには照会権限、READ入力には別途READ権限が必要です。準備済みの文も実行のたびに権限を確認します。

READ_REMOTE_MAX_SPOOL_BYTESは1文が同時に使う一時領域を制限します（既定1,000,000,000,000バイト）。DBS_PATH配下のリモートREAD入力、NPY・NPZ・HDF5作業ファイル、HTTPS出力を合算します。宛先の空き容量も確認してください。

[13.11 権限と運用](/ja/dbms/dfe/operations/)

## ファイル検証とロードの権限 {#load-access}

`VALIDATE COPY` にもファイル読み取り権限と対象の INSERT 権限が必要です。
既存の LOADER と SYS 所有の ZZ_MAP の例です。
管理者は必要なディレクトリとテーブルだけを許可します。

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO LOADER;
GRANT INSERT ON SYS.ZZ_MAP TO LOADER;
```

他の所有者のテーブルは `SYS.ZZ_MAP` と指定します。READ 権限を取り消すと検証とロードの両方が失敗します。COPY TO の出力権限は別です。
