---
type: dbms
title: COPY FROM FILE と COPY TO FILE
weight: 232
toc: true
description: データの転送方向を選びます。FROM はファイルの行をテーブルに取り込み、TO は SELECT 結果を 1 つのファイルに書き出します。
aliases:
  - /dbms/reference/sql/syntax/copy-syntax/
  - /dbms-9.0/reference/sql/syntax/copy-syntax/
---

{{< dbms_since "v9.0.0" >}}

| 目的 | 開始構文 | ファイル・テーブルへの影響 |
|---|---|---|
| ファイルの内容と型だけを確認 | [SELECT ... FROM READ(...)](/ja/dbms/sql/syntax/read-syntax/) | 検索結果を取得 |
| 事前に取り込みエラーを検査 | [VALIDATE COPY](/ja/dbms/sql/syntax/validate/) | 対象を変更せず検証結果を 1 行返す |
| ファイルの列を直接保存 | [COPY ... FROM FILE](#copy-from) | 対象テーブルに行を追加 |
| 必要な行だけを選択または変換 | [INSERT ... SELECT](/ja/dbms/sql/syntax/dml-syntax/#insert-select) | SELECT 結果を対象に追加 |
| 検索結果の保存 | [COPY (SELECT ...) TO FILE](#copy-to) | ローカルファイルまたはリモートオブジェクトを 1 つ作成 |

そのままコピーするには [ALTER STAGE … COPY FILE](/ja/dbms/stage/file-actions/)、CSV から Parquet への変換には [READ と COPY TO FILE](/ja/dbms/files/stage-analysis/) を使います。

## COPY FROM FILE {#copy-from}

{{< sql_syntax name="copy-from-file" >}}

[ステージからの入力](/ja/dbms/stage/quick-start/#load)は `FROM FILE '@SYS.PLC_DATA/part-01.csv'` と指定します。同じステージ内なら複数のファイルを指定できます。入力元の READ と対象テーブルの INSERT が必要です。

[ロード実習](/ja/dbms/ingestion/validate-load/) · [権限](/ja/dbms/files/read/operations/#load-access)

Standard Edition では DB サーバーから読み取れるファイルと作成済みの対象テーブルが必要です。ファイルパスを一重引用符で囲みます。入力元と対象の列順が異なる場合は、**対象列リストと BY NAME のどちらか一方**を選択します。明示的な対象列リストはテーブル名の後に、`BY NAME` はファイルオプションの後に指定します。

```text
[VALIDATE] COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]
```

`FORMAT` を省略すると READ が形式を判定します。明示する場合は `FORMAT CSV` のように書きます。オプションは `WITH ('header=true')` のように 1 つずつ引用符で囲み、括弧内でカンマ区切りにします。`METADATA` は TAG メタデータを対象とします。ファイルの通常のデータ列を読み取り、同じオプションと列対応を指定した `INSERT INTO ... SELECT * FROM READ(...)` と同様に処理します。

| 形式 | 確認事項 |
|---|---|
| CSV, TSV | ヘッダー、型、NULL 表記、読み取りエラー |
| JSON, JSONL, Parquet | フィールド名、型、サーバーの対応 |
| NPY, NPZ, HDF5 | 配列とグループ。NPZ `arrays_as_columns=true`、HDF5 `group=/` |
| MCAP, LeRobot | `topic`, `target`, `project.*` |

リモート URI と複数パスには READ の対応範囲と権限が適用されます。SQL 文字列入力、一覧・スキーマ・検査モード、RAW と envelope 出力は直接ロードできません。

[列の対応付けの実習](/ja/dbms/sql/syntax/validate/#mapping)の空の ZZ_MAP に対して[元ファイル](/assets/dbms-9.0/dfq/validation/sensors.csv)と[修正ファイル](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv)をまとめて検証すると、正常 4 件、拒否 3 件になります。両ファイルの列順は LABEL、ID ですが、対象は ID、LABEL なので、ヘッダーと `BY NAME` を併用します。最初のファイルで LABEL が長すぎて拒否された ID 2 はキーを確保しないため、次のファイルの正しい ID 2 は検証を通ります。

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors.csv', '/srv/dfq/sensors-fixed.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

この文は検証だけを行います。修正前後のファイルを両方とも取り込まないでください。[正常行の取り込みと修正分だけの再処理](/ja/dbms/ingestion/validate-load/#load)で確認した範囲から、実際に取り込むファイルを選びます。[エラー処理方針](/ja/dbms/sql/syntax/validate/#policy)に従って、CSV・TSV の読み取りエラーと対象の制約エラーを分けて処理できます。

## COPY TO FILE {#copy-to}

{{< sql_syntax name="copy-to-file" >}}

DFE（Direct File Export）は SELECT 結果を 1 つのファイルまたはオブジェクトに保存します。COPY でテーブル、ビュー、集計結果、別のファイルから読み取った行を出力できます。

Linux、macOS、Windows の Standard Edition で利用できます。
Parquet 出力には Arrow、HDF5 出力には HDF5 ライブラリ、リモート保存には libcurl を含むビルドが必要です。

### 構文 {#syntax}

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

SELECT を括弧で囲み、サーバー上のパスまたは URI を 1 つ、一重引用符で指定します。拡張子にかかわらず FORMAT が出力形式を決定します。FORMAT、MODE、WITH の順序を守ります。εは省略を示します。

| 宛先 | CREATE（既定） | REPLACE |
| --- | --- | --- |
| パスまたは file URI | 新規作成 | 構文エラー |
| S3 URI | 条件付き作成 | 作成または置換 |
| HTTPS PUT | `If-None-Match: *` | 無条件 PUT |
| [ステージ](/ja/dbms/stage/quick-start/#export) | 新規作成のみ | 使用不可 |

`TO FILE '@SYS.REPORTS/avg.parquet'` には、書き込み可能なステージへの `WRITE` 権限が必要です。S3 ステージは登録したプロファイルを使用し、`WITH` では変更できません。次のオプションは S3 URI を直接指定した場合のものです。

WITH は S3 の場合だけ、`WITH ('target.s3.profile=archive-writer')` のようにオプションを 1 つ指定します。同名の列は別名で区別し、未対応の型は CAST で変換します。列順は SELECT リストに従います。行の順序を固定するには、ORDER BY に同順位を区別するキーまで指定します。

### 権限 {#privileges}

パスや URI を直接指定するときは、SYS が現在の DB の利用者に宛先の COPY 権限を付与します。テーブルやビューには照会権限、READ 入力には別途 READ 権限が必要です。準備済みの文も実行のたびに権限を確認します。

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

DIRECTORY は絶対パスのディレクトリと配下に適用されます。
ENDPOINT は HTTPS スキーム、ホスト、実効ポート、認証情報の取得元を照合します。既定ポートは 443 です。パス、クエリ、ホストパターンは指定できません。オブジェクトキーの制限はストレージ側で設定します。

[権限と運用](/ja/dbms/files/export/operations/)

### 実行結果 {#result}

machsql には `N row(s) saved.` と表示されます。0 行なら `No row saved.` と表示され、結果が空でも出力ファイルが作成されます。

`COPY TO FILE` は通常の文として実行し、保存行数を確認します。出力ファイルの内容は別の SELECT で READ を使って確認します。要約を 1 行返す `VALIDATE COPY` とは区別してください。

### 使用例 {#examples}

最初にサーバーに `/srv/export` があり、`hello.csv` がないことを確認します。

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

保存したファイルを読み取ると、整数 4659 が 1 件返ります。ファイルがすでにある場合は別の名前を指定します。

以下は独立した S3 の例です。`dfe_events`、書き込み可能なバケット、サーバー上のプロファイルがある場合に使います。実習用バケット、キー、プロファイル名に置き換えてください。

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 's3://sensor-archive/daily/events.parquet'
FORMAT PARQUET MODE CREATE
WITH ('target.s3.profile=archive-writer');
```

[はじめに](/ja/dbms/files/export/getting-started/)・[S3 オブジェクトの保存](/ja/dbms/files/export/s3/)・[テーブルの抽出と分析結果の保存](/ja/dbms/files/export/table-export/)・[トラブルシューティングと対応範囲](/ja/dbms/files/export/troubleshooting/)

### 日時の精度 {#date-and-time-precision}

{{< dbms_since "v9.0.0" >}}

Parquet では TIME は time64[ns]、タイムゾーンなしの TIMESTAMP は型と精度の情報を持つ ISO 形式の文字列です。

[形式別の対応](/ja/dbms/files/export/types/#file90)

### 数値配列の保存と復元 {#copy-array}

{{< dbms_since "v9.0.0" >}}

行ごとに配列を保存するには `SELECT id, a` を使います。各測定値を別々の列に保存するには `SELECT id, a[0], a[1], a[2]` とします。

整数と浮動小数点数の配列に対応します。DECIMAL 配列は対象外です。[数値配列の保存と復元](/ja/dbms/files/export/types/#numeric-arrays) ·
[COPY / READ](/ja/dbms/files/export/formats/#array-formats)
