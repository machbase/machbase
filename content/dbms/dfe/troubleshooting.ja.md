---
type: docs
title: '13.12 トラブルシューティングと制限事項'
weight: 120
toc: true
aliases:
  - /dbms-9.0/dfe/troubleshooting/
---

{{< dbms_since "v9.0.0" >}}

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

[09-errors.sql](/assets/dbms-9.0/dfe/sql/09-errors.sql)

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

## 配列の保存と復元のエラー {#array-errors}

[配列の実習](../#array-lab)でファイルを作成後、[13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql)
を1文ずつ実行します。COPY 失敗後に実習用テーブルを削除します。

```sql
CREATE LOG TABLE DOC_DEC (v DECIMAL(12,4)[3]);
COPY (SELECT v FROM DOC_DEC) TO FILE '/srv/export/reject.h5' FORMAT HDF5;
DROP TABLE DOC_DEC;
```

ここでの `ERR-02849 COPY INVALID_OPTION` は DECIMAL 配列が対象外のためです。精度を保つには各要素をスカラーの DECIMAL 列として出力します。

```sql
SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[2]');
```

```text
ERR-02848: READ LIMIT_EXCEEDED: ARRAY length exceeds 2
```

先頭行は3要素で `DOUBLE[2]` の上限を超えます。`DOUBLE[3]` に変更します。テキストではフィールド名の大小文字と JSON 配列の構文も確認します。

- テキスト出力前に非有限値を確認します。2⁵³ を超える整数は丸めを防ぐため整数として読みます。
- HDF5 マスクや NumPy の長さ・オフセットが破損した場合は再出力します。補助フィールドは削除・改名しないでください。
- 大きな配列では[メモリと一時ディスク](../operations/)の空きを確認し、範囲を絞って再実行します。
