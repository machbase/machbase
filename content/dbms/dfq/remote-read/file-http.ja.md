---
type: docs
title: '12.12.1 ファイルURIとHTTP(S)'
weight: 10
toc: true
aliases:
  - /dbms-8.9/dfq/remote-read/file-http/
---

{{< dbms_since "v8.9.0" >}}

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
[公開データSQL](/assets/dbms-8.9/dfq/remote-read/sql/public.sql) ·
[Vega Barley原本](https://github.com/vega/vega-datasets/blob/main/data/barley.json) ·
[NOAA GHCN公開データ](https://registry.opendata.aws/noaa-ghcn/)
