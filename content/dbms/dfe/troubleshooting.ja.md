---
type: docs
title: '13.12 トラブルシューティングと制限事項'
weight: 120
toc: true
aliases:
  - /dbms-8.9/dfe/troubleshooting/
---

{{< dbms_since "v8.9.0" >}}

Linux、macOS、WindowsのStandard Editionで利用できます。
Parquet出力にはArrow、HDF5出力にはHDF5ライブラリ、リモート保存にはlibcurlを含むビルドが必要です。

[13.2 COPYの構文と保存モード](../syntax/) · [13.4 出力形式別の使い方](../formats/) · [13.11 権限と運用](../operations/)

| 診断 | 対処 |
| --- | --- |
| INVALID_OPTION | 句の順序、モード、型、精度、別名、S3オプションを確認します。 |
| ACCESS_DENIED | 入出力権限、接続先、認証情報の取得元、ファイル権限を確認します。 |
| DESTINATION_EXISTS | 既存ファイルや最終条件付き作成の競合には新しい名前を使います。 |
| LIMIT_EXCEEDED | 結果を減らすか、一時領域の上限とS3パート数を確認します。 |
| IO_ERROR | ディスク、文字コード、TLS、応答を確認します。通常のHTTP 409、REPLACEの409・412、S3途中の失敗はアップロードエラーです。 |
| COMPLETION_UNKNOWN | 保存済みの可能性があります。再試行前にオブジェクトの存在、内容、バージョンを確認します。 |

## よくあるエラーの再現

[09-errors.sql](/assets/dbms-8.9/dfe/sql/09-errors.sql)

01と03の後に1文ずつ実行します。順番に既存ファイルの競合、ローカルモードの構文エラー、NPZオプションの競合になります。

```sql
COPY (SELECT 2 AS id) TO FILE '/srv/export/hello.csv' FORMAT CSV;
COPY (SELECT 2 AS id) TO FILE '/srv/export/invalid.csv' FORMAT CSV MODE REPLACE;
SELECT * FROM READ('/srv/export/out.npz', 'format=npz',
                   'arrays_as_columns=true', 'array=id');
```

列名の重複はINVALID_OPTIONになります。2列目に別名を付けてください。

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
