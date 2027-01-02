---
type: dbms
title: 入力ファイルの形式
weight: 40
toc: true
description: センサー記録、配列、ロボットのメッセージ、学習データなど、10 種類の形式で何が 1 行に相当するかを比較します。
nextstep: files/read/read-options
aliases:
  - /dbms/dfq/formats/
  - /dbms-9.0/dfq/formats/
---

{{< dbms_since "v9.0.0" >}}

**入力形式**はファイルのバイト列をレコードとフィールドに分ける規則です。CSV は区切り文字と改行で列と行を表し、Parquet は列ごとの値と型情報から行を構成します。この違いで読み取りオプションや結果の構造が変わります。

同じ `READ()` でも SQL の 1 行が表す単位は形式ごとに違います。例えば MCAP のメッセージ 1 件に数千バイトを含む場合も、JSON 1 文書が複数の測定行になる場合もあります。
集計する前に、下記で**行の単位**と**選択対象**を確認してください。

{{< dbms-cards >}}
files/read/inspect|ファイルの内容を調べる|DESC と mode=list で選択対象を確認
files/read/read-options|オプションを組み合わせる|target、project、type、row を使い分ける
files/read/multiple-files|複数の日付をまとめて分析|ファイル一覧、列の対応、圧縮形式を確認
files/export/formats|出力ファイルを開き直す|形式別に NULL と数値配列を復元
{{< /dbms-cards >}}

## 入力形式別の選び方 {#select-an-input-format}

同じ名前のオプションでも形式によってデフォルト値や使える組み合わせは異なります。[センサーファイル](/assets/dbms/ja/9.0/dfq/samples.zip)を DB サーバーに用意してください。
各ページの**目的別の早見表**から SQL の例と結果に移動できます。

| 形式 | 行または選択する対象 |
|---|---|
| [CSV](/ja/dbms/files/read/formats/csv/) | 区切り文字、ヘッダー、符号化、列型を組み合わせて行を読む |
| [TSV](/ja/dbms/files/read/formats/tsv/) | タブ区切り入力を独立した TSV 形式として読む |
| [JSON](/ja/dbms/files/read/formats/json/) | オブジェクトは 1 行、最上位の配列は要素ごとに 1 行として読み込む |
| [JSONL](/ja/dbms/files/read/formats/jsonl/) | 空でない各行を親レコードとして読み込む |
| [Parquet](/ja/dbms/files/read/formats/parquet/) | 宣言された列型とネストした STRUCT/LIST を維持して照会 |
| [NPY](/ja/dbms/files/read/formats/npy/) | NumPy 配列の dtype と shape に応じて SQL の行と列を構成 |
| [NPZ](/ja/dbms/files/read/formats/npz/) | ZIP 内の NPY 配列を選んで照会 |
| [MCAP](/ja/dbms/files/read/formats/mcap/) | ファイル内のメッセージ、トピック、スキーマ、添付ファイル、メタデータを選択 |
| [HDF5](/ja/dbms/files/read/formats/hdf5/) | データセットを 1 つ選択、または同じグループ直下のデータセットを列にまとめて取得 |
| [LeRobot](/ja/dbms/files/read/formats/lerobot/) | サーバーに配置した LeRobot v2.1 または v3.0 のディレクトリを 1 つのデータセットとして読み込む |

## 入力形式から出力形式へ {#choose-an-output-format-for-your-input}

`READ` は上記 10 形式に対応します。[`COPY TO FILE` の出力先となる 8 形式](/ja/dbms/files/export/formats/)には MCAP と LeRobot は含まれません。
この 2 形式は必要なデータを読み込んでから[別の形式に変換](/ja/dbms/files/export/conversion/)するか、[アプリケーションで画像のバイト列を取り出します](/ja/dbms/files/read/clients/#save-images)。

[フィールドのバイトを BINARY で読む](/ja/dbms/files/read/read-options/#binary-fields) · [MCAP から JPEG と PNG を取り出す](/ja/dbms/files/read/formats/mcap/#mcap-images)
