---
type: dbms
title: READ でファイルを直接照会する
weight: 10
toc: true
description: データベースに取り込む前にファイルの列名、型、値を確認して必要なデータだけを選びます。
nextstep: files/read/getting-started
aliases:
  - /dbms/dfq/
  - /dbms-9.0/dfq/
---

{{< dbms_since "v9.0.0" >}}

PC のファイルは [PUT で個人領域に転送](/ja/dbms/stage/transfer/)して照会できます。Machbase 9.0 Standard Edition の `READ()` はファイルをテーブルのように読み込めます。
元ファイルを直接クエリするこの機能を **DFQ（Direct File Query）** と呼びます。

## 読み進め方 {#reading-order}

{{< dbms-cards >}}
files/read/getting-started|初めての CSV クエリ|ファイルを準備し、測定値 5 件の合計 150 を確認
files/read/inspect|初めて扱うファイルを調べる|NPZ の配列名、HDF5 のパス、SQL に返る列を調べる
files/read/remote-read|リモートストレージへの接続|HTTPS・S3・FTP の接続先とサーバー側の権限を確認
files/read/troubleshooting|欠落した行を探す|入力元のエラーとテーブル制約違反を切り分ける
{{< /dbms-cards >}}

## 結果の使い方を選ぶ {#choose-destination}

{{< dbms-path "ファイルのクエリ手順" "サーバーのパス・URI" "構造を確認" "READ で列選択" "SELECT で分析" >}}

| 得たい結果 | 使用する方法 | 確認事項 |
|---|---|---|
| ファイルの一部を画面で確認 | [`SELECT … FROM READ(…)`](/ja/dbms/files/read/read-options/) | サーバーのファイルアクセス権限と結果の型 |
| センサーファイルと保存済み実測値を比較 | [ファイルとテーブルの時系列結合](/ja/dbms/files/read/analysis-load/#read-storage-join) | 機器キーと基準時刻の単位 |
| CSV をそのままテーブルに取り込む | [`VALIDATE COPY` と `COPY … FROM FILE`](/ja/dbms/ingestion/validate-load/) | 拒否された行と実際のコミット状態 |
| 必要な行と列だけを取り込む | [`INSERT … SELECT`](/ja/dbms/files/read/analysis-load/#store-selected) | 列順、変換式、キーの競合 |
| CSV を Parquet に変換して保存 | [`COPY (SELECT …) TO FILE`](/ja/dbms/files/export/conversion/) | 入力と出力に異なるパスを指定 |
| カメラ画像のバイト列を取得 | [バイナリ実習](#binary-lab) | メッセージ本体、添付ファイル、生のピクセルを区別 |

データがファイルではなくテーブルの TEXT 列や BINARY 列にある場合は [SQL の結果を入力に使います](/ja/dbms/files/read/sql-source/)。
各ファイルに同じオプションが使えるかは[複数ファイルと圧縮ファイル](/ja/dbms/files/read/multiple-files/)で確認してください。

## 構成 {#contents}

| 参照先 | 内容 |
|---|---|
| [ステージでファイルを探す](/ja/dbms/stage/#shared) | 共有名、相対パス、アクセス権 |
| [はじめに](/ja/dbms/files/read/getting-started/) | サーバーの実習ファイル、接続、権限、最初の SELECT |
| [ファイル構造と列の確認](/ja/dbms/files/read/inspect/) | DESC, SOURCE MAP, schema, inspect |
| [READ の共通の使い方](/ja/dbms/files/read/read-options/) | 入力構文、共通オプション、返却モード、型 |
| [形式別の使い方](/ja/dbms/files/read/formats/) | 10 種類の入力形式のオプション、SQL の組み合わせと想定結果 |
| [構造化された値と原データの抽出](/ja/dbms/files/read/extract/) | フィールド、配列、ノード、追加列、原文のチャンク |
| [複数ファイルと圧縮ファイル](/ja/dbms/files/read/multiple-files/) | 通常のパス、URI リスト、glob、形式ごとの結合規則、圧縮 |
| [SQL の結果を入力として読む](/ja/dbms/files/read/sql-source/) | TEXT/BINARY セル、スキーマ推論、READ_INFER |
| [分析とテーブルへの取り込み](/ja/dbms/files/read/analysis-load/) | 条件、JOIN、集計、TEXT、INSERT SELECT、ファイル観測と保存テーブルの時間 JOIN |
| [アプリケーションでの結果取得](/ja/dbms/files/read/clients/) | Python ストリーミング、メタデータ、部分読み取り |
| [権限と運用](/ja/dbms/files/read/operations/) | ディレクトリ権限、一貫性、リソース、キャンセル |
| [トラブルシューティングと対応範囲](/ja/dbms/files/read/troubleshooting/) | エラーの原因と対処、形式のサポート表 |
| [ローカル URI とリモートファイルの読み込み](/ja/dbms/files/read/remote-read/) | file URI、HTTP(S)、FTP(S)、TFTP、S3 の単一・複数ファイル実習 |
| [取り込み前の検証とエラー行の再処理](/ja/dbms/ingestion/validate-load/) | VALIDATE COPY, BY NAME, ON ERROR IGNORE, V$INSERT_ERRORS |

サーバーに[実習ファイル](/assets/dbms/ja/9.0/dfq/samples.zip)を用意してから始めます。形式ごとに目的別の例があり、正常時とエラー時の SQL をダウンロードできます。

[入力形式別の SQL 例一式](/assets/dbms/dfq/sql-examples.zip)も利用できます。各形式のフォルダーの**最後の 2 ファイルは意図的にエラーを起こす例**です。
正常な結果を確認してから、エラー例を 1 文ずつ実行してください。

## バイナリ実習 {#binary-lab}

[実習用 ZIP](/assets/dbms/ja/9.0/dfq/binary/samples.zip) を DB サーバーの空の `/srv/dfq/binary` に展開します。
Python を別の端末で実行する場合は同じ ZIP をそちらにも展開します。サーバーの実行ユーザーには読み取り権限が必要です。

1. `01-mcap-binary.sql` で[個別フィールドとメッセージ全体](/ja/dbms/files/read/extract/#binary-or-raw)を比較します。`frame.mcap` の最初の画像フィールドはテスト用の 4 バイトだけで、画像ファイルとして開くことはできません。
2. `02-attachments.sql` と `03-camera.sql` を使用して `robot.mcap` の [JPEG と PNG](/ja/dbms/files/read/formats/mcap/#mcap-images) を見つけ、[Python で保存](/ja/dbms/files/read/clients/#save-images)します。
3. `04-formats.sql` で[形式別のバイト](/ja/dbms/files/read/read-options/#binary-fields)を比較します。`05-insert.sql` は[実習テーブル](/ja/dbms/files/read/analysis-load/#camera-binary)を作成・削除します。`06-errors.sql` は[エラー確認用](/ja/dbms/files/read/troubleshooting/#binary-errors)です。

次のコマンドはファイルを展開したディレクトリで実行します。サーバーが別のホストにある場合やポートがデフォルトと異なる場合は[接続オプション](/ja/dbms/files/read/clients/#save-images)を指定してください。

```bash
python3 -m pip install -r requirements.txt
python3 verify_binary.py
```

`verify_binary.py` は各形式のバイト列をサンプルファイルと比較します。DB サーバーが読むファイルのルートは `--root` で指定します。
