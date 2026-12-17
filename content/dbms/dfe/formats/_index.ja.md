---
type: docs
title: '13.4 出力形式別の使い方'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfe/formats/
---

{{< dbms_since "v9.0.0" >}}

基本例では`mixed.csv`を別々のファイルに保存します。結果を利用するツールに合わせて形式を選びます。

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

## 数値配列の保存と復元 {#array-formats}

| 形式 | 配列の保存方法 | READ 設定 |
|---|---|---|
| [CSV](./csv/#array-export), [TSV](./tsv/#array-export) | 引用符で囲んだ JSON 配列 | `header=true`, `null_values=NULL`, `project.a=a`, `type.a=DOUBLE[3]` |
| [JSON](./json/#array-export), [JSONL](./jsonl/#array-export) | JSON 配列 | `project.a=a`, `type.a=DOUBLE[3]` |
| [Parquet](./parquet/#array-export) | LIST | `format=parquet` |
| [HDF5](./hdf5/#array-export) | ARRAY / VLEN | `format=hdf5`, `group=/` |
| [NPY](./npy/#array-export) | 構造化配列と長さ | `format=npy` |
| [NPZ](./npz/#array-export) | values, offsets, validity, schema | `format=npz`, `arrays_as_columns=true` |

[センサーの例](../types/#sensor-example)の `a DOUBLE[3]`
に対応します。4つのバイナリ形式は整数の符号と幅（16・32・64ビット）、浮動小数点数の幅（32・64ビット）、宣言上限を保存します。
テキストでは実際の長さだけで元の上限を特定できないため、READ で型と上限を指定します。

## 8ファイルの検証

[13.1 はじめに](../getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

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
