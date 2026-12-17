---
type: docs
title: 'READ / DFQ'
weight: 230
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/read-syntax/
---

{{< dbms_since "v9.0.0" >}}

READはファイル、データセット、または対応するSELECT結果の1列を、リレーションとして
照会するテーブル関数です。Standard Editionで使用します。スカラー関数としては呼び出せません。

```text
SELECT ... FROM READ('path' [, 'path' ...] [, 'name=value' ...]) [alias];
SELECT ... FROM READ('source=path' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('sources=path1,path2' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('SELECT ...' [, 'name=value' ...]) [alias];
```

READの引数はすべてSQL文字列リテラルです。位置引数のファイル、source、sourcesは
混在させません。最初のname=valueの後に位置引数を置かないでください。
通常のオプションは最初の等号で分割し、それ以降の等号と空白は値の一部になります。
入力のconfig JSONは使えません。内側のSELECT文字列の判定と制約は、以下のSQL入力の
説明に従います。

通常パスまたは同じスキームの URI を位置引数か `sources=` で列挙します。file、HTTP、HTTPS、FTP、FTPS、TFTP、S3
に対応します。重複パスや異なるスキームの混在はエラーです。同じリーダーで読める互換ファイルを指定します。

glob は通常パス専用です。`source.mode=prefix` は末尾が `/` の単一 S3 URI と `format=parquet` で使います。[一覧の構文](../../../../dfq/read-options/#source-list) · [形式別制限](../../../../dfq/multiple-files/#format-rules) · [S3 Parquet](../../../../dfq/remote-read/s3/#s3-parquet-multiple)

## フィールドのバイトを BINARY で読む {#binary-fields}

{{< dbms_since "v9.0.0" >}}

`project.image=data` でフィールドを選択し、`type.image=BINARY` または `type.image=VARBINARY` でバイトを取得します。要素の計算には数値
ARRAY を使います。 [フィールドのバイトを BINARY で読む](../../../../dfq/read-options/#binary-fields)

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

## 返却モードとオプション

返却列はreader、target、mode、columns、project、column設定によって変わります。
複数ファイルも同じreaderの互換条件を満たす必要があります。実行中に型を自動拡張しません。

- [共通オプションとモード](../../../../dfq/read-options/)
- [形式別のオプション、組み合わせ、結果](../../../../dfq/formats/)
- [型、フィールド、原文の表現](../../../../dfq/extract/)

## SQL結果入力とREAD_INFER

内側のSELECTはVARCHAR/TEXT/CLOB/JSON/BINARY/BLOBの1列を返す必要があります。
各セルを独立した入力として解釈します。NULLはスキップし、元のIDは自動では返しません。
単一SELECTまたはWITH SELECTを使います。DML、DDL、複数文、bind、外部の相関参照、
再帰SQL source、SELECT FOR UPDATEは拒否します。呼び出しユーザーの権限を適用します。

```text
SELECT /*+ READ_INFER(alias,FULL) */ ... FROM READ('SELECT ...', ...) alias;
SELECT /*+ READ_INFER(alias,SAMPLE,input_rows,logical_records) */ ...
FROM READ('SELECT ...', ...) alias;
```

ヒントには外側のquery blockの正確なREAD別名を指定します。既定の推論範囲は入力最大32行、
論理レコードの合計20,480件です。FULLは内側SELECTの結果全体を推論に使います。
SAMPLEの上限は正の値です。別名違い、重複、0、負の上限はエラーになります。
外側のWHERE/LIMITは内側の推論範囲を制限しません。executeでは内側SELECTを再実行します。
ファイル専用のsnapshot、revision、filename、永続token機能は使えません。

[実行例と空の入力](../../../../dfq/sql-source/)を参照してください。

## 権限とファイルの寿命

一般ユーザーがローカルファイルを読むには、ディレクトリのREAD権限とサーバーOSの
ファイル読み取り権限が必要です。VIEW経由でも実行ユーザーで検査します。
開いているcursorと新しい実行における権限・原本の検査タイミングは、
[権限と運用](../../../../dfq/operations/)を参照してください。

## 配列オプション

| オプション | 形式 | 既定値 | 動作 |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | 型変換前に通常のNaNを含むすべてのNaNをSQL NULLとして読みます。 |
| `arrays_as_columns` | NPZ | false | 同じ長さの1次元スカラー配列を位置ごとに結合します。`array=`とは併用できません。 |
| `fill_value_as_null` | HDF5 | false | 数値データセットに明示された同じ型の`_FillValue`をNULLにします。 |

[13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

## 時刻列の指定

{{< dbms_since "v9.0.0" >}}

時刻だけなら TIME、現地日時なら LOCAL_TIMESTAMP、瞬間なら DATETIME を指定します。

[CSV の例](../../../../dfq/read-options/#file90)
