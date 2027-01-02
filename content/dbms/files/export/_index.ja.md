---
type: dbms
title: COPY TO FILE でファイルに出力する
weight: 20
toc: true
description: クエリ結果をファイルに保存し、別のアプリケーションで開いて行数と値が一致するか確認します。
nextstep: files/export/getting-started
aliases:
  - /dbms/dfe/
  - /dbms-9.0/dfe/
---

{{< dbms_since "v9.0.0" >}}

**ファイル出力**（DFE、Direct File Export）は `COPY … TO FILE` で 1 回の照会結果を 1 つのファイルまたはオブジェクトに保存します。`SELECT` で必要な行と列だけを選ぶことも、数千件をセンサー別の平均数行にまとめることもできます。

出力ファイルにはその時点の結果が残ります。後から追加された行を含めるには対象期間を再照会し、新しいレポートを作成します。

{{< dbms-path "出力の流れ" "行を選択" "列名と型を確認" "COPY TO FILE" "保存件数を照合" >}}

共有フォルダーに保存する場合は[ステージへの出力と再照会](/ja/dbms/stage/quick-start/#export)を参照してください。作成には `WRITE`、結果の確認には `READ` が必要です。

## 出力したい内容を選ぶ {#choose-an-export-task}

{{< dbms-cards >}}
files/export/getting-started|CSV に 1 行保存|パスと権限を確認し、保存したファイルを読み込む
files/export/table-export|機器別のレポート|機器 A・B の測定値と平均を 1 ファイルにまとめる
files/export/conversion|ファイル形式の変換|テーブルに取り込まず CSV から Parquet と JSON へ変換
files/export/formats|出力形式を選ぶ|文字列、NULL、日付、数値配列の表現を分析ツールに合わせる
{{< /dbms-cards >}}

## 1 文でのデータの流れ {#data-flow-in-a-single-statement}

次の例では `COPY` の**括弧内**にファイルに保存するデータを指定します。`TO FILE` の後は DB サーバーが書き込むパス、`FORMAT` の後は保存形式です。
ファイルが存在する場合は新しい名前を選んでください。[最初の実習](/ja/dbms/files/export/getting-started/)と同じパスを使うので、実行は 1 回だけにします。

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;
```

| 入力元 | 結果 | SQL |
|---|---|---|
| テーブル・ビュー | ファイル 1 個 | `COPY (SELECT …) TO FILE …` |
| ファイル | 結果行 | [`SELECT … FROM READ(…)`](/ja/dbms/files/read/) |
| ファイル | 別ファイル | [`COPY (SELECT … FROM READ(…)) TO FILE …`](/ja/dbms/files/export/conversion/) |
| ファイル | テーブル | [`COPY … FROM FILE …`](/ja/dbms/sql/syntax/copy-syntax/#copy-from) |

Linux、macOS、Windows の Standard Edition で使用できます。Parquet は Arrow、HDF5 は HDF5 ライブラリ、リモート保存は libcurl を組み込んだビルドが必要です。
ローカルへの出力では、デフォルトで新規ファイルを作成し、既存ファイルは上書きしません。

## 目次 {#contents}

- [はじめに](/ja/dbms/files/export/getting-started/)
- [COPY の基本構文と書き込みモード](/ja/dbms/files/export/syntax/)
- [ローカルファイルと file URI](/ja/dbms/files/export/local/)
- [出力形式別の使い方](/ja/dbms/files/export/formats/)
- [データ型と NULL の扱い](/ja/dbms/files/export/types/)
- [S3 へのオブジェクト保存](/ja/dbms/files/export/s3/)
- [HTTPS PUT](/ja/dbms/files/export/https/)
- [DFQ と DFE によるファイル変換](/ja/dbms/files/export/conversion/)
- [テーブルデータの抽出と分析結果の保存](/ja/dbms/files/export/table-export/)
- [アプリケーションから COPY を実行する](/ja/dbms/files/export/clients/)
- [権限と運用](/ja/dbms/files/export/operations/)
- [トラブルシューティングと対応範囲](/ja/dbms/files/export/troubleshooting/)

[実習用 CSV ファイル](/assets/dbms-9.0/dfe/samples.zip) · [SQL と Python の例](/assets/dbms-9.0/dfe/sql-examples.zip)

[DFQ](/ja/dbms/files/read/) · [COPY SQL](/ja/dbms/sql/syntax/copy-syntax/)

## 数値配列の保存と復元 {#array-lab}

[SQL と Python の実習ファイル](/assets/dbms-9.0/dfe/sql-examples.zip)を展開し、DB サーバー上に書き込み可能な空の `/srv/export` を用意します。
実習専用の DB で `DOC_SENSOR` と `DOC_DEC` が未使用であることを確認してください。以下は**すべての形式をまとめて検証する**手順です。
形式別の例と出力ファイル名が重なるので、どちらか一方を選んでください。

| 確認する内容 | 実行範囲 |
|---|---|
| 1 つの形式で保存 | [テーブルの作成と入力](/ja/dbms/files/export/types/#sensor-example)まで実行 → [形式別の `COPY` と `READ`](/ja/dbms/files/export/formats/#array-formats) → 作成したテーブルを削除 |
| 8 形式とファイル間変換を比較 | 下記の SQL 10～12 を実行。10 でサンプルテーブルを作成・削除するので、11 以降は**ファイルのみ**を使用 |

4 つの入力は `[1,NULL,3]`、`[]`、配列全体が NULL の値、`[1,2]` です。長さはそれぞれ 3、0、NULL、2 になります。

1. [10-array-export.sql](/assets/dbms-9.0/dfe/sql/10-array-export.sql) で[センサー配列](/ja/dbms/files/export/types/#sensor-example)を 8 形式に保存します。スクリプトの最後で実習テーブルを削除します。
2. [11-array-read.sql](/assets/dbms-9.0/dfe/sql/11-array-read.sql) で各ファイルを読み込み、配列長が ID 順に 3、0、NULL、2 になることを確認します。
3. [12-array-conversion.sql](/assets/dbms-9.0/dfe/sql/12-array-conversion.sql) で[3 ファイルを変換](/ja/dbms/files/export/conversion/#convert-array)します。下のコマンドは実習ファイルを展開したディレクトリで実行します。11 ファイルそれぞれに `OK` が表示されます。

```bash
python3 -m pip install -r requirements.txt
python3 python/verify_arrays.py /srv/export
```

[13-array-errors.sql](/assets/dbms-9.0/dfe/sql/13-array-errors.sql) は意図的にエラーを起こす例です。
[エラー確認の手順](/ja/dbms/files/export/troubleshooting/#array-errors)に従い、1 文ずつ実行します。
再実行には新しい出力パスを使ってください。
