---
type: dbms
title: 出力形式と検証方法
weight: 40
toc: true
description: 8 種類のファイル構造と結果が空の場合の出力を比較し、同じセンサーファイルを SQL と Python で集計して確かめます。
nextstep: files/export/types
aliases:
  - /dbms/dfe/formats/
  - /dbms-9.0/dfe/formats/
---

{{< dbms_since "v9.0.0" >}}

**出力形式**は列名、型、値をファイルにどう記録するかを決めます。CSV は行をテキストで渡すため、数値や時刻を読む側の解釈を合わせます。Parquet は列単位でデータを保存し、型情報も渡します。

設備レポートを読み直すときも**実測値 0 と NULL**、**日付と時刻**、**数値配列の長さ**が保たれる必要があります。受け取るツールと保持する情報の両方に合わせて形式を選びます。

| 利用方法 | 形式の候補 |
|---|---|
| 行と列をテキストで確認 | CSV、TSV。区切り文字と引用規則を先に確認 |
| Web サービスへ 1 文書を送信、または 1 行ずつ処理 | 文書全体は JSON、レコード単位なら JSONL |
| SQL NULL と固定小数点数を保持 | Parquet。読み込み環境に Arrow のサポートが必要 |
| Python で 1 配列または列ごとの配列を分析 | 構造化配列 1 つは NPY、列ごとの NPY の集合は NPZ |
| データセットごとに数値波形と有効性を保存 | HDF5。配列のマスクと実際の長さを確認 |

## 結果が 0 行の場合 {#empty-output}

正常に完了しても対象が空の場合があります。`No row saved.` と表示されてファイルが作成されるのは正常です。下表で形式ごとの空の出力を確認してください。

| 形式 | 構造と用途 | 0 行 |
| --- | --- | --- |
| [CSV](/ja/dbms/files/export/formats/csv/) | ヘッダー付きのカンマ区切りで表計算ソフトと連携 | ヘッダーのみ |
| [TSV](/ja/dbms/files/export/formats/tsv/) | コマンドライン向けのヘッダー付きタブ区切りテキスト | ヘッダーのみ |
| [JSON](/ja/dbms/files/export/formats/json/) | JSON 文書全体を読み込むツール向けの単一のオブジェクト配列 | `[]` + LF |
| [JSONL](/ja/dbms/files/export/formats/jsonl/) | 1 行 1 オブジェクトで順次処理 | 0 バイト |
| [Parquet](/ja/dbms/files/export/formats/parquet/) | 分析用の型情報と Zstd 圧縮を備えた列指向形式 | スキーマのみ |
| [NPY](/ja/dbms/files/export/formats/npy/) | 1 行 1 レコード、リトルエンディアンの C 順構造化配列 | shape (0,) |
| [NPZ](/ja/dbms/files/export/formats/npz/) | 列ごとの NPY ファイルを DEFLATE 圧縮した ZIP | 空の配列 |
| [HDF5](/ja/dbms/files/export/formats/hdf5/) | ルートグループで行次元を共有する非圧縮のチャンク化データセット | 空のデータセット |

## 数値配列の保存と復元 {#array-formats}

| 形式 | 配列の保存方法 | READ 設定 |
|---|---|---|
| [CSV](/ja/dbms/files/export/formats/csv/#array-export), [TSV](/ja/dbms/files/export/formats/tsv/#array-export) | 引用符で囲んだ JSON 配列 | `header=true`, `null_values=NULL`, `project.a=a`, `type.a=DOUBLE[3]` |
| [JSON](/ja/dbms/files/export/formats/json/#array-export), [JSONL](/ja/dbms/files/export/formats/jsonl/#array-export) | JSON 配列 | `project.a=a`, `type.a=DOUBLE[3]` |
| [Parquet](/ja/dbms/files/export/formats/parquet/#array-export) | LIST | `format=parquet` |
| [HDF5](/ja/dbms/files/export/formats/hdf5/#array-export) | ARRAY / VLEN | `format=hdf5`, `group=/` |
| [NPY](/ja/dbms/files/export/formats/npy/#array-export) | 構造化配列と長さ | `format=npy` |
| [NPZ](/ja/dbms/files/export/formats/npz/#array-export) | values, offsets, validity, schema | `format=npz`, `arrays_as_columns=true` |

[センサーの例](/ja/dbms/files/export/types/#sensor-example)の `a DOUBLE[3]` を使います。
バイナリ 4 形式は整数の符号と 16・32・64 ビットの幅、浮動小数点の 32・64 ビットの幅、配列の宣言上限を保存します。テキスト形式では実際の長さから元の上限を特定できないので、READ で型と上限を指定してください。

## 8 個のファイルを確認する {#check-all-eight-files}

`mixed.csv` を複数の形式で保存してすべて Python で読み込みます。[センサー配列](/ja/dbms/files/export/#array-lab)用の `sensor.*` ファイルとは異なり、この例では `id` と `v` の 2 つの**スカラー列**を含む `out.*` ファイルを使います。

[はじめに](/ja/dbms/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

[実習用ファイル一式](/assets/dbms-9.0/dfe/sql-examples.zip)の `03-formats.sql` を 1 回実行します。
形式別の例ですでに作成したファイルと重ならないように、空の実習ディレクトリを使います。サーバーで実習ファイルを展開した場所に移動し、次のコマンドを実行します。

```bash
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
script="$PWD/python/verify_exports.py"
(cd /srv/export && python "$script")
```

8 形式の各行の末尾が `4 3 30 10.0` になります。全 4 行のうち ID 2 は測定値が NULL のため 3 件だけを集計し、ID 4 の 0 は平均に含めます。
件数が合って平均だけ異なる場合は[データ型と NULL の扱い](/ja/dbms/files/export/types/)を確認してください。

## 保存エラーの確認 {#check-a-failed-export}

8 形式とも列名は一意である必要があります。次の例は INVALID_OPTION で失敗します。2 番目の別名を reading に変更して再度実行してください。

```sql
COPY (SELECT 1 AS id, 2 AS id) TO FILE '/srv/export/duplicate.json' FORMAT JSON;
```
