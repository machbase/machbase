---
type: docs
title: '12.3 READの共通の使い方'
weight: 30
toc: true
aliases:
  - /dbms-9.0/dfq/read-options/
---

{{< dbms_since "v9.0.0" >}}

オプションはそれぞれ`'name=value'`というSQL文字列で渡します。入力設定のJSON
オブジェクトと、結果のDATA、_META、DETAILSのJSON表現を混同しないでください。
`config={...}`形式の入力は使えません。

```text
READ('ファイル' [, '追加ファイル' ...] [, 'オプション=値' ...])
READ('source=ファイルまたはURI' [, 'オプション=値' ...])
READ('sources=ファイル1,ファイル2' [, 'オプション=値' ...])
```

## ファイル引数とオプション {#source-list}

入力方法は1つに統一します。位置引数はすべての `name=value` オプションより前に置きます。等号を含む単一パスは `source=` で指定し、複数の署名付き URL
では各クエリ文字列を保持します。

| 構文 | 処理 |
|---|---|
| `READ('A')`, `READ('source=A')` | 単一入力 |
| `READ('A','B','format=csv')`, `READ('sources=A,B','format=csv')` | 2ファイルに共通の設定を適用 |
| `READ('A,B')`, `READ('source=A,B')` | カンマを含む1つのパス |
| `READ('sources="A,B",C')` | `A,B` と `C` の2ファイル |
| `READ('A','A')` | パス重複エラー |
| `READ('source=A','source=B')`, `READ('A','source=B')`, `READ('A','sources=B,C')` | オプションの競合 |

