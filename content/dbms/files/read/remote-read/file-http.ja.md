---
type: dbms
title: file URI と HTTP(S) でファイルを読む
weight: 10
toc: true
description: クエリ結果を基にパスのエンコード、重複行、読み取るバイト範囲、ファイルのバージョンを確認します。
nextstep: files/read/multiple-files
aliases:
  - /dbms/dfq/remote-read/file-http/
  - /dbms-9.0/dfq/remote-read/file-http/
---

{{< dbms_since "v9.0.0" >}}

[専用の実習サービス](/ja/dbms/files/read/remote-read/#setup)を起動してから `file.sql` と `http.sql` を実行します。
最初の CSV は 100 行で、`v` の合計は 50,500 です。同じ CSV をまずサーバー上のファイルとして、次に HTTP で確認します。HTTPS ではサーバー証明書の信頼チェーンとホスト名を検証します。
実習用の証明書を信頼するには、生成した PEM を SYS の呼び出しごとのオプションに指定するか、サーバーの既定の CA 設定を使います。

| どの段階で違いが生じるか | 確認内容 |
|---|---|
| 空白を含むファイル名が見つからない | [通常のパスと file URI での %20 の扱い](#local-paths-and-file-uris) |
| 2 つのアドレスを結合するとセンサー値が倍になる | [元ファイルと重複行](#multi-http) |
| LIMIT を指定してもネットワーク使用量が多い | [Parquet の読み込み範囲](/ja/dbms/files/read/operations/#remote-read-spool) |
| 元ファイルが置き換わった場合はエラーにしたい | [SHA-256 と元ファイルの照合](#query-scope-and-source-verification) |

## ローカルパスと file URI {#local-paths-and-file-uris}

| 入力 | 解釈 |
|---|---|
| `/data/a%20b.csv` | ファイル名に文字列`%20`が含まれる |
| `file:///data/a%20b.csv` | URI 内の空白を表し、`a b.csv`を開く |
| `file://localhost/data/events.csv` | サーバーのローカルファイルを開く |
| `file:///C:/data/events.csv` | Windows サーバーの C ドライブから開く |

通常の相対パスはサーバーの作業ディレクトリを基準に解釈します。ローカルの file URI では authority を省略するか `localhost` を使います。
解決後のファイルにはディレクトリ権限と OS 権限が適用されます。URI のパスは 1 回だけデコードし、リモートオブジェクトキーのバックスラッシュは `%5C` としてエンコードします。
SQL 文字列内の単一引用符は 2 つ重ねます。

### サーバー上の絶対パスで CSV を読む {#read-csv-by-absolute-server-path}

```sql
SELECT id, v
FROM READ(
    'source=/tmp/dfq-read-lab/files/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

### 同じ CSV を file URI で読む {#read-the-same-csv-with-a-file-uri}

```sql
SELECT id, v
FROM READ(
    'source=file:///tmp/dfq-read-lab/files/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**URI の空白を%20 で表す**

```sql
SELECT id, v
FROM READ(
    'source=file:///tmp/dfq-read-lab/files/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**パス中の%20 を文字列として使う**

```sql
SELECT id, v
FROM READ(
    'source=/tmp/dfq-read-lab/files/a%20b.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

## 2 つの file URI を読む {#multi-file-uri}

[複数入力の実習](/ja/dbms/files/read/remote-read/#multi-lab)のファイルを使います。`file:///` のパスは DB サーバー上で解釈し、どちらの構文でも各 URI に同じデコード規則とディレクトリ権限が適用されます。

```sql
SELECT id, v
FROM READ(
    'file:///tmp/dfq-read-lab/files/multi-1.csv',
    'file:///tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    'sources=file:///tmp/dfq-read-lab/files/multi-1.csv,file:///tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
);
```

最初のクエリは ID 1～4 を、2 番目は `n=4` と `total=100` を返します。`/data/*.csv` はパターンに一致するファイルを探しますが、`file:///data/*.csv` は名前にアスタリスクを含むファイルを 1 つ探します。

## HTTP CSV と HTTPS Parquet {#http-csv-and-https-parquet}

`format` と `type.*` を指定すれば、実習の 2 列を同じ SQL 型で比較できます。HTTPS の例の `source.tls.ca_file` は SYS だけが指定できます。
一般ユーザーは管理者が設定したサーバーの CA とリモート読み取り権限を使います。

**HTTP で CSV を読む**

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.csv',
    'format=csv',
    'header=true',
    'type.id=LONG',
    'type.v=LONG'
)
ORDER BY id;
```

**HTTPS で Parquet を読む**

```sql
SELECT id, v
FROM READ(
    'source=https://127.0.0.1:18443/measurements.parquet',
    'format=parquet',
    'source.tls.ca_file=/tmp/dfq-read-lab/ca.pem'
)
ORDER BY id;
```

## HTTP のファイル一覧と重複行 {#multi-http}

2 つの CSV の形式を明示することも、JSON のリストを自動検出することもできます。下の 2 つのクエリはどちらも (1, 10) から (4, 40) までの 4 行を返します。

```sql
SELECT id, v
FROM READ(
    'http://127.0.0.1:18080/multi-1.csv',
    'http://127.0.0.1:18080/multi-2.csv',
    'format=csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=http://127.0.0.1:18080/multi-1.json,http://127.0.0.1:18080/multi-2.json'
)
ORDER BY id;
```

パスが異なり内容が同じ 2 つの CSV を読むと、4 行すべてが残ります。合計は `(10 + 20) × 2 = 60` です。

```sql
SELECT COUNT(*) AS n, SUM(v) AS total
FROM READ(
    'http://127.0.0.1:18080/multi-1.csv',
    'http://127.0.0.1:18080/multi-repeat.csv',
    'header=true'
);
```

`filename=true` で行の出所を確認できます。ID 3、4 は multi-2.csv、ID 1、2 は multi-1.csv です。

```sql
SELECT id, filename
FROM READ(
    'http://127.0.0.1:18080/multi-2.csv',
    'http://127.0.0.1:18080/multi-1.csv',
    'header=true',
    'filename=true'
);
```

[HTTPS の 2 つの Parquet とプライベート証明書](/ja/dbms/files/read/remote-read/#https-union) · [署名付き URL のリスト](/ja/dbms/files/read/remote-read/s3/#signed-list)

### MCAP の HTTP 転送量を確認する {#mcap-transfer}

[メッセージ数の実習](/ja/dbms/files/read/formats/mcap/#count-messages)の `frame.mcap` をローカル HTTP サーバーから読み込む例です。
同じファイルに 2 つの整合性設定を適用した場合の HTTP サーバーログを比較します。下記の結果は既定の `remote_range=false` の例です。
[`remote_range=true` の実習](/ja/dbms/files/read/remote-read/ranges/#binary)では同じファイルの複数の範囲を要求します。

| 整合性 | メッセージ数 | GET 要求 | 応答本文 |
|---|---:|---:|---:|
| 既定 | 201 | 1 | 811,715 B |
| `strong` | 201 | 1 | 811,715 B |

[`source_bytes`](/ja/dbms/files/read/operations/#source-bytes) は同じ範囲の再読み取りも含むため、これだけでダウンロード回数は求められません。
要求回数や応答サイズはサーバーと読み取り経路で変わります。`strong` は原本の一貫性を確認します。

## 照会範囲と元データの確認 {#query-scope-and-source-verification}

`LIMIT 1` は結果を 1 行に制限します。実際の転送量は部分読み込みの条件とクエリに必要なデータ範囲で変わります。[リモート Parquet の転送](/ja/dbms/files/read/operations/#remote-read-spool)を参照してください。

特定の版の元データを確認するには `source.consistency=strong` と受け取った SHA-256 リビジョンを使います。リビジョンは `sha256:` の後に 64 桁の大文字の 16 進数を指定します。
ハッシュが異なると `SOURCE_CHANGED` になります。

**HTTP の Parquet から 1 行を返す**

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.parquet',
    'format=parquet'
)
LIMIT 1;
```

### HTTP の原データを SHA-256 で確認する {#verify-http-content-with-sha-256}

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.parquet',
    'format=parquet',
    'source.consistency=strong',
    'source.expected_revision=sha256:451626398ABD8635EB32FDAC6CA854748A80EDDDFCCDBD33DE31F9AFA4D5BB34'
)
ORDER BY id;
```

`http.sql` には集計、JSONL、RAW の保存バイト、空の CSV と TSV のヘッダー、許可済みアドレスへのリダイレクトの例もあります。
RAW の TOTAL_BYTES は元の Parquet のバイト長です。URL のクエリ文字列はリモートリクエストに使われ、フラグメントは送信されません。
全クエリの実行には `/tmp/dfq-read-lab/sql/http.sql` を使います。失敗した場合は[エラーと対処法](/ja/dbms/files/read/troubleshooting/#remote-read-errors)を確認してください。

## 公開データでサーバーのインターネット接続を確認する {#check-the-servers-internet-access-with-public-data}

サーバーがインターネットに接続でき、公開証明書を信頼する CA が設定されていれば、SYS セッションから Vega の Barley JSON と NOAA GHCN の公開 S3 データを読み取れます。
NOAA ファイルはヘッダーなしの gzip CSV です。以下のクエリは公開アドレスを使用するため、AWS アカウントは必要ありません。

```sql
-- 公開 Vega データの JSON 行数を確認
SELECT COUNT(*) AS N
FROM READ('source=https://raw.githubusercontent.com/vega/vega-datasets/main/data/barley.json',
          'format=json');

-- NOAA GHCN の公開 S3 オブジェクトからヘッダーなしの gzip 圧縮 CSV を読み込む
SELECT COUNT(*) AS N
FROM READ('source=s3://noaa-ghcn-pds/csv.gz/1763.csv.gz',
          'source.s3.auth=anonymous', 'source.s3.region=us-east-1',
          'source.s3.endpoint=https://s3.us-east-1.amazonaws.com',
          'source.s3.addressing_style=virtual',
          'format=csv', 'compression=gzip', 'header=false', 'auto_detect=false');
```

Barley JSON は 120 行、NOAA ファイルは 730 行を返します。公開ファイルが更新された場合や、サーバーからの外部接続が制限される場合は、ローカル実習で結果を再現してください。 [公開データ SQL](/assets/dbms/ja/9.0/dfq/remote-read/sql/public.sql) · [Vega Barley 原本](https://github.com/vega/vega-datasets/blob/main/data/barley.json) · [NOAA GHCN 公開データ](https://registry.opendata.aws/noaa-ghcn/)
