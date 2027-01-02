---
type: dbms
title: file URI とリモートストレージの実習
weight: 120
toc: true
description: 同じセンサーデータをサーバーからローカルパスと各種 URI で読み込み、行数と合計を照合します。
nextstep: files/read/remote-read/file-http
aliases:
  - /dbms/dfq/remote-read/
  - /dbms-9.0/dfq/remote-read/
---

{{< dbms_since "v9.0.0" >}}

**URI** はファイルの場所とアクセス方式を示すアドレスです。`https://` は Web サーバー上のリソースを、`s3://` はバケット内のオブジェクトを指します。`READ()` は DB サーバーで実行するため、そこから接続できる必要があります。

1 台のセンサーが毎日同じ形式のファイルを出力し、先月分をリモートストレージに移したとします。`READ` では**ファイルの場所**をパスや URI で、**解釈方法**を `format` などのオプションで指定します。
CSV の場所を HTTPS に移しても、ヘッダーと型が同じなら同じ列を照会できます。

同じ保存先を複数人で使う場合は[リモートステージ](/ja/dbms/stage/storage/)で基準 URL を共有できます。HTTP(S)・FTP(S)・TFTP は相対パスで指定し、S3 は一覧も取得できます。

{{< dbms-path "サーバーからリモートファイルを読む" "パスまたは URI" "権限と認証" "ファイル形式" "件数を照合" >}}

| 読み取る場所 | アドレスの例 | 参照先 |
|---|---|---|
| ローカルファイル | `/data/events.csv`, `./data/events.csv`, `file:///data/events.csv` | [ファイル URI と HTTP(S)](/ja/dbms/files/read/remote-read/file-http/) |
| HTTP(S)ファイル | `https://files.example/data/events.parquet` | [ファイル URI と HTTP(S)](/ja/dbms/files/read/remote-read/file-http/) |
| FTP(S)・TFTP ファイル | `ftp://archive.example/events.csv`, `ftps://archive.example/events.csv`, `tftp://boot.example/events.csv` | [FTP, FTPS, TFTP](/ja/dbms/files/read/remote-read/ftp-tftp/) |
| AWS S3 または互換ストレージ | `s3://robot-data/episodes/part-001.parquet` | [S3 と互換ストレージ](/ja/dbms/files/read/remote-read/s3/) |

Machbase DBMS 9.0 Standard Edition の Linux x86-64 と ARM64、macOS x86-64 と ARM64、Windows x86-64 の配布版で利用できます。
保存場所にアクセスできても、導入した配布版に必要な形式のリーダーとオプションがあるか確認します。ファイルへのアクセスとネットワーク接続は Machbase の**サーバー**が行います。
相対パス、認証ファイル、環境変数、`127.0.0.1` もサーバーを基準に解釈します。

