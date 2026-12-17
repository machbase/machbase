---
type: docs
title: '12.4 形式別の詳しい使い方'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfq/formats/
---

{{< dbms_since "v9.0.0" >}}

対応形式のオプション、制約、組み合わせ例を確認します。同じオプション名でも、
readerによって既定値と併用条件が異なります。形式を選んだ後、各ページの目的別一覧から
必要な例を探してください。

| 形式 | 選択の基準 |
|---|---|
| [CSV](./csv/) | 区切り文字、ヘッダー、符号化、列型を組み合わせて行を読む |
| [TSV](./tsv/) | タブ区切り入力を独立したTSV形式として読む |
| [JSON](./json/) | オブジェクトは1行、最上位配列は要素ごとの行として読む |
| [JSONL](./jsonl/) | 空でない各行を親レコードとして読む |
| [PARQUET](./parquet/) | 宣言列型と入れ子のSTRUCT/LISTを保って照会 |
| [NPY](./npy/) | NumPy配列のdtype・shapeに応じてSQL行と列を作る |
| [NPZ](./npz/) | ZIP内のNPY配列を選んで照会 |
| [MCAP](./mcap/) | メッセージ、トピック、スキーマ、添付、メタデータを選ぶ |
| [HDF5](./hdf5/) | dataset 1つ、または同じgroup直下のdataset群を列にまとめて照会 |
| [LeRobot](./lerobot/) | サーバー上のLeRobot v2.1/v3.0ディレクトリを1つのデータセットとして読む |

[フィールドのバイトを BINARY で読む](../read-options/#binary-fields) ·
[MCAP から JPEG と PNG を取り出す](./mcap/#mcap-images)
