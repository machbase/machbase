# DBMS 9.0 READ · ローカル URI とリモートファイル

Machbase DBMS 9.0 Standard Edition の実習専用のインストールと DB を用意します。
ほかのサービスがこのインストールを使っていないことを確認します。アドレスの基準は DB サーバーなので、
実習サービスは **Machbase サーバーと同じホスト** で起動します。Linux で Python 3.10 以上と
OpenSSL コマンドが必要です。Python とパッケージは実習サービスの起動に使います。

## 1. ローカル実習サービスを起動する

ZIP の展開先で、独立した環境にパッケージをインストールします。

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python lab.py --example-ports /tmp/dfq-read-lab
```

`/tmp/dfq-read-lab` がまだ存在しない状態で開始します。`DFQ lab ready` と表示されたら、この端末を
開いたままにします。スクリプトはループバックアドレスだけで待ち受けます。CSV、Parquet、補助入力は
`/tmp/dfq-read-lab/files` に、実習用の認証ファイルは `/tmp/dfq-read-lab` 以下に作成します。
`/tmp/dfq-read-lab/sql` に実際のポートとサーバーパスを反映した実行用 SQL が生成されます。
ZIP の `sql/` にはテンプレートがあります。署名付き URL は起動後 30 分以内に使います。

マニュアルと同じパスとポートを使うには、上のディレクトリ名と `--example-ports` を使用します。
18069、18080～18081、18210～18211、18443、18990、19000 のどれかが使用中なら、
`--example-ports` を省いて空きポートを自動で割り当て、`/tmp/dfq-read-lab/sql/` の実行用ファイルを使います。

## 2. 実習専用の DBMS サーバーを設定する

別の端末で実習専用のインストールを選択し、`conf/machbase.conf` に次のパスを指定します。
実際の実習ディレクトリに合わせて変更します。同じキーがすでにあれば値を置き換えます。

```ini
READ_REMOTE_CA_FILE = /tmp/dfq-read-lab/ca.pem
READ_REMOTE_NETRC_FILE = /tmp/dfq-read-lab/ftp.netrc
```

サーバーを起動する端末で、先に MACHBASE_HOME と PATH を実習用の設定とバイナリに合わせます。
次のコマンドで起動し、このインスタンスに設定したポートで接続します。

```bash
source /tmp/dfq-read-lab/server.env
machadmin -u
```

`server.env` にはシミュレーター専用の AWS ファイルパスとテスト用のキーが含まれます。このファイルと
実習 SQL の一般アカウントはこの実習環境だけで使用します。既定のデータベースで実行します。
実際の AWS アカウントやリモートストレージは不要です。

## 3. SQL を実行して結果を照合する

次の例ではポート 5656 を使います。実習環境に合わせてポートとアカウントを変更します。
プロンプトに実習用 SYS パスワードを入力します。

```bash
read -rsp '実習用 SYS パスワード  ' DFQ_SYS_PASSWORD
printf '\n'
DFQ_PORT=5656
for topic in file http ftp s3 multi; do
  machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
    -f "/tmp/dfq-read-lab/sql/$topic.sql"
done
```

基本の CSV と Parquet の 2 列は LONG です。先頭は (1,10)、最後は (100,1000)、
合計は 50500 です。JSONL は 2 行、LIMIT は 1 行です。RAW の TOTAL_BYTES は
`measurements.parquet` の実際のバイト数と一致します。空ヘッダーの例は
id,c2,unit,c4、名前が重複した TSV は id,c2_2,c2 です。署名付き URL の表示では MASKED = 1 です。

正常なクエリの後に `errors.sql` の文を 1 つずつ実行します。インターネットに接続でき、標準の CA
または適切な公開 CA を設定したサーバーでは、`public.sql` で Vega Barley の JSON と
NOAA の公開 S3 サンプルも読めます。結果はそれぞれ 120 行と 730 行です。

### 2 ファイルをまとめて読む

実習サーバーで `multi.sql` を実行します。`multi-1.csv` は (1, 10)、(2, 20)、
`multi-2.csv` は (3, 30)、(4, 40) です。JSON ファイルも同じデータを使います。

| 入力 | 期待結果 |
|---|---|
| 通常のパス、glob、file URI、HTTP(S)、FTP(S)、TFTP、S3 | CSV と JSON は id 1～4、v の合計は 100 |
| 同じデータを別パスに置いた multi-repeat.csv と multi-1.csv | 4 行、v の合計は 60 |
| Parquet 2 ファイルを位置引数、sources、UNION ALL で指定 | 24,000 行、episode_index 合計 287,988,000 |
| 署名付き URL 2 件 | 発行から 30 分以内に実行、CSV 4 行 |

`multi-errors.sql` は 1 文ずつ実行します。方式の混在、パスの繰り返し、オプションの重複、
スキーマ不一致、2 番目のファイルの欠落、形式の混在、形式判別の失敗、破損した Parquet を
確認します。`cases.json` の `expected` と `diagnostic` が照合基準です。一時的な署名付き URL を
含む実行用 SQL や出力ログを共有しないでください。

## 4. 一般ユーザーの権限を確認する

`multi-analyst.sql` は異なる 2 つの HTTP エンドポイントから 2 行ずつ読みます。両方の権限があれば
4 行が返ります。2 番目のアドレスの権限だけを取り消すと同じクエリが ACCESS_DENIED になります。

SYS で `grant.sql` を実行し、実習ユーザー DFQ_REMOTE_LAB と VIEW を作成します。既存の名前と
重複しない DB を使用します。一般ユーザーで `analyst.sql` を実行するとそれぞれ同じ 100 行が返ります。
SYS で `revoke-http.sql` を実行した後は、同じ VIEW を読んでも ACCESS_DENIED になります。
`cleanup.sql` で実習用 VIEW とアカウントを削除します。

```bash
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
  -f /tmp/dfq-read-lab/sql/grant.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u DFQ_REMOTE_LAB -p dfq_loopback_lab_only \
  -f /tmp/dfq-read-lab/sql/analyst.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u DFQ_REMOTE_LAB -p dfq_loopback_lab_only \
  -f /tmp/dfq-read-lab/sql/multi-analyst.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
  -f /tmp/dfq-read-lab/sql/revoke-http.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u DFQ_REMOTE_LAB -p dfq_loopback_lab_only \
  -f /tmp/dfq-read-lab/sql/multi-analyst.sql
machsql -s 127.0.0.1 -P "$DFQ_PORT" -u SYS -p "$DFQ_SYS_PASSWORD" \
  -f /tmp/dfq-read-lab/sql/cleanup.sql
unset DFQ_SYS_PASSWORD
```

実習用の Machbase サーバーを正常終了してから、実習サービスの端末で Ctrl+C を押します。
`/tmp/dfq-read-lab` には入力、リクエストパスのログ、実習専用の認証ファイルが残ります。
このディレクトリを共有せず、実習終了後に片付けてください。