アドレスが 1 つなら `source=` で指定します。複数なら位置引数で並べるか `sources=` に指定します。署名付き URL のクエリ文字列と等号はそのまま残します。
[入力構文](/ja/dbms/files/read/read-options/#source-list)

数行だけ要求したのに大きなファイル全体が転送された場合は、[範囲リクエスト実習](/ja/dbms/files/read/remote-read/ranges/)で形式ごとの読み込み条件と最初の応答を確認してください。

<a id="setup"></a>

## 同じデータで実習する {#try-the-same-data-through-different-paths}

外部ストレージがなくても、専用の Linux サーバーで実習サービスを実行できます。**実習一式の ZIP に仮想環境は含まれません。** Linux に Python 3.10 以上と OpenSSL を用意し、ZIP を展開したディレクトリで始めます。
運用サーバーのプロファイルや権限を変更せず、専用の環境を使ってください。

1. [実習資料一式](/assets/dbms/ja/9.0/dfq/remote-read/samples.zip)をダウンロードします。
2. [実行手順](/assets/dbms/ja/9.0/dfq/remote-read/README.md)を開き、1 つ目のターミナルで仮想環境を作成してサービスを起動します。ファイルを読み込む Machbase サーバーと同じホストを使います。`/tmp/dfq-read-lab` はまだ存在しないパスを指定してください。

   ```bash
   python3 -m venv .venv
   .venv/bin/python -m pip install -r requirements.txt
   .venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
   ```

3. `DFQ lab ready` が表示されたら、最初のターミナルを開いたままにします。2 つ目のターミナルで[実行手順](/assets/dbms/ja/9.0/dfq/remote-read/README.md)に従い、実習専用 DBMS の CA ファイルと FTP アカウントファイルを指定し、`server.env` を適用してから DB を起動します。すでに使用中のポートがあれば `--example-ports` を省略して別のポートを割り当て、生成された SQL を使用します。
4. 各節の SQL をコピーするか、`/tmp/dfq-read-lab/sql/file.sql` と `/tmp/dfq-read-lab/sql/http.sql` を `machsql -f` で実行します。本文のパスとポートは上の実習コマンドを前提としています。
5. 共通の CSV と Parquet で `ID` と `V` が両方とも LONG であることを確認します。先頭行は (1, 10)、最終行は (100, 1000) で、全 100 行です。`V` の合計は 50500 です。

| 実習ファイル | 検証範囲 |
|---|---|
| `file.sql`, `http.sql` | 同じデータをローカルパス、file URI、HTTP(S) で比較 |
| `ftp.sql`, `s3.sql` | 認証設定とストレージ別の読み込み |
| `multi.sql` | 複数ファイルを選択する構文と結果 |
| `errors.sql`, `multi-errors.sql` | 意図的に失敗させる条件と診断の比較 |

署名付き URL の実習は発行から 30 分以内に実行します。署名付き URL を含む SQL やログを外部に共有しないでください。一般ユーザーで同じクエリを実行する場合は、先に[ディレクトリまたは ENDPOINT の読み取り権限](/ja/dbms/files/read/operations/#endpoint-read-permissions)を取得します。
エラーの例は正常なクエリと分けて実行してください。実習後はまず専用 DB サーバーを正常に停止し、最初のターミナルで Ctrl+C を押してサービスを終了します。

## 複数の URL を試す {#multi-lab}

上の手順で起動した実習サービスの `/tmp/dfq-read-lab/sql/multi.sql` を 1 文ずつ実行します。アドレスとファイルはすべて DB サーバーを基準に解釈されます。各入力へのアクセス権が必要です。

| 実習 | 確認する結果 |
|---|---|
| [ローカルパスと file URI](/ja/dbms/files/read/remote-read/file-http/#multi-file-uri) | CSV 4 行、合計 100 |
| [HTTP](/ja/dbms/files/read/remote-read/file-http/#multi-http) · [FTP, FTPS, TFTP](/ja/dbms/files/read/remote-read/ftp-tftp/#multi-ftp) | ID 1, 2, 3, 4 |
| [S3](/ja/dbms/files/read/remote-read/s3/#s3-list) | CSV, JSON, Parquet |
| [形式エラー](/ja/dbms/files/read/troubleshooting/#multi-errors) | `multi-errors.sql` |

### 複数の HTTPS ファイルを照会する {#https-union}

各 Parquet は 12,000 行で `episode_index` は 0～11,999 と 12,000～23,999 です。最初は形式を指定し、次は自動判定します。
実習用 CA のパスをサーバーに合わせます。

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

### 異なる形式やプロトコルを結合する {#combine-different-formats-or-protocols}

HTTP と HTTPS、CSV と JSON などは個別に READ で読み、互換性のある列を UNION ALL で結合します。重複行も保持し、ここでは ID 1～4 を返します。

```sql
SELECT id, v FROM (
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-1.csv', 'format=csv', 'header=true')
    UNION ALL
    SELECT id, v FROM READ('source=http://127.0.0.1:18080/multi-2.json', 'format=json')
) files ORDER BY id;
```

[形式ごとの結合規則](/ja/dbms/files/read/multiple-files/#format-rules) · [権限と転送量](/ja/dbms/files/read/operations/#remote-read-spool) · [JOIN とロード](/ja/dbms/files/read/analysis-load/)

<a id="dfe--copy"></a>

## クエリ結果を別のストレージに送る {#send-query-results-to-another-store}

S3 から読み込むときは `source.s3.profile`、結果を S3 に書き込むときは `target.s3.profile` を使います。`COPY TO FILE` のリモート出力先は S3 と HTTPS PUT です。
入力に使えるプロトコルのすべてが出力に対応しているわけではありません。

[S3 へのオブジェクト保存](/ja/dbms/files/export/s3/) · [HTTPS PUT](/ja/dbms/files/export/https/)
