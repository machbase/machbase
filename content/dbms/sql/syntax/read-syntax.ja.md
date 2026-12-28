---
type: dbms
title: READ でファイルやクエリ結果を直接検索する
weight: 231
toc: true
description: 単一の CSV、複数のリモートオブジェクト、テーブル内の JSON 列など、入力に合った READ の引数を選びます。
aliases:
  - /dbms/reference/sql/syntax/read-syntax/
  - /dbms-9.0/reference/sql/syntax/read-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition の READ は行と列を返します。SELECT の `FROM` の後にテーブルと同じように指定してください。検索結果をテーブルに入れるには[INSERT SELECT](/ja/dbms/sql/syntax/dml-syntax/#insert-select)または[COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from)を使います。

[ステージの例](/ja/dbms/files/access/#shared)で `@SYS.DATA/2026/` は一覧を、`@SYS.DATA/2026/sensor.csv` は CSV の行を返します。

## 入力形式の選択 {#choose-the-input-form}

{{< sql_syntax name="read" >}}

| 入力 | 指定方法 | 使用例 |
|---|---|---|
| ファイル 1 つ | 位置引数または `source=` | [センサー CSV](/ja/dbms/files/read/getting-started/) |
| 共有ファイル | `'@SYS.PLC_DATA/part-01.csv'` | [ステージの相対パス](/ja/dbms/stage/#path) |
| ステージの一覧 | `READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')` | [再帰検索とオプション](/ja/dbms/sql/syntax/stage-syntax/#directory-options) |
| 複数のファイル | 個別の位置引数または `sources=` リスト | [複数の入力](/ja/dbms/files/read/multiple-files/) |
| URL・オブジェクトストレージ | サーバーがアクセスできる URI | [リモートファイル](/ja/dbms/files/read/remote-read/) |
| テーブルのセル | 結果列が 1 つの内部 SELECT を記述した文字列 | [SQL 結果の入力](/ja/dbms/files/read/sql-source/) |

```text
SELECT ... FROM READ('path' [, 'path' ...] [, 'name=value' ...]) [alias];
SELECT ... FROM READ('source=path' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('sources=path1,path2' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('SELECT ...' [, 'name=value' ...]) [alias];
```

SQL でファイル引数とオプションの位置を確認するには、この例を使います。[入力データ](/assets/dbms/ja/9.0/dfq/samples.zip)をサーバーの `/srv/dfq` に展開して実行すると、結果は**5 行、合計 150**になります。

```sql
SELECT COUNT(*) AS N, SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG');
```

READ の引数はすべて SQL 文字列リテラルです。位置引数のファイル、source、sources は混在させません。最初の name=value の後に位置引数を置かないでください。通常のオプションは最初の等号で分割し、それ以降の等号と空白は値の一部になります。入力の config JSON は使えません。内側の SELECT 文字列の判定と制約は、以下の SQL 入力の説明に従います。

通常パスまたは同じスキームの URI を位置引数か `sources=` で列挙します。file、HTTP、HTTPS、FTP、FTPS、TFTP、S3
に対応します。重複パスや異なるスキームの混在はエラーです。同じリーダーで読める互換ファイルを指定します。

ローカルパスとローカルステージでは glob でデータを読み取れます。`source.mode=prefix` には末尾が `/` の単一の S3 URI または S3 ステージパスと `format=parquet` を指定します。 [一覧の構文](/ja/dbms/files/read/read-options/#source-list) · [形式別制限](/ja/dbms/files/read/multiple-files/#format-rules) · [S3 Parquet](/ja/dbms/files/read/remote-read/s3/#s3-parquet-multiple)

## フィールドのバイトを BINARY で読む {#binary-fields}

{{< dbms_since "v9.0.0" >}}

`project.image=data` でフィールドを選択し、`type.image=BINARY` または `type.image=VARBINARY` でバイトを取得します。要素の計算には数値
ARRAY を使います。[フィールドのバイトを BINARY で読む](/ja/dbms/files/read/read-options/#binary-fields)

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

## 返却モードとオプション {#return-modes-and-options}

返却列は reader、target、mode、columns、project、column 設定によって変わります。複数ファイルも同じ reader の互換条件を満たす必要があります。実行中に型を自動拡張しません。

- [共通オプションとモード](/ja/dbms/files/read/read-options/)
- [形式別のオプション、組み合わせ、結果](/ja/dbms/files/read/formats/)
- [型、フィールド、原文の表現](/ja/dbms/files/read/extract/)

## SQL 結果入力と READ_INFER {#sql-result-input-and-read-infer}

内部 SELECT は VARCHAR、TEXT、CLOB、JSON、BINARY、BLOB のいずれかの列を 1 つ返す必要があります。各セルを独立した入力として解釈します。NULL は読み飛ばし、元の ID は自動で返しません。単一の SELECT または WITH SELECT のみが使用でき、DML、DDL、複数文、バインド、外部相関参照、再帰的な SQL ソース、SELECT FOR UPDATE は拒否されます。呼び出したユーザーの権限を適用します。

```text
SELECT /*+ READ_INFER(alias,FULL) */ ... FROM READ('SELECT ...', ...) alias;
SELECT /*+ READ_INFER(alias,SAMPLE,input_rows,logical_records) */ ...
FROM READ('SELECT ...', ...) alias;
```

ヒントには外側のクエリブロックで指定した READ の正確な別名を使います。既定のスキーマ推論は入力最大 32 行、論理レコード合計 20,480 件が対象です。FULL は内部 SELECT の全結果を使います。SAMPLE の上限は正の値にします。誤った別名、重複、0 や負の上限はエラーになります。外側の WHERE や LIMIT では内部の推論範囲を制限できません。実行時に内部 SELECT を再実行します。2 回の実行の間に入力が変わる場合があるため、サンプルから推論した型と実際の値の範囲を確認してください。ファイル専用の snapshot、revision、filename、永続トークンの機能は使えません。

[実行例と空の入力](/ja/dbms/files/read/sql-source/)を参照してください。

## 権限とファイルの有効期間 {#privileges-and-file-lifetime}

一般ユーザーがローカルファイルを読むには、ディレクトリに対する READ 権限とサーバー OS 側のファイル読み取り権限が必要です。リモート入力は[エンドポイントと実際の認証情報の入手元](/ja/dbms/operations/security/privileges/#dfq-file-reads)も確認します。VIEW 経由でもファイルは実行ユーザーの権限で検査します。開いているカーソルと新たな実行で権限と入力元を確認するタイミングは[権限と運用](/ja/dbms/files/read/operations/)を参照してください。

## 配列オプション {#array-options}

| オプション | 形式 | 既定値 | 動作 |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | 型変換前に通常の NaN を含むすべての NaN を SQL NULL として読みます。|
| `arrays_as_columns` | NPZ | false | 同じ長さの 1 次元スカラー配列を位置ごとに結合します。`array=` とは併用できません。|
| `fill_value_as_null` | HDF5 | false | 数値データセットに明示された同じ型の `_FillValue` を NULL にします。|

[DFQ と DFE によるファイル変換](/ja/dbms/files/export/conversion/)

## 時刻列の指定 {#specify-time-columns}

{{< dbms_since "v9.0.0" >}}

時刻だけなら TIME、現地日時なら LOCAL_TIMESTAMP、瞬間なら DATETIME を指定します。

[CSV の例](/ja/dbms/files/read/read-options/#file90)
