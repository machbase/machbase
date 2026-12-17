---
type: docs
title: 'COPY FROM FILE / COPY TO FILE'
weight: 231
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/copy-syntax/
---

{{< dbms_since "v9.0.0" >}}

## COPY FROM FILE {#copy-from}

[ロード実習](../../../../dfq/validate-load/) · [権限](../../../../dfq/operations/#load-access)

Standard Edition でサーバーが読めるファイルをテーブルにロードします。
`VALIDATE` を付けると書き込まずに検証できます。
[COPY TO FILE](#copy-to) は照会結果を出力します。

```text
[VALIDATE] COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]
```

`FORMAT` を省略すると READ が形式を判定します。
`WITH` に READ オプションを文字列で指定します。
`METADATA` は TAG のメタデータ用です。
通常のデータ列は同じオプションと対応付けの `INSERT INTO ... SELECT * FROM READ(...)` と同様に処理されます。

| 形式 | 確認事項 |
|---|---|
| CSV, TSV | ヘッダー、型、NULL 表記、読み取りエラー |
| JSON, JSONL, Parquet | フィールド名、型、サーバーの対応 |
| NPY, NPZ, HDF5 | 配列とグループ。NPZ `arrays_as_columns=true`、HDF5 `group=/` |
| MCAP, LeRobot | `topic`, `target`, `project.*` |

リモート URI と複数パスには READ の対応範囲と権限が適用されます。SQL 文字列入力、一覧・スキーマ・検査モード、RAW と envelope 出力は直接ロードできません。

[列の対応付け](../validate/#mapping) の空の ZZ_MAP で[原本](/assets/dbms-9.0/dfq/validation/sensors.csv)と[修正ファイル](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv)を一緒に検証すると、4 件が通り 3 件が拒否されます。
最初に拒否された ID 2 はキーを予約しません。

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors.csv', '/srv/dfq/sensors-fixed.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

[VALIDATE](../validate/) · [12.13](../../../../dfq/validate-load/) · [READ](../read-syntax/)

## COPY TO FILE {#copy-to}

DFE（Direct File Export）はSELECTの結果を1つのファイルまたはオブジェクトに保存します。COPYでテーブル、ビュー、集計結果、別のファイルから読み取った行を出力できます。

Linux、macOS、WindowsのStandard Editionで利用できます。
Parquet出力にはArrow、HDF5出力にはHDF5ライブラリ、リモート保存にはlibcurlを含むビルドが必要です。

### 構文

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

SELECTを括弧で囲み、サーバーパスまたはURIを1つ単一引用符で指定します。拡張子に関係なくFORMATで形式を決めます。FORMAT、MODE、WITHの順に指定します。εは省略を示します。

| 宛先 | CREATE（既定） | REPLACE |
| --- | --- | --- |
| パスまたはfile URI | 新規作成 | 構文エラー |
| S3 | 条件付き作成 | 作成または置換 |
| HTTPS PUT | `If-None-Match: *` | 無条件PUT |

WITHはS3専用で、`WITH ('target.s3.profile=archive-writer')`のように1つのオプションを指定します。
重複する列名には別名を付け、未対応の型はCASTで変換します。
列順はSELECTリストに従います。
行順を固定するには同値を区別できるキーまでORDER BYに指定します。

### 権限

現在のデータベースでSYSが既存ユーザーに宛先のCOPY権限を付与します。テーブルやビューには照会権限、READ入力には別途READ権限が必要です。準備済みの文も実行のたびに権限を確認します。

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

DIRECTORYは絶対パスのディレクトリと配下に適用されます。
ENDPOINTはHTTPSスキーム、ホスト、実効ポート、認証情報の取得元を照合します。
既定ポートは443です。
パス、クエリ、ホストパターンは指定できません。
オブジェクトキーの制限はストレージ側で設定します。

[13.11 権限と運用](/ja/dbms/dfe/operations/)

### 実行結果

machsqlでは`N row(s) saved.`、0行なら`No row saved.`と表示されます。0行でも成功するとファイルが作成されます。

COPYを文として実行し、影響行数を確認します。組み込みAPIの結果列数は0です。COPYにfetchを呼ぶとエラーになります。内容の確認には別のSELECTとREADを使います。

### 例

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');

COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 's3://sensor-archive/daily/events.parquet'
FORMAT PARQUET MODE CREATE
WITH ('target.s3.profile=archive-writer');
```

[13.1 はじめに](/ja/dbms/dfe/getting-started/) · [13.6 S3へのオブジェクト保存](/ja/dbms/dfe/s3/) · [13.9 テーブルデータの抽出と分析結果の保存](/ja/dbms/dfe/table-export/) · [13.12 トラブルシューティングと制限事項](/ja/dbms/dfe/troubleshooting/)

### 日時の精度

{{< dbms_since "v9.0.0" >}}

Parquet の TIME は time64[ns]、現地日時は型と精度を持つ ISO 文字列です。

[形式別の対応](../../../../dfe/types/#file90)

### 数値配列の保存と復元 {#copy-array}

{{< dbms_since "v9.0.0" >}}

行ごとに配列を保存するには `SELECT id, a` を使います。各測定値を別々の列に保存するには `SELECT id, a[0], a[1], a[2]` とします。

整数と浮動小数点数の配列に対応します。DECIMAL 配列は対象外です。 [数値配列の保存と復元](../../../../dfe/types/#numeric-arrays) ·
[COPY / READ](../../../../dfe/formats/#array-formats)
