---
type: docs
title: '12.6 複数ファイルと圧縮ファイル'
weight: 60
toc: true
aliases:
  - /dbms-8.9/dfq/multiple-files/
---

{{< dbms_since "v8.9.0" >}}

対応するローカル入力ではファイル一覧とglobを使えます。S3 Parquetは[オブジェクト一覧とprefix探索](../remote-read/s3/#s3-parquet-multiple)に対応します。複数ファイルを読む前に、形式ごとのスキーマ互換性と圧縮の対応を確認してください。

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

| 形式 | 複数入力とスキーマの規則 |
|---|---|
| CSV/TSV | union_by_nameで名前を基準に結合。明示型と欠落列の規則を確認 |
| JSON/JSONL | 初出順でオブジェクトキーを結合。typeと標本範囲を確認 |
| NPY/NPZ/HDF5 | 型、shape、選択対象の互換条件を確認 |
| Parquet | 宣言スキーマの一致が必要。union_by_name=trueには非対応 |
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
