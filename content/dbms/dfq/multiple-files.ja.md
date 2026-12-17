---
type: docs
title: '12.6 複数ファイルと圧縮ファイル'
weight: 60
toc: true
aliases:
  - /dbms-9.0/dfq/multiple-files/
---

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 では同じ方式でアクセスする複数のファイルを1回の `READ` で照会できます。日別の測定ファイルをテーブルに取り込まずに件数や合計を求められます。

## 入力方式の選択 {#input-methods}

| パスまたは URI | 単一ファイル | 複数の位置引数 | `sources=` | ファイルの探索 |
|---|:---:|:---:|:---:|---|
| 通常の絶対・相対パス | O | O | O | glob |
| [`file://`](../remote-read/file-http/#multi-file-uri) | O | O | O | — |
| [`http://`, `https://`](../remote-read/file-http/#multi-http) | O | O | O | — |
| [`ftp://`, `ftps://`, `tftp://`](../remote-read/ftp-tftp/#multi-ftp) | O | O | O | — |
| [`s3://`](../remote-read/s3/#s3-list) | O | O | O | [Parquet prefix](../remote-read/s3/#s3-parquet-prefix) |
| [署名付き HTTPS URL](../remote-read/s3/#signed-list) | O | O | O | — |

**1つの一覧には同じ方式、同じ形式、互換性のあるスキーマのファイルを指定します。** 表の同じ行にあっても HTTP と HTTPS、FTP と FTPS は別の方式です。通常パスと file
URI も混在できません。

URI の `*` はファイル一覧に展開されません。リモートの物理 RAW 読み取りは単一入力です。[異なる方式や形式の結合](../remote-read/#https-union)

## 2つの CSV をまとめて読む {#two-csv}

[リモート実習](../remote-read/#multi-lab)の `multi-1.csv` は ID 1、2、`multi-2.csv` は ID 3、4 を含みます。ヘッダーはいずれも `id,v` です。次の2文は同じ結果を返します。

```sql
SELECT id, v
FROM READ(
    '/tmp/dfq-read-lab/files/multi-1.csv',
    '/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;

SELECT id, v
FROM READ(
    'sources=/tmp/dfq-read-lab/files/multi-1.csv,/tmp/dfq-read-lab/files/multi-2.csv',
    'header=true'
)
ORDER BY id;
```

| id | v |
|---:|---:|
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |
| 4 | 40 |

明示リストは指定順に処理します。同じパスの重複指定はエラーです。別ファイルの同じ値は保持され集計にも含まれます。表示順は ORDER BY で指定します。

### 通常パスでの glob

```sql
SELECT id, v FROM READ('/tmp/dfq-read-lab/files/multi-[12].csv', 'header=true') ORDER BY id;
```

`multi-[12].csv` はこの2件だけを選択します。`multi-*.csv` では同じディレクトリの別の実習ファイルも対象になります。

### 基本サンプルでの比較

[基本サンプル](/assets/dbms-9.0/dfq/samples.zip)を `/srv/dfq` に展開して次の3文を比較します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-1.csv','/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv','union_by_name=true');
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ(
 '/srv/dfq/part-*.csv','union_by_name=true');
```

サンプルは各ファイル5行なので、集計結果は10と300です。明示リストは入力順、
globは準備したソート順を使います。表示順が必要なら外側にORDER BYを指定します。
ファイルごとのmeta.sourceとfilenameの対応も形式ごとに確認してください。

## 形式別の結合規則 {#format-rules}

| 形式 | 複数入力とスキーマの規則 |
|---|---|
| CSV/TSV | union_by_nameで名前を基準に結合。明示型と欠落列の規則を確認 |
| JSON/JSONL | 初出順でオブジェクトキーを結合。typeと標本範囲を確認 |
| NPY/NPZ/HDF5 | 型、shape、選択対象の互換条件を確認 |
| Parquet | 宣言スキーマの一致が必要。union_by_name=trueには非対応 |
| MCAP | 選択したトピックのメッセージのスキーマとフィールド型を確認します。 |
| LeRobot | rootは1つ。複数dataset rootの結合には非対応 |

通常の複数ファイルは最大4,096個、strong source集合は最大256個で、readerがさらに
小さい上限を持つ場合はそちらを優先します。スキーマに互換性がなければ、列名の並べ替えや
型の昇格を自動では行いません。

## 外部圧縮とコンテナー内部の圧縮

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv.gz',
 'compression=gzip','type.v=LONG','parallel=false');
```

CSV/TSV、JSON/JSONLはcompression=auto/none/gzip/zstdを使用します。
Parquetのcodec、NPZ member圧縮、MCAP chunk圧縮、HDF5 filterは各コンテナーのreaderが
処理します。一律にcompression=gzipを付けないでください。NPY/NPZの外部.gz wrappingには
対応しません。物理stored rawとsource revisionは、圧縮状態の保存バイトが基準です。

破損は、読み取った範囲や展開した範囲で見つかることがあります。LIMITで一部を正常に
読めても、ファイル全体や全memberの完全性を確認したことにはなりません。

## 複数ファイルの一括検証

[COPY FROM FILE](../../reference/sql/syntax/copy-syntax/#copy-from) でまとめて検証するとファイル間のキー重複も検出できます。
`SOURCE_ROW` は連続し、`START_LINE` はファイルごとに 1 から始まります。
