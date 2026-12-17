---
type: docs
title: '12.12.1 ファイルURIとHTTP(S)'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfq/remote-read/file-http/
---

{{< dbms_since "v9.0.0" >}}

同じCSVをサーバーファイルで確認し、続いてHTTPで照会します。HTTPSはサーバー証明書の
信頼チェーンとホスト名を検査します。実習証明書を信頼するには、生成したPEMをSYSの
呼び出しごとのオプションに指定するか、サーバーの既定CAを設定します。

## ローカルパスとfile URI

| 入力 | 解釈 |
|---|---|
| `/data/a%20b.csv` | ファイル名に文字列`%20`が含まれる |
| `file:///data/a%20b.csv` | URI内の空白を表し、`a b.csv`を開く |
| `file://localhost/data/events.csv` | サーバーのローカルファイルを開く |
| `file:///C:/data/events.csv` | WindowsサーバーのCドライブから開く |

通常の相対パスはサーバーの作業ディレクトリを基準に解釈します。ローカルfile URIでは
authorityを省略するか、`localhost`を使います。変換後のファイルにはディレクトリ権限と
OS権限を適用します。URIのpathは1回だけ解釈します。リモートオブジェクトキーの
バックスラッシュは`%5C`にエンコードします。SQL文字列内の単一引用符は2つ続けて書きます。

**既存のサーバーパスからCSVを読む**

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

**ファイルURIで同じCSVを読む**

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

**URIの空白を%20で表す**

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

**パス中の%20を文字列として使う**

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

## file URI で2ファイルを読む {#multi-file-uri}

[複数入力の実習](../#multi-lab)のファイルを使います。`file:///` のパスは DB サーバー上で解釈し、どちらの構文でも各 URI に同じデコード規則とディレクトリ権限が適用されます。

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

最初は ID 1～4、次は `n=4` と `total=100` を返します。`/data/*.csv` はファイルを探索しますが、`file:///data/*.csv`
は名前にアスタリスクがある1ファイルを指します。

## HTTP CSVとHTTPS Parquet

`format`と`type.*`を指定し、実習の2列を同じSQL型で比較できます。
HTTPSの例にある`source.tls.ca_file`を指定できるのはSYSです。一般ユーザーは管理者が
設定したサーバーCAとリモート読み取り権限を使用します。

**HTTPでCSVを読む**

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

**HTTPSでParquetを読む**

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

CSV を明示するか JSON 一覧を自動判定します。どちらも (1, 10) から (4, 40) までの4行を返します。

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

内容が同じでも別パスなら4行とも残ります。合計は `(10 + 20) × 2 = 60` です。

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

[HTTPS Parquet 2件と CA](../#https-union) · [署名付き URL](../s3/#signed-list)

### MCAP の HTTP 転送量を確認する {#mcap-transfer}

[件数の実習](../../formats/mcap/#count-messages)の `frame.mcap` をローカル HTTP サーバーから読みました。既定の一貫性と
`source.consistency=strong` で各1回実行し、HTTP サーバーログを確認した例です。

| 一貫性 | メッセージ数 | GET 要求 | 応答本文 |
|---|---:|---:|---:|
| 既定 | 201 | 1 | 811,715 B |
| `strong` | 201 | 1 | 811,715 B |

[`source_bytes`](../../operations/#source-bytes)
は同じ範囲の再読み取りも含むため、これだけでダウンロード回数は求められません。要求回数や応答サイズはサーバーと読み取り経路で変わります。`strong` は原本の一貫性を確認します。

## 照会範囲と原本の確認

`LIMIT 1`は結果を1行に制限します。転送量は部分読み込みの可否と照会に必要なデータ範囲で変わります。[リモートParquetの転送](../../operations/#remote-read-spool)を参照してください。

固定した原本を確認するには`source.consistency=strong`と提供されたSHA-256 revisionを
使います。revisionは`sha256:`の後に大文字の16進数64桁を指定します。
ハッシュが異なるファイルは`SOURCE_CHANGED`で検出できます。

**HTTP Parquetから1行を返す**

```sql
SELECT id, v
FROM READ(
    'source=http://127.0.0.1:18080/measurements.parquet',
    'format=parquet'
)
LIMIT 1;
```

**HTTP原本をSHA-256で確認する**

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

`http.sql`には集計、JSONL、RAW保存バイト、空のCSV・TSVヘッダー、許可されたアドレスへの
redirectの例もあります。RAWのTOTAL_BYTESは元のParquetのバイト長です。
URLのqueryはリモート要求に使い、fragmentは送信しません。
全例は`/tmp/dfq-read-lab/sql/http.sql`で実行します。失敗した場合は
[エラーと対処](../../troubleshooting/#remote-read-errors)を確認してください。

## 公開データでサーバーのインターネット接続を確認する

サーバーがインターネットに接続でき、公開証明書を信頼するCAが設定されていれば、
SYSセッションからVegaのBarley JSONとNOAA GHCNの公開S3データを読み取れます。
NOAAファイルはヘッダーなしのgzip CSVです。以下のクエリは公開アドレスを使用するため、
AWSアカウントは必要ありません。

```sql
-- 공개 Vega 데이터의 JSON 행 수
SELECT COUNT(*) AS N
FROM READ('source=https://raw.githubusercontent.com/vega/vega-datasets/main/data/barley.json',
          'format=json');

-- NOAA GHCN 공개 S3 객체에서 헤더 없는 gzip CSV 읽기
SELECT COUNT(*) AS N
FROM READ('source=s3://noaa-ghcn-pds/csv.gz/1763.csv.gz',
          'source.s3.auth=anonymous', 'source.s3.region=us-east-1',
          'source.s3.endpoint=https://s3.us-east-1.amazonaws.com',
          'source.s3.addressing_style=virtual',
          'format=csv', 'compression=gzip', 'header=false', 'auto_detect=false');
```

Barley JSONは120行、NOAAファイルは730行を返します。公開ファイルが更新された場合や、
サーバーからの外部接続が制限される場合は、ローカル実習で結果を再現してください。
[公開データSQL](/assets/dbms-9.0/dfq/remote-read/sql/public.sql) ·
[Vega Barley原本](https://github.com/vega/vega-datasets/blob/main/data/barley.json) ·
[NOAA GHCN公開データ](https://registry.opendata.aws/noaa-ghcn/)
