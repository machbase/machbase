---
type: dbms
title: 初めての CSV クエリ
weight: 10
toc: true
description: DB サーバー上の CSV から 5 行を読み込み、測定値の合計が 150 になることを確認します。
nextstep: files/read/inspect
aliases:
  - /dbms/dfq/getting-started/
  - /dbms-9.0/dfq/getting-started/
---

{{< dbms_since "v9.0.0" >}}

`@SYS.PLC_DATA` のような共有名がある場合は[ステージからの照会](/ja/dbms/files/stage/quick-start/#read)を試してください。このページはサーバーのパスを直接指定する例です。

この例ではコマンドを実行する場所が 2 か所あります。同じコンピューターで実習する場合も、**DB サーバー上のファイルパス**と**接続ツールの実行場所**を区別してください。

{{< dbms-path "CSV 読み込みの経路" "分析者の machsql" "DB サーバーの READ" "サーバーの sensor.csv" "5 行を返す" >}}

| 準備するもの | 実行場所 |
|---|---|
| ZIP を展開し、`sensor.csv` の有無と読み取り権限を確認 | DB サーバー |
| `machsql` で接続して SQL を実行 | サーバーまたは分析者の PC |
| 結果の受信後にグラフ表示と画像デコード | 分析アプリケーション |

この実習では Machbase 9.0 Standard Edition を使い、テーブルやビューは作成しません。[インストールと接続](/ja/dbms/getting-started/)を済ませてから始めてください。

## 1. 実習ファイルの準備 {#1-prepare-the-sample-files}

[サンプル一式](/assets/dbms/ja/9.0/dfq/samples.zip)を DB サーバーにダウンロードします。**サーバーの実行アカウント**で読み取れる空のディレクトリに展開してください。
以下の Linux の例では `/srv/dfq` を使います。

```bash
mkdir -p /srv/dfq
unzip samples.zip -d /srv/dfq
```

権限がなければ管理者が用意した別のパスを使い、SQL 内の `/srv/dfq` をすべて置き換えます。次の手順では `/srv/dfq/sensor.csv` を読み込みます。
ZIP には小さなセンサーファイルと LeRobot の学習用データセットが入っています。`bad.*` ファイルはエラーの例で使います。

| センサー入力 | 値 |
|---|---|
| id | 1~5 |
| v | id×10 |
| label | sensor-1~sensor-5 |
| day | 2026-11-01 |
| pose.x / items | JSON と Parquet のネスト構造 |

[センサーファイルの生成コード](/assets/dbms-9.0/dfq/generate_samples.py)もあります。生成には NumPy、PyArrow、h5py、mcap が必要です。**提供済みのファイルを READ で照会するサーバーにはこれらの Python パッケージは不要です。** LeRobot データセットは ZIP に別途収録されており、生成コードの出力には含まれません。

## 2. 接続と権限 {#2-connection-and-privileges}

以下は Bash からローカルの実習用 DB に接続する例です。別の PC から接続する場合は `127.0.0.1` を DB サーバーのアドレスに置き換え、ポートと実習用アカウントを確認してください。`SYS` は管理者アカウントです。
一般アカウントを使う場合は先に[ディレクトリの読み取り権限](/ja/dbms/files/read/operations/)を取得します。

```bash
export DFQ_HOST=127.0.0.1 DFQ_PORT=5656 DFQ_USER=SYS
read -rsp 'データベースのパスワード: ' DFQ_PASSWORD
export DFQ_PASSWORD
printf '\n'
machsql -s "$DFQ_HOST" -P "$DFQ_PORT" -u "$DFQ_USER" -p "$DFQ_PASSWORD"
```

`Mach>` プロンプトに SQL を 1 文ずつ貼り付けます。接続に失敗した場合は[サーバーと接続の確認](/ja/dbms/troubleshooting/server-connection/)から始めてください。

## 3. ファイルの照会 {#3-query-a-file}

```sql
SELECT id,v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv');
```

最初のクエリで ID が 1～5 の順に表示されることを、2 番目のクエリで合計を確認します。

| ID | 1 | 2 | 3 | 4 | 5 | 集計 |
|---|---:|---:|---:|---:|---:|---|
| v | 10 | 20 | 30 | 40 | 50 | `N=5`, `TOTAL=150` |

### ファイル名を指定して確認する {#check-a-file-by-name}

次の最初の文は先頭 3 行だけを表示し、2 番目の文はファイル構造を表示します。

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
DESC '/srv/dfq/sensor.csv';
```

引用符で囲んだファイル名は、同名のテーブルやビューが存在しない場合にファイルとして解釈します。既存のテーブルやビューに対する SELECT 権限がなければ、ファイルへのアクセスを試みる前にエラーになります。
オプションを指定したり、ファイルを明示的に選択したりするには READ を使います。引用符なしの名前は既存のテーブルやビューを指します。

## 4. 次の手順 {#4-next-steps}

- 行数が合わない場合は [欠落行を探す](/ja/dbms/files/read/troubleshooting/#csv-rejected-row) で、ヘッダー、読み込みエラー、テーブルへの格納のどこに原因があるかを切り分けます。
- 入力構造が分からない場合は[DESC と探索](/ja/dbms/files/read/inspect/)から確認します。
- [形式別の詳しい使い方](/ja/dbms/files/read/formats/)で目的とオプションの組み合わせを探します。
- スクリプトで実行するには [SQL 例の一式](/assets/dbms/dfq/sql-examples.zip)を展開し、接続コマンドの末尾に `-f csv/01.sql` を追加します。エラーの例は正常な SQL と分けて実行してください。
- 確認が終わったら `exit;` で切断します。後の実習でも使うファイルは残してください。

file URI、HTTP(S)、FTP(S)、TFTP、S3 から始める場合は、 [ローカル URI とリモートファイルの実習](/ja/dbms/files/read/remote-read/)を参照してください。

<a id="dfe--copy"></a>

## 結果をファイルに保存するかテーブルに取り込む {#save-results-to-a-file-or-load-a-table}

結果をほかの人と共有するには[ファイルに保存して読み直す](/ja/dbms/files/export/getting-started/)を、サーバーで繰り返し照会するには[検査後に格納する](/ja/dbms/ingestion/validate-load/)を選びます。
