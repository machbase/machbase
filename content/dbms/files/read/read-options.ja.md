---
type: dbms
title: READ のパスと共通オプション
weight: 30
toc: true
description: 入力場所とファイル内部の対象を選び、列名や型を割り当て、元のバイト列や配列を取得します。
nextstep: files/read/formats
aliases:
  - /dbms/dfq/read-options/
  - /dbms-9.0/dfq/read-options/
---

{{< dbms_since "v9.0.0" >}}

以下の 3 つの構文でサーバー上のパスまたは URI を指定します。`READ` の引数は SQL 文字列です。**パスを先に**書き、続くオプションをそれぞれ単一引用符で囲みます。

```text
READ('ファイル' [, '追加ファイル' ...] [, 'オプション=値' ...])
READ('source=ファイルまたは URI' [, 'オプション=値' ...])
READ('sources=ファイル1,ファイル2' [, 'オプション=値' ...])
```

## ファイル引数とオプション {#source-list}

[ステージの一覧](/ja/dbms/files/stage/listing/#recursive)にはルートまたは末尾が `/` のディレクトリを 1 つ指定します。`stage.recursive=true` で下位も検索し、`stage.pattern=*.csv` でファイル名を絞ります。両方を省略すると直下のファイルとフォルダーが表示されます。[オプションの制約](/ja/dbms/sql/syntax/stage-syntax/#directory-options)を確認してください。

従来のローカル相対パスが `@` で始まる場合は `./@name/file.csv` のように `./` を付けてステージ参照と区別します。

入力方式は 1 つだけ選びます。位置引数はすべての `name=value` オプションより前に書きます。単一のパスに等号が含まれる場合は `source=` を使います。
複数のアドレスを指定する場合は、署名付き URL のクエリ文字列をそのまま渡します。

| 構文 | 処理 |
|---|---|
| `READ('@SYS.PLC_DATA/part-01.csv')` | [ステージ](/ja/dbms/files/stage/#path)から読み取り。`=` を含む場合は `source=@SYS.PLC_DATA/day=01/a.csv` と指定 |
| `READ('A')`, `READ('source=A')` | 単一入力 |
| `READ('A','B','format=csv')`, `READ('sources=A,B','format=csv')` | 2 ファイルに共通オプションを適用 |
| `READ('A,B')`, `READ('source=A,B')` | カンマを含む 1 つのパス |
| `READ('sources="A,B",C')` | `A,B` と `C` の 2 ファイル |
| `READ('A','A')` | パス重複エラー |
| `READ('source=A','source=B')`, `READ('A','source=B')`, `READ('A','sources=B,C')` | オプションの競合 |

[対応する入力](/ja/dbms/files/read/multiple-files/#input-methods) · [S3 の一覧と prefix](/ja/dbms/files/read/remote-read/s3/#s3-list) · [SQL 入力](/ja/dbms/files/read/sql-source/)

## 目的に合わせたオプションの選択 {#pick-options}

たとえばロボットの稼働記録が JSON で届いたら、元のフィールドから時刻と位置だけを選び、時刻を SQL の日時型で読み込めます。必要な条件だけを追加してください。

| 順序 | 選択 | 例 |
|---|---|---|
| 1. どこから読むか | `source` または位置引数 | ローカルファイル、`https://`、`s3://` |
| 2. どう解釈するか | `format` と形式別の設定 | `format=csv`, `header=true` |
| 3. 何を読むか | `target`、`dataset`、`topic` など | MCAP の `target=messages` |
| 4. どの列を残すか | `project.*` で選択し、`column.*` で追加 | `project.x=pose.x` |
| 5. どの型で取得するか | `type.*` | `type.d=BINARY` または `type.a=DOUBLE[3]` |
| 6. 値全体を読み込むか | `mode`, `columns` | `mode=inspect` で列を確認してから `mode=data` で照会 |

入力設定は `'name=value'` 形式です。`config={...}` 形式の JSON オブジェクトは使えません。結果の `DATA`、`_META`、`DETAILS` には JSON 表現を使用できます。
[実際の入力にパスと別名を適用する例](/ja/dbms/files/read/extract/)を確認してください。登録された形式のない 2 ファイルは [RAW でチャンク数とファイルサイズを確認する](/ja/dbms/files/read/extract/#raw-list)を参照してください。

## 共通オプション {#common-options}

| オプション | 既定値と範囲 | 適用と意味 |
|---|---|---|
| source / sources | 入力必須 | サーバー上のファイル、対応するソースアドレス、順序付きファイルリスト |
| contract | 1 | 対応する契約バージョンのみ許可 |
| format | auto | 登録済みのリーダーを選択。明示するとそのリーダーに固定 |
| profile | 未指定 | name@version 形式の固定設定。固定済みの設定の重複指定は競合する場合がある |
| mode | data | data/list/schema/elements/nodes/raw/inspect |
| columns | リーダーごとの native または envelope | データと説明結果の出力形式 |
| target | リーダーごとの既定ターゲット | list が返す正確な ID |
| row | 省略または 0 以上 | 明示したターゲットの元の親行 1 件。WHERE や並べ替えの前の番号を使用 |
| field | 未指定 | 選択する論理パス。elements では配列パスが必要 |
| time | マッピングごとの値 | リーダーが宣言した時刻の役割。CSV などに任意で適用しない |
| axis | 対応する dense マッピングでは 0 | リーダーの軸選択。任意の形状への変更は不可 |
| view | inspect では columns | リーダーが提供する inspect 結果を選択 |
| describe.mode | data | inspect で説明する READ 結果モード |
| project.* | 未指定 | 元のフィールドパスを出力の別名に対応付ける |
| column.* | 未指定 | 既存結果の後に data.パスまたは対応する meta.キーを追加 |
| source.consistency | best_effort / strong | 元データの整合性ポリシー |
| source.expected_revision | 未指定 | 再取得時に元データのリビジョンを検査 |
| source.expected_mapping | 未指定 | reader、profile、有効な解釈設定を検査 |
| raw.representation | stored | 元のバイト列または形式別の対応表現。[抽出](/ja/dbms/files/read/extract/)を参照 |
| raw.chunk_bytes | 65536, 1~1048576 | raw 結果のチャンク当たりのバイト上限 |

## 返却モードと適用条件 {#result-modes-and-their-conditions}

`target` は**読み込み対象**、`mode` は**取得する内容**、`columns` は**列の構成**を決めます。たとえばセンサー記録 1 件の `id` を SQL の計算に使うなら通常の列（`native`）を選びます。
元の場所と構造を一緒に確認するには `envelope` を選びます。この場合、`DATA` には値、`_META` には説明、`_REFS` には同じ値を再取得するための情報が入ります。

| モード | 用途 | 主な条件 |
|---|---|---|
| data | 通常の列、または構造と参照 | 選択した `target` の行と列の構成を使用 |
| list | 対象と対応機能 | データ行の SELECT とは区別 |
| schema | 宣言構造 | 元の型と native SQL 型を区別 |
| inspect | リレーショナルな説明と診断 | view ごとの入力条件 |
| elements | 配列要素 | target と配列の field を明示する必要がある |
| nodes | 構造のノードとパス | スカラー、配列、オブジェクト、値の状態を区別 |
| raw | バイトチャンク | stored と論理表現の許容される組み合わせに従う |

field パスは`pose.x`、`items[0]`のように指定します。元のキーに点を含む場合は `"joint.angle"`と書きます。全体の値は`.`です。
数値オブジェクトキー`"0"`と配列 `[0]`は異なります。従来の`$`パスも互換入力として使えますが、例では SQL 形式のパスを使います。

## オプション名、リスト、優先順位 {#option-names-lists-and-precedence}

名前は正確に小文字で指定します。通常のオプションは SQL 文字列の解釈後に最初の等号で分割し、値の中の後続の等号と空白は維持します。重複したオプションや未登録のオプションはエラーです。
SQL 文字列内の単一引用符は 2 つ重ねます。names、null_values、sources のリスト項目にカンマがある場合は CSV の二重引用符を使います。

明示型、固定プロファイル、自動推定の優先順位は形式ごとに確認してください。CSV の type には元の入力列名、JSON で project を使う場合は出力の別名を指定するので、設定をそのまま使い回さないでください。
日付や時刻の形式は列別指定が共通指定に優先します。

## 型、スキーマ、値 {#types-schema-and-values}

ファイルに宣言された型（NumPy の `dtype` など）と SQL に渡される型は異なることがあります。自動推定は文の準備時に読み込んだサンプルから結果列の型を決定します。
後から別の値が出現しても、実行中に型は変わりません。

- 後半の行でより大きな値や異なる形式が現れたら、サンプル範囲を広げるか型を明示して文を再度準備します。
- `SCHEMA_CHANGED` の場合は[列一覧](/ja/dbms/files/read/inspect/)を再確認します。
- ファイルの内容や解釈の設定が変わった場合は[元データと設定の変更を確認する](/ja/dbms/files/read/operations/#file-changes-and-consistency)に進みます。

通常の列には整数の NULL 予約値と戻り値型ごとの長さ制限があります。JSON と VARCHAR はそれぞれ 32 KiB、TEXT と BINARY はそれぞれ 64 MiB が上限です。
形式ごとのレコード上限や作業メモリの上限に先に達することもあります。元の値をそのまま表現できない場合は[構造化した値と元のバイト列の抽出](/ja/dbms/files/read/extract/)で別の方法を確認します。

## 1 次元の数値リストを ARRAY で返す {#typed-numeric-array}

COPY で保存した CSV、TSV、JSON、JSONL の配列には元の型と上限を指定します。Parquet、HDF5、NPY、NPZ ではファイルから両方を復元します。 [数値配列の保存と復元](/ja/dbms/files/export/formats/#array-formats)

`project.payload=元フィールド` でリストを選び、`type.payload=DOUBLE[65536]` で戻り値の型と上限を指定します。
実際の長さと NULL 要素は保持されます。ネストした配列、数値に変換できない要素、宣言した最大長を超えるリストはエラーです。変換診断でソース、行、フィールドパス、要素の位置を確認します。

| 入力 | 数値配列の例 |
|---|---|
| CSV と TSV | セル内の JSON 数値配列。`type.a=DOUBLE[3]` などで配列型を指定 |
| JSON と JSONL | 数値リスト。整数・DECIMAL には目的の数値型を指定 |
| Parquet | 1 次元の数値 LIST |
| LeRobot v3.0 | `project.payload="observation.state"`と`type.payload=DOUBLE[65536]` |
| NPY と NPZ | 構造化レコードのフィールド内の 1 次元数値配列 |
| HDF5 | compound の数値配列、または可変長数値データセット |
| MCAP | 解釈したメッセージフィールドの固定長・可変長数値配列 |

[実習 SQL とファイル](/ja/dbms/files/read/analysis-load/#read-storage-join)をダウンロードして確認できます。

## フィールドのバイトを BINARY で読む {#binary-fields}

Machbase 9.0 Standard Edition で `type.出力列=BINARY` または `VARBINARY` を指定すると、選択したフィールドのバイト列を 1 行につき 1 つの BINARY 値として取得できます。型を省略すると従来の型推定に従います。

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

[実習ファイル](/ja/dbms/files/read/#binary-lab)では `project.image=data` が `data` フィールドを `image` という列として選択します。`type.image=BINARY` はこの出力名を使います。先頭行は JPEG 画像 1 枚です。

圧縮と列のエンコーディングを解除した後の値が基準です。同じ数値 123 でも CSV では 3 文字、HDF5 では保存された型に応じたバイト列になります。

| 形式 | 選択した値のバイト列 |
|---|---|
| [CSV](/ja/dbms/files/read/formats/csv/#field-bytes), [TSV](/ja/dbms/files/read/formats/tsv/#field-bytes) | 引用符とエスケープを含む |
| [JSON](/ja/dbms/files/read/formats/json/#field-bytes), [JSONL](/ja/dbms/files/read/formats/jsonl/#field-bytes) | 値の元のトークン |
| [MCAP](/ja/dbms/files/read/formats/mcap/#byte-sequence) | メッセージのフィールド、添付、スキーマのデータ |
| [NPY](/ja/dbms/files/read/formats/npy/#field-bytes), [NPZ](/ja/dbms/files/read/formats/npz/#field-bytes) | dtype の幅とバイト順 |
| [HDF5](/ja/dbms/files/read/formats/hdf5/#field-bytes) | ファイル型のバイト順とパディング |
| [Parquet](/ja/dbms/files/read/formats/parquet/#field-bytes) | 物理型の表現 |
| [LeRobot](/ja/dbms/files/read/formats/lerobot/#field-bytes) | 保存パスまたは埋め込みデータ |

SQL NULL と欠落した値は NULL です。有効な 0 バイトの値は空の BINARY です。途中や末尾の 0 も保持します。[RAW との比較](/ja/dbms/files/read/extract/#binary-or-raw) · [値のサイズとメモリ](/ja/dbms/files/read/operations/#binary-size)

## 配列出力の再照会 {#reading-array-exports}

| オプション | 形式 | 既定値 | 動作 |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | 型変換前に通常の NaN を含むすべての NaN を SQL NULL として読みます。 |
| `arrays_as_columns` | NPZ | false | 同じ長さの 1 次元スカラー配列を位置ごとに結合します。`array=` とは併用できません。COPY で保存した数値配列も復元します。 |
| `fill_value_as_null` | HDF5 | false | 数値データセットに明示した同じ型の `_FillValue` を NULL として読み込みます。 |

[出力形式別の詳しい使い方](/ja/dbms/files/export/formats/) → `out.npz`

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[DFQ と DFE によるファイル変換](/ja/dbms/files/export/conversion/)

## ファイル列の型指定 {#file90}

{{< dbms_version_status "changed" "v9.0.0" >}}

CSV に記録された時刻の小数秒を保持するには `type.列名=TIME` を指定します。Standard Edition で、サーバーが書き込める新しいファイルパスを使ってください。

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at)
TO FILE '/tmp/doc90_schedule.csv' FORMAT CSV;
SELECT * FROM READ('file:///tmp/doc90_schedule.csv','header=true',
                   'type.enabled=BOOLEAN','type.work_day=DATE','type.starts_at=TIME');
```

結果は `true`、`2024-02-29`、`09:30:00.123456789` です。現地日時には `LOCAL_TIMESTAMP` または `TIMESTAMP WITHOUT TIME ZONE` を指定します。
Z や時差のある値は DATETIME で読みます。

これまで BOOL を INTEGER、DATE を DATETIME、TIME を LONG で受け取っていたコードでは、[移行ガイド](/ja/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)で戻り値の型を再確認してください。

### ファイル入力と現地時刻 {#file-input-and-local-time}

ファイルの DATETIME 自動認識は既定で UTC、Z と数値時差を優先します。地域名は推定しません。`type.ts=LOCAL_TIMESTAMP` で現地日時を保持し、別に保存した地域名を AT TIME ZONE で適用します。

列ごとの dateformat と timestampformat は全体の書式に優先し、書式の指定は推定に優先します。日と月の順序が曖昧なら VARCHAR のままです。
8 桁の数字は LONG が優先されます。DATE に午前 0 時以外の時刻や不正な日付を指定すると CORRUPT_DATA になることがあります。

`dateformat=YYYY` で読み込んだ年はその年の 1 月 1 日になります。DATE は 0001～9999 年に対応します。DATETIME とエポックナノ秒表現は 1970 年より前や 64 ビットの範囲外の時刻を受け付けません。`12:34:56.123` を TIME として読むと `12:34:56.123000000` です。
SQLCLI の SQL_C_MACHBASE_TIME_NS は 45296123000000 を返します。envelope の nanoseconds_since_midnight は数字の文字列です。

## ロード中の読み取りエラー {#read-errors-during-loading}

CSV と TSV の `on_error=skip` は、レコードの境界が判別できる場合に列数や値変換のエラーがある行をスキップします。[欠落した 1 行を探す](/ja/dbms/files/read/troubleshooting/#csv-rejected-row)では `view=rejects` の結果と格納時の診断を比較できます。
格納先の列長を超える値や重複キーを処理するには [ON ERROR ポリシー](/ja/dbms/sql/syntax/validate/#policy)を指定します。
