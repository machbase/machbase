---
type: docs
title: '13.4 出力形式別の使い方'
weight: 40
toc: true
aliases:
  - /dbms-8.9/dfe/formats/
---

{{< dbms_since "v8.9.0" >}}

各例では`mixed.csv`を別々のファイルに保存します。結果を利用するツールに合わせて形式を選びます。

| 形式 | 構造と用途 | 0行 |
| --- | --- | --- |
| [13.4.1 CSV](./csv/) | ヘッダー付きのカンマ区切りで表計算ソフトと連携 | ヘッダーのみ |
| [13.4.2 TSV](./tsv/) | コマンドライン向けのヘッダー付きタブ区切りテキスト | ヘッダーのみ |
| [13.4.3 JSON](./json/) | 文書全体を読むツール向けの単一のオブジェクト配列 | `[]` + LF |
| [13.4.4 JSONL](./jsonl/) | 逐次処理用に1行に1オブジェクト | 0バイト |
| [13.4.5 PARQUET](./parquet/) | 分析用に型を保持しZstdで圧縮する列形式 | スキーマのみ |
| [13.4.6 NPY](./npy/) | 各行が1レコードのリトルエンディアン、C順序の構造化配列 | shape (0,) |
| [13.4.7 NPZ](./npz/) | 列ごとのNPYをDEFLATEで圧縮したZIPファイル | 空の配列 |
| [13.4.8 HDF5](./hdf5/) | ルートグループで行次元を共有する非圧縮のチャンク化データセット | 空のデータセット |

## 8ファイルの検証

[13.1 はじめに](../getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

03-formats.sqlを1回実行します。サーバーで例を展開した場所からPython環境を用意して検証します。各行の末尾は`4 3 30 10.0`になります。

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
script="$PWD/python/verify_exports.py"
(cd /srv/export && python "$script")
```

[13.5 データ型とNULLの処理](../types/)

## 保存エラーの確認

8形式とも列名は一意である必要があります。次の例はINVALID_OPTIONになります。2列目の別名をreadingに変更して再実行します。

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