[対応する入力](../multiple-files/#input-methods) · [S3 の一覧と prefix](../remote-read/s3/#s3-list) · [SQL 入力](../sql-source/)

## 共通オプション

| オプション | 既定値と範囲 | 適用と意味 |
|---|---|---|
| source / sources | 入力必須 | サーバーファイル、対応するsourceアドレス、順序付きファイルリスト |
| contract | 1 | 対応する契約バージョンのみ許可 |
| format | auto | 登録済みreaderを選択。明示値でreaderを固定 |
| profile | 未指定 | name@version形式の固定設定。固定済み設定の重複指定は競合する場合がある |
| mode | data | data/list/schema/elements/nodes/raw/inspect |
| columns | readerごとのnative/envelope | データと説明結果の出力形式 |
| target | readerごとの既定対象 | listが返す正確なID |
| row | 未指定、0以上 | 明示targetの元の親行1つ。WHEREやソート後の行番号ではない |
| field | 未指定 | 選択する論理パス。elementsでは配列パスが必要 |
| time | マッピングごとの値 | readerが宣言した時刻の役割。CSVなどに任意適用しない |
| axis | 対応するdenseマッピングでは0 | readerの軸選択。任意のreshapeではない |
| view | inspectではcolumns | readerが提供するinspect結果の選択 |
| describe.mode | data | inspectで説明するREAD結果モード |
| project.* | 未指定 | 別名に元のフィールドパスを結び付けて出力を構成 |
| column.* | 未指定 | 既存結果の後にdata.パスまたは対応するmeta.キーを追加 |
| source.consistency | best_effort / strong | 原本の一貫性ポリシー |
| source.expected_revision | 未指定 | 再照会時に原本revisionを検査 |
| source.expected_mapping | 未指定 | reader、profile、有効な解釈設定を検査 |
| raw.representation | stored | 原文または形式固有の表現。[抽出](../extract/)を参照 |
| raw.chunk_bytes | 65536、1〜1048576 | raw結果のチャンク当たりのバイト上限 |

## 返却モードと適用条件

| モード | 用途 | 主な条件 |
|---|---|---|
| data | native列またはenvelope | 選択targetの返却規則に従う |
| list | 対象とcapability | データ行のSELECTとは区別 |
| schema | 宣言構造 | 元の型とSQL表現を区別 |
| inspect | リレーショナルな説明と診断 | viewごとの入力条件 |
| elements | 配列要素 | 明示targetと配列fieldが必要 |
| nodes | 構造のノードとパス | scalar/配列/オブジェクトと値の状態を区別 |
| raw | バイトチャンク | storedと論理表現の許容される組み合わせに従う |

fieldパスは`pose.x`、`items[0]`のように指定します。元のキーに点を含む場合は
`"joint.angle"`と書きます。全体の値は`.`です。数値オブジェクトキー`"0"`と配列
`[0]`は異なります。従来の`$`パスも互換入力として使えますが、例ではSQL形式のパスを使います。

## オプション名、リスト、優先順位

名前は小文字で正確に指定します。通常のオプションはSQL文字列を解釈した後、最初の
等号で分割し、値に含まれる後続の等号と空白は保持します。重複や未登録オプションは
エラーです。SQL文字列内の単一引用符は2つ続けます。names/null_values/sourcesの
リスト項目にカンマを含む場合はCSVの二重引用符を使います。

明示した型・固定profileと自動推論の優先順位は形式ごとに確認してください。
CSVのtypeは元の入力列、JSONでprojectを使う場合のtypeは出力別名を基準にします。
日付・時刻形式は、列別指定が共通指定より優先します。

## 型、スキーマ、値

元のdtype・論理型とSQLの返却型は異なります。自動推論はprepare時の標本で固定し、
実行中に新しい値が現れてもメタデータを自動変更しません。標本を増やすか型を明示して、
再prepareします。データ値の変更、構造の変更、原本revisionとmappingの変更はそれぞれ
異なります。SCHEMA_CHANGEDでは構造を確認し直し、statementを再準備します。

native整数のNULL予約値、JSON 32 KiB、VARCHAR 32 KiB、TEXT/BINARY 64 MiBの上限と、
readerごとのレコード・作業メモリの上限を適用します。nativeで表現できない値には
対応するenvelopeまたは原文の経路を確認し、エラーを任意のNULLや切り詰めた値に
置き換えないでください。

## 1次元の数値リストをARRAYで返す {#typed-numeric-array}

COPY で保存した CSV、TSV、JSON、JSONL の配列には元の型と上限を指定します。Parquet、HDF5、NPY、NPZ ではファイルから両方を復元します。
[数値配列の保存と復元](../../dfe/formats/#array-formats)

`project.payload=元のフィールド`でリストを選び、`type.payload=DOUBLE[65536]`で
返却型と上限を指定します。リストの実際の長さと要素NULLを保持します。入れ子配列、
数値に変換できない要素、宣言上限を超える値はエラーです。変換診断のsource、行、
フィールドパス、要素位置を確認してください。

| 入力 | 数値配列の例 |
|---|---|
| CSV と TSV | セル内の JSON 数値配列。`type.a=DOUBLE[3]` などで配列型を指定 |
| JSONとJSONL | 数値リスト。整数・DECIMALには目的の数値型を指定 |
| Parquet | 1次元の数値LIST |
| LeRobot v3.0 | `project.payload="observation.state"`と`type.payload=DOUBLE[65536]` |
| NPYとNPZ | 構造化レコードフィールドの1次元数値配列 |
| HDF5 | compoundの数値配列、または可変長数値データセット |
| MCAP | 解釈したメッセージフィールドの固定長・可変長数値配列 |

[実習SQLとファイル](../analysis-load/#read-storage-join)をダウンロードして確認できます。

## フィールドのバイトを BINARY で読む {#binary-fields}

Machbase 9.0 Standard Edition で `type.出力列=BINARY` または `VARBINARY` を指定すると、選択したフィールドを行ごとに1つの BINARY
値として取得できます。型を省略すると通常の型推論を行います。

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

[実習ファイル](../#binary-lab)では `project.image=data` が `data` を `image` 列に割り当てます。`type.image=BINARY`
にはこの出力名を使います。先頭行は JPEG 画像1枚です。

圧縮と列エンコーディングを解除した後の値が基準です。同じ数値 123 でも CSV では3文字、HDF5 では保存されたデータ型に対応するバイトになります。

| 形式 | 取得するバイト |
|---|---|
| [CSV](../formats/csv/#field-bytes), [TSV](../formats/tsv/#field-bytes) | 引用符とエスケープを含む |
| [JSON](../formats/json/#field-bytes), [JSONL](../formats/jsonl/#field-bytes) | 値の元のトークン |
| [MCAP](../formats/mcap/#byte-sequence) | メッセージのフィールド、添付、スキーマのデータ |
| [NPY](../formats/npy/#field-bytes), [NPZ](../formats/npz/#field-bytes) | dtype の幅とバイト順 |
| [HDF5](../formats/hdf5/#field-bytes) | ファイル型のバイト順とパディング |
| [Parquet](../formats/parquet/#field-bytes) | 物理型の表現 |
| [LeRobot](../formats/lerobot/#field-bytes) | 保存パスまたは埋め込みデータ |

SQL NULL と欠損値は NULL、有効な0バイトのデータは空の BINARY です。途中と末尾の 0 も保持します。[RAW との比較](../extract/#binary-or-raw) ·
[サイズとメモリ](../operations/#binary-size)

## 配列出力の再照会

| オプション | 形式 | 既定値 | 動作 |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | 型変換前に通常のNaNを含むすべてのNaNをSQL NULLとして読みます。 |
| `arrays_as_columns` | NPZ | false | 同じ長さの1次元スカラー配列を位置ごとに結合します。`array=`とは併用できません。 COPY で保存した数値配列も復元します。 |
| `fill_value_as_null` | HDF5 | false | 数値データセットに明示された同じ型の`_FillValue`をNULLにします。 |

[13.4 出力形式別の使い方](/ja/dbms/dfe/formats/) → `out.npz`

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

## ファイル列の型指定 {#file90}

{{< dbms_version_status "changed" "v9.0.0" >}}

CSV の小数秒を維持するには `type.列名=TIME` を指定します。Standard Edition でサーバーが書き込める未使用のパスを使います。

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at)
TO FILE '/tmp/doc90_schedule.csv' FORMAT CSV;
SELECT * FROM READ('file:///tmp/doc90_schedule.csv','header=true',
                   'type.enabled=BOOLEAN','type.work_day=DATE','type.starts_at=TIME');
```

結果は `true`、`2024-02-29`、`09:30:00.123456789` です。現地日時には `LOCAL_TIMESTAMP` または `TIMESTAMP WITHOUT TIME
ZONE` を指定します。Z や時差がある値は DATETIME で読みます。

以前の BOOL を INTEGER、DATE を DATETIME、TIME を LONG
として受け取る処理では結果型を確認します。[移行](../../reference/support-scope-constraints/compatibility-version/#upgrade90)

### ファイル入力と現地時刻

ファイルの DATETIME 自動認識は既定で UTC、Z と数値時差を優先します。地域名は推定しません。`type.ts=LOCAL_TIMESTAMP` で現地日時を保持し、別に保存した地域名を
AT TIME ZONE で適用します。

列別の dateformat、timestampformat は全体書式に優先し、書式指定は推定に優先します。日月の順が曖昧なら VARCHAR、8桁の数字は LONG
が優先です。不正日付や午前0時以外の DATE は CORRUPT_DATA になる場合があります。

`dateformat=YYYY` はその年の1月1日です。DATE は0001～9999年に対応します。DATETIME と epoch ナノ秒では1970年以前と64ビット範囲外は無効です。TIME の `12:34:56.123` は `12:34:56.123000000` で、SQLCLI の SQL_C_MACHBASE_TIME_NS は 45296123000000 です。envelope の nanoseconds_since_midnight は数字の文字列です。

## ロード中の読み取りエラー

CSV・TSV の `on_error=skip` は回復可能な読み取りエラーをスキップします。
対象列の長さ超過や重複キーには [ON ERROR](../../reference/sql/syntax/validate/#policy) を設定します。
