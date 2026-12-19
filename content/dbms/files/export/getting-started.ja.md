---
type: dbms
title: 初めての CSV 出力と再読み込み
weight: 10
toc: true
description: 保存したファイルを読み込み、NULL と 0 が混在する測定値の行数と平均を照合します。
nextstep: files/export/local
aliases:
  - /dbms/dfe/getting-started/
  - /dbms-9.0/dfe/getting-started/
---

{{< dbms_since "v9.0.0" >}}

DB サーバーの `/srv/export/hello.csv` に 1 行を書き込み、読み直します。最初の例に元ファイルは不要です。ほかの形式も試す場合は、次の 2 ファイルを用意してください。

| ダウンロード | 展開後の内容 | 必要な場面 |
|---|---|---|
| [実習用 CSV](/assets/dbms-9.0/dfe/samples.zip) | `samples/mixed.csv`, `samples/events.csv` | NULL と数値 0 の比較、機器別の集計 |
| [実習用 SQL と Python](/assets/dbms-9.0/dfe/sql-examples.zip) | `sql/`, `python/`, `requirements.txt` | SQL の一括実行、8 形式の検証、センサー配列の確認 |

## サーバーに実習用ディレクトリを用意する {#prepare-export}

Linux サーバーで 2 つの ZIP を**同じ空のディレクトリ**に展開し、そこで次のコマンドを実行します。`/srv/export` には新しいディレクトリが必要です。
作成権限がない場合はすべての例の `/srv/export` を管理者が用意したパスに置き換えます。Windows ではドライブ文字を含む[絶対パス](/ja/dbms/files/export/local/)を指定します。

```bash
mkdir /srv/export && cp samples/*.csv /srv/export/
```

DB サーバーの実行 OS アカウントに読み書きの権限が必要です。一般の DB ユーザーにはディレクトリの [READ 権限と COPY 権限](/ja/dbms/files/export/operations/)も必要です。
接続方法は [machsql からファイルを読む手順](/ja/dbms/files/read/getting-started/)を参照してください。

> 本文の SQL とスクリプトはどちらも同じファイルを作成します。いずれか一方を選んでください。
> 両方を続けて実行すると `DESTINATION_EXISTS` が発生します。

センサー配列の実習に CSV 入力は不要です。[数値配列の保存と復元](/ja/dbms/files/export/#array-lab)から SQL と Python の例だけをダウンロードし、別の空のディレクトリで始めてください。

## 1 行を保存して読み込む {#save-and-read-back-one-row}

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

machsql に`1 row(s) saved.`と表示され、再照会すると 4659 が返ります。同じパスで COPY を繰り返すと`DESTINATION_EXISTS`になります。新しいファイル名を使ってください。

## mixed.csv の確認 {#check-mixed-csv}

別形式に変換した後も**欠損値と実測値 0** を区別できるか確認します。`mixed.csv` の 2 番目の測定値は欠損、4 番目は 0 です。

```csv
id,v
1,10
2,NULL
3,20
4,0
```

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

| 結果列 | 値 | 計算根拠 |
|---|---:|---|
| `rows_total` | 4 | `COUNT(*)` は全 4 行を集計 |
| `rows_valid` | 3 | `COUNT(v)` は NULL を除く 3 個の値を集計 |
| `sum_v` | 30 | 10 + 20 + 0 |
| `avg_v` | 10 | 30 ÷ 3 |

別形式に保存した後もこの 4 つの値を照合します。0 を欠損と誤解すると合計は 30 のままでも分母が 2 になり、平均が 15 に変わります。

## 実習全体を実行する {#run-the-complete-exercise}

[ダウンロード一式](/assets/dbms-9.0/dfe/sql-examples.zip)の `sql/` から目的に合うファイルを選びます。標準のパスを変更したらスクリプトも合わせてください。
01～05 を順番に実行する場合は、実習専用の DB とローカルの出力ファイルがないディレクトリを用意します。

| ファイル | 操作 | 実行前の確認 |
|---|---|---|
| 01~02 | 1 行の CSV 出力と上位 2 行の TSV 出力 | `hello.csv` と `top2.tsv` が存在しないこと |
| 03~04 | 8 形式で出力し、形式間で変換 | Parquet と HDF5 のサポート、`mixed.csv` の用意 |
| 05 | 機器別の集計とタグの抽出 | `dfe_events` と `dfe_sensor` という名前を使っていない DB |
| 06~07 | S3 と HTTPS PUT | 実際のアップロード先を指定。`dfe_events` が存在する状態で実行 |
| 08~09 | 管理者による権限の付与・取消しとエラー再現 | 必要な文だけを 1 つずつ実行 |
| 10~13 | 配列全体の出力・復元とエラーの確認 | [独立した配列実習](/ja/dbms/files/export/#array-lab)を参照 |

[01-quickstart.sql](/assets/dbms-9.0/dfe/sql/01-quickstart.sql) · [ローカルファイルと file URI](/ja/dbms/files/export/local/) · [出力形式別の使い方](/ja/dbms/files/export/formats/) · [DFQ と DFE によるファイル変換](/ja/dbms/files/export/conversion/) · [テーブルデータの抽出と分析結果の保存](/ja/dbms/files/export/table-export/)
