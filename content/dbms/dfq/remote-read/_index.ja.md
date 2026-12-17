---
type: docs
title: '12.12 ローカルURIとリモートファイルの読み取り'
weight: 120
toc: true
aliases:
  - /dbms-9.0/dfq/remote-read/
---

{{< dbms_since "v9.0.0" >}}

ファイルをDBに取り込む前に`READ()`で内容と型を確認できます。ファイルの**場所**を
パスまたはURIで指定し、**データ形式**を`format`で指定します。同じCSVをローカル
ファイルからHTTPS配信に切り替えても、場所を変更するだけで同じ列を照会できます。

| 読み取る場所 | アドレスの例 | 参照先 |
|---|---|---|
| ローカルファイル | `/data/events.csv`、`./data/events.csv`、`file:///data/events.csv` | [ファイルURIとHTTP(S)](./file-http/) |
| HTTP(S)ファイル | `https://files.example/data/events.parquet` | [ファイルURIとHTTP(S)](./file-http/) |
| FTP(S)・TFTPファイル | `ftp://archive.example/events.csv`、`ftps://archive.example/events.csv`、`tftp://boot.example/events.csv` | [FTP、FTPS、TFTP](./ftp-tftp/) |
| AWS S3または互換ストレージ | `s3://robot-data/episodes/part-001.parquet` | [S3と互換ストレージ](./s3/) |

この機能はMachbase DBMS 9.0 Standard EditionのLinux x86-64・ARM64、macOS
x86-64・ARM64、Windows x86-64配布版で使用できます。場所に接続できても、配布版に
必要な形式のreaderとオプションがあるか確認してください。ファイルへのアクセスと
ネットワーク接続はMachbaseの**サーバー**が行います。相対パス、認証ファイル、
環境変数、`127.0.0.1`もサーバーを基準に解釈します。

URL が1つなら `source=` を使います。複数なら位置引数または `sources=` に指定します。署名付き URL のクエリ文字列や等号を保持します。[入力構文](../read-options/#source-list)

## 同じデータで実習する

1. [実習資料一式](/assets/dbms-9.0/dfq/remote-read/samples.zip)をダウンロードします。
2. 資料の[実行手順](/assets/dbms-9.0/dfq/remote-read/README.md)に従い、Machbaseサーバーと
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

## 複数の URL を試す {#multi-lab}

前節で起動した実習の `/tmp/dfq-read-lab/sql/multi.sql` を1文ずつ実行します。アドレスとファイルは DB サーバー基準で、各入力に権限が必要です。

| 実習 | 確認する結果 |
|---|---|
| [通常パスと file URI](./file-http/#multi-file-uri) | CSV 4行、合計100 |
| [HTTP](./file-http/#multi-http) · [FTP, FTPS, TFTP](./ftp-tftp/#multi-ftp) | ID 1, 2, 3, 4 |
| [S3](./s3/#s3-list) | CSV, JSON, Parquet |
| [形式エラー](../troubleshooting/#multi-errors) | `multi-errors.sql` |

### 複数の HTTPS ファイルを照会する {#https-union}

各 Parquet は12,000行で `episode_index` は 0～11,999 と 12,000～23,999 です。最初は形式を指定し、次は自動判定します。実習用 CA
のパスをサーバーに合わせます。

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'https://127.0.0.1:18443/multi-1.parquet',
    'https://127.0.0.1:18443/multi-2.parquet',
    'format=parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);

SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM READ(
    'sources=https://127.0.0.1:18443/multi-1.parquet,https://127.0.0.1:18443/multi-2.parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
);
```

| n | total |
|---:|---:|
| 24000 | 287988000 |

個別に読み込んでも結果は同じです。ファイルごとに異なるオプションや変換が必要な場合に使います。

```sql
SELECT COUNT(*) AS n, SUM(episode_index) AS total
FROM (
    SELECT episode_index FROM READ('source=https://127.0.0.1:18443/multi-1.parquet',
        'format=parquet', 'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem', 'source.consistency=strong')
    UNION ALL
    SELECT episode_index FROM READ('source=https://127.0.0.1:18443/multi-2.parquet',
        'format=parquet', 'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem', 'source.consistency=strong')
) files;
```

### 異なる形式やプロトコルを結合する

HTTP と HTTPS、CSV と JSON などは個別に READ で読み、互換性のある列を UNION ALL で結合します。重複行も保持し、ここでは ID 1～4 を返します。

```sql
SELECT id, v FROM (
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-2.json', 'format=json')
) files ORDER BY id;
```

[形式別の規則](../multiple-files/#format-rules) · [権限と転送量](../operations/#remote-read-spool) · [結合と取り込み](../analysis-load/)

## DFE · COPY

S3入力はsource.s3.profile、出力はtarget.s3.profileです。COPYのリモート宛先はS3とHTTPS PUTです。

[13.6 S3へのオブジェクト保存](/ja/dbms/dfe/s3/) · [13.7 HTTPS PUT](/ja/dbms/dfe/https/)
