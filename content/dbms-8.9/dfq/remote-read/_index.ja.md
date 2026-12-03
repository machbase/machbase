---
type: docs
title: '12.12 ローカルURIとリモートファイルの読み取り'
weight: 120
toc: true
---


ファイルをDBに取り込む前に`READ()`で内容と型を確認できます。ファイルの**場所**を
パスまたはURIで指定し、**データ形式**を`format`で指定します。同じCSVをローカル
ファイルからHTTPS配信に切り替えても、場所を変更するだけで同じ列を照会できます。

| 読み取る場所 | アドレスの例 | 参照先 |
|---|---|---|
| ローカルファイル | `/data/events.csv`、`./data/events.csv`、`file:///data/events.csv` | [ファイルURIとHTTP(S)](./file-http/) |
| HTTP(S)ファイル | `https://files.example/data/events.parquet` | [ファイルURIとHTTP(S)](./file-http/) |
| FTP(S)・TFTPファイル | `ftp://archive.example/events.csv`、`ftps://archive.example/events.csv`、`tftp://boot.example/events.csv` | [FTP、FTPS、TFTP](./ftp-tftp/) |
| AWS S3または互換ストレージ | `s3://robot-data/episodes/part-001.parquet` | [S3と互換ストレージ](./s3/) |

この機能はMachbase DBMS 8.9 Standard EditionのLinux x86-64・ARM64、macOS
x86-64・ARM64、Windows x86-64配布版で使用できます。場所に接続できても、配布版に
必要な形式のreaderとオプションがあるか確認してください。ファイルへのアクセスと
ネットワーク接続はMachbaseの**サーバー**が行います。相対パス、認証ファイル、
環境変数、`127.0.0.1`もサーバーを基準に解釈します。

`READ('source=<パスまたはURI>', 'format=csv')`の形式で場所を明示できます。
最初の位置引数にはアドレスを直接書けます。URLのqueryに等号を含む場合は`source=`を
指定します。形式を自動判別できる場合、`format`は省略できます。

## 同じデータで実習する

1. [実習資料一式](/assets/dbms-8.9/dfq/remote-read/samples.zip)をダウンロードします。
2. 資料の[実行手順](/assets/dbms-8.9/dfq/remote-read/README.md)に従い、Machbaseサーバーと
   同じホストに実習専用DBMSを用意し、次のコマンドで実習サービスを開始します。
   `/tmp/dfq-read-lab`は、まだ存在しないパスを指定してください。

   ```bash
   .venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
   ```

3. 各節のSQLをコピーするか、`/tmp/dfq-read-lab/sql/file.sql`と
   `/tmp/dfq-read-lab/sql/http.sql`を`machsql -f`で実行します。本文のパスとポートは、
   上記の実習コマンドを基準にしています。
4. 共通のCSVとParquetで`ID`と`V`がともにLONGであることを確認します。先頭行は
   (1, 10)、末尾行は(100, 1000)、全体で100行です。`V`の合計は50500です。

一般ユーザーで同じクエリを実行する場合は、先に
[ディレクトリまたはENDPOINTの読み取り権限](../operations/#endpoint-read-permissions)を
取得します。エラーを確認するSQLは、正常なクエリとは分けて実行してください。

## リモート入力の単位と転送

1回のREAD呼び出しで、リモートの**ファイルまたはオブジェクトを1つ**指定します。
リモートglob、リモートアドレスのリスト、S3 prefixの列挙、リモート複合datasetの探索は
対応していません。ディレクトリを受け付ける既存のローカルreaderは、その形式の手順に
従います。各READの結果はSQLで[JOINや取り込み](../analysis-load/)に利用できます。

リモートParquetも原本全体を一時ファイルに受信してから照会します。応答時間と一時ディスク
容量を見積もる際は、返却行数と入力ファイルのサイズを確認してください。
[転送と一時領域](../operations/#remote-read-spool)を参照してください。
