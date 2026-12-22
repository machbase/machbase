---
type: dbms
title: ファイルの共有・照会・出力
weight: 80
toc: true
description: STAGE でファイルの場所を共有し、READ で分析して COPY で結果を保存します。
nextstep: files/stage
---

{{< dbms_since "v9.0.0" >}} Standard

DB サーバーに毎日 CSV が届くとします。管理者が入力フォルダーを読み取り専用で共有すると、分析担当者はその日の測定値を照会し、センサーごとの平均を別のフォルダーに保存できます。

{{< dbms-cards columns="3" >}}
files/stage|① 共有 · STAGE|場所に名前を付け、利用者ごとに読み書きを許可
files/read|② 照会 · READ|テーブルを作る前に元のファイルを SQL で分析
files/export|③ 出力 · COPY TO FILE|必要な列や集計結果を新しいファイルに保存
{{< /dbms-cards >}}

{{< dbms-figure "stage" >}}

[センサー CSV の実習](/ja/dbms/files/stage/quick-start/)で、共有から Parquet 出力までを試せます。サーバーのパスや URI に直接アクセスする権限があれば、ステージの登録は省略できます。

## 目的に合う SQL {#file-tasks}

| 用途 | SQL | 実習 |
|---|---|---|
| 共有されたファイルを探す | [LIST STAGE](/ja/dbms/sql/syntax/stage-syntax/#list) | [一覧とページ送り](/ja/dbms/files/stage/listing/) |
| フォルダー探索とファイル名検索 | [SELECT・READ](/ja/dbms/sql/syntax/stage-syntax/#directory-select) | [ファイル一覧の操作](/ja/dbms/files/stage/listing/#explorer) |
| ファイルの型と列を確認 | [READ](/ja/dbms/sql/syntax/read-syntax/) | [初めての CSV クエリ](/ja/dbms/getting-started/first-file/) |
| テーブルに直接取り込む | [COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from) | [列名で対応付ける](/ja/dbms/ingestion/copy/) |
| 選んだ行だけを保存 | [INSERT SELECT](/ja/dbms/sql/syntax/dml-syntax/#insert-select) | [条件と別名を使用](/ja/dbms/ingestion/transform/) |
| 結果を別のアプリケーションに渡す | [COPY TO FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-to) | [分析用のファイルを作成](/ja/dbms/files/export/getting-started/) |

[サンプル一式](/assets/examples/all.zip)の `sample.csv` には列名があり、`mqtt.csv` にはありません。時刻の単位も異なります。読み込み前に列と単位を確認します。

{{< sector-links "sample" >}}

## ファイルの場所と形式 {#file-locations-and-formats}

{{< dbms-cards >}}
files/read/formats|入力形式を選ぶ|CSV、JSON、Parquet、ロボット向け MCAP・LeRobot
files/export/formats|保存形式を選ぶ|型を保って読み戻す方法と配列を要素別に保存する方法
files/read/remote-read|リモートファイルを読む|HTTP、S3、FTP、複数ファイルの入力
files/export/conversion|形式を変換する|必要な列だけを別のファイルに出力
{{< /dbms-cards >}}

READ の位置引数、SQL のオプション文字列、ユーザー権限は個別に指定します。まず[同じプロトコルのファイル一覧](/ja/dbms/files/read/multiple-files/)と[リモートの読み取り権限](/ja/dbms/files/read/operations/)を確認します。
