---
type: dbms
title: ファイルの直接照会と出力 · DFQ/DFE
weight: 85
toc: true
description: READ でファイルを照会し、COPY TO FILE で結果を保存します。
nextstep: files/access
---

{{< dbms_since "v9.0.0" >}} Standard

**ファイル直接照会**（DFQ、Direct File Query）は、SQL でファイルをテーブルのように読む機能です。**ファイル出力**（DFE、Direct File Export）は、照会結果を新しいファイルに保存します。組み合わせると中間テーブルを作らずに CSV から必要な行を選んで Parquet のレポートを作れます。

今日届いたファイルの列や値の確認には `READ()` を使います。ファイルの差し替え後も記録を残したい場合や、何日分もの履歴を繰り返し照会する場合はテーブルに取り込みます。

{{< dbms-path "ファイル処理" "パス · URI · STAGE" "DFQ · READ()" "SELECT · 集計" "DFE · COPY TO FILE" >}}

{{< dbms-cards columns="3" >}}
files/access|① 場所の選択|パス、リモート URI、共有ステージ
files/read|② 照会 · READ|テーブルを作る前に元のファイルを SQL で分析
files/export|③ 出力 · COPY TO FILE|必要な列や集計結果を新しいファイルに保存
{{< /dbms-cards >}}

[CSV を送り Parquet を取得](/ja/dbms/cookbook/stage-transfer/) · [PC で PUT・GET を実習](/ja/dbms/stage/transfer/)

[ステージなしで CSV を照会](/ja/dbms/files/read/getting-started/) · [08 章のファイルからレポートを作成](/ja/dbms/files/stage-analysis/)

## 個人領域で CSV を Parquet に変換する {#personal}

サーバーフォルダーの準備は不要です。未使用の 2 つの名前を使います。

```sql
COPY (SELECT CAST(42 AS LONG) AS ID) TO FILE '@~/sample.csv' FORMAT CSV;
SELECT * FROM READ('@~/sample.csv', 'header=true');
COPY (SELECT * FROM READ('@~/sample.csv', 'header=true'))
TO FILE '@~/sample.parquet' FORMAT PARQUET;
SELECT * FROM READ('@~/sample.parquet');
```

両方の結果は ID 42 の 1 行です。そのまま複製するには [COPY FILE](/ja/dbms/stage/file-actions/) を使います。

## 5 行から合計 1 行を保存する {#total}

[最初の CSV 照会](/ja/dbms/files/read/getting-started/)の `sensor.csv` と[出力先フォルダー](/ja/dbms/files/export/getting-started/#prepare-export)を使います。ステージを登録せずに実行できます。

```sql
SELECT id, v FROM READ('/srv/dfq/sensor.csv') ORDER BY id;

COPY (
    SELECT COUNT(*) AS N, SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv')
) TO FILE '/srv/export/total.parquet' FORMAT PARQUET;

SELECT N, TOTAL FROM READ('/srv/export/total.parquet');
```

| N | TOTAL |
|---:|---:|
| 5 | 150 |

最初の SELECT は元の 5 行、COPY 内の SELECT は集計した 1 行を返します。最後に保存した値を確認します。再実行時は 2 か所の `total.parquet` を新しい名前に変えます。

## 目的に合う SQL {#file-tasks}

| 用途 | SQL | 実習 |
|---|---|---|
| そのまま複製 | [ALTER STAGE … COPY FILE](/ja/dbms/sql/syntax/stage-syntax/#file-actions) | [バックアップ](/ja/dbms/stage/backup/) |
| 共有されたファイルを探す | [SELECT](/ja/dbms/sql/syntax/stage-syntax/#directory-select) | [一覧とページ送り](/ja/dbms/stage/listing/) |
| フォルダー探索とファイル名検索 | [SELECT・READ](/ja/dbms/sql/syntax/stage-syntax/#directory-select) | [ファイル一覧の操作](/ja/dbms/stage/listing/#explorer) |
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
