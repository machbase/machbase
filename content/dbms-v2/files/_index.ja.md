---
type: dbms-v2
title: ファイルの検索と出力
weight: 80
toc: true
description: テーブルを作成する前にファイルの中身を確認し、必要な行だけを変換して保存したり、クエリ結果をほかのアプリケーションに渡したりします。
---

{{< dbms_since "v9.0.0" >}} Standard

{{< v2-figure "file" >}}

| 用途 | SQL | 実習 |
|---|---|---|
| ファイルの型と列を確認 | [READ](/ja/dbms-v2/sql/syntax/read-syntax/) | [初めての CSV クエリ](/ja/dbms-v2/getting-started/first-file/) |
| テーブルに直接取り込む | [COPY FROM FILE](/ja/dbms-v2/sql/syntax/copy-syntax/#copy-from) | [列名で対応付ける](/ja/dbms-v2/ingestion/copy/) |
| 選んだ行だけを保存 | [INSERT SELECT](/ja/dbms-v2/sql/syntax/dml-syntax/#insert-select) | [条件と別名を使用](/ja/dbms-v2/ingestion/transform/) |
| 結果を別のアプリケーションに渡す | [COPY TO FILE](/ja/dbms-v2/sql/syntax/copy-syntax/#copy-to) | [分析用のファイルを作成](/ja/dbms-v2/files/export/getting-started/) |

## ファイルの場所と形式 {#file-locations-and-formats}

{{< v2-cards >}}
files/read/formats|入力形式を選ぶ|CSV、JSON、Parquet、ロボット向け MCAP・LeRobot
files/export/formats|保存形式を選ぶ|型を保って読み戻す方法と配列を要素別に保存する方法
files/read/remote-read|リモートファイルを読む|HTTP、S3、FTP、複数ファイルの入力
files/export/conversion|形式を変換する|必要な列だけを別のファイルに出力
{{< /v2-cards >}}

READ の位置引数、SQL のオプション文字列、ユーザー権限は個別に指定します。まず[同じプロトコルのファイル一覧](/ja/dbms-v2/files/read/multiple-files/)と[リモートの読み取り権限](/ja/dbms-v2/files/read/operations/)を確認します。
