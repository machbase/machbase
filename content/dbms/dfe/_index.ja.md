---
type: docs
title: '13. DFE(DIRECT FILE EXPORT)'
weight: 130
toc: true
aliases:
  - /dbms-8.9/dfe/
---

{{< dbms_since "v8.9.0" >}}

DFE（Direct File Export）はSELECTの結果を1つのファイルまたはオブジェクトに保存します。COPYでテーブル、ビュー、集計結果、別のファイルから読み取った行を出力できます。

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;
```

Linux、macOS、WindowsのStandard Editionで利用できます。
Parquet出力にはArrow、HDF5出力にはHDF5ライブラリ、リモート保存にはlibcurlを含むビルドが必要です。

最初のファイルは13.1で作成します。CSVからParquetへの変換は13.8、DB内のデータの抽出は13.9を参照してください。

## 目次

- [13.1 はじめに](./getting-started/)
- [13.2 COPYの構文と保存モード](./syntax/)
- [13.3 ローカルファイルとfile URI](./local/)
- [13.4 出力形式別の使い方](./formats/)
- [13.5 データ型とNULLの処理](./types/)
- [13.6 S3へのオブジェクト保存](./s3/)
- [13.7 HTTPS PUT](./https/)
- [13.8 DFQとDFEによるファイル変換](./conversion/)
- [13.9 テーブルデータの抽出と分析結果の保存](./table-export/)
- [13.10 アプリケーションでのCOPY実行](./clients/)
- [13.11 権限と運用](./operations/)
- [13.12 トラブルシューティングと制限事項](./troubleshooting/)

[実習用CSVファイル](/assets/dbms-8.9/dfe/samples.zip) · [SQLとPythonの例](/assets/dbms-8.9/dfe/sql-examples.zip)

[DFQ](/ja/dbms/dfq/) · [COPY SQL](/ja/dbms/reference/sql/syntax/copy-syntax/)
