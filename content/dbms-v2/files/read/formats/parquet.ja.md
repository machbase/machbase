---
type: dbms-v2
title: Parquet を読み込む
weight: 50
toc: true
original: /ja/dbms/dfq/formats/parquet/
description: 2 ファイルのスキーマを確認し、必要な列を読み込んで入れ子のフィールドと元のパスを照合します。
nextstep: files/export/formats/parquet
---

{{< dbms_since "v9.0.0" >}}

分割保存した観測データをまとめて読み込む前に、両ファイルの列名、列順、論理型、NULL の許可、意味を定めるメタデータを照合します。`union_by_name=true` で列順を入れ替えてそろえることはできません。

{{< v2-path "Parquet の確認手順" "[スキーマを確認](#example-6)" "[対象を選択](#example-2)" "[出所の列を追加](#example-3)" "[2 ファイルを合計](#example-4)" >}}

`sensor.parquet` には `id`、`v`、`label`、`day`、`pose`、`items` があります。位置を比較するなら `pose.x`、最初の要素だけが必要なら `items[0]` を選びます。
観測ごとにリストの長さが異なる場合は、[配列要素の展開](#example-7)で要素数と親 ID を一緒に確認してください。

## 実習の準備 {#prepare-the-exercise}

[実習ファイル一式](/assets/dbms-v2/ja/9.0/dfq/samples.zip)を **DB サーバー**上の空の `/srv/dfq` に展開します。
ディレクトリを変えた場合は SQL の `/srv/dfq` も変更します。[接続と権限を確認](/ja/dbms-v2/files/read/getting-started/)してから SQL を 1 文ずつ実行します。

Parquet 対応パッケージで実行します。`sensor.parquet` には CSV のような独立したヘッダー行はなく、型と構造がファイル内で宣言されています。
基本のセンサーサンプルでは `id` は 1～5、`v` は ID の 10 倍です。ID の合計は 15、測定値の合計は 150 です。複数ファイルの宣言が一致しないと `SCHEMA_MISMATCH` が発生します。
リモートファイルでは [`validate_columns=projected` と読み込み範囲](/ja/dbms-v2/files/read/operations/#parquet-column-checks)も確認してください。
選択した列だけを検査してもほかの列の整合性までは判断できません。[リモートファイルの最初の応答](/ja/dbms-v2/files/read/remote-read/ranges/#binary)では、小さなファイルが `206` 応答でも丸ごと含まれる理由を確認できます。

<a id="example-1"></a>

### 1. 元の宣言型で集計する {#1-declared-source-types-and-aggregates}

ファイルの宣言スキーマと内部圧縮を使います。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/01.sql)

## 目的から例を探す {#find-an-example-by-task}

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| 元の宣言型と集計 | `format`, `parallel` | [例 1](#example-1) |
| ネストしたスカラー値を選択 | `format`, `project.key`, `project.x`, `project.first` | [例 2](#example-2) |
| 元ファイルと SQL の数値型を確認 | `format`, `filename`, `type.id` | [例 3](#example-3) |
| 同じスキーマの複数ファイルを読む | `format`, `sources`, `parallel` | [例 4](#example-4) |
| 入れ子のオブジェクトの構造を保持 | `format`, `columns`, `target`, `row`, `field` | [例 5](#example-5) |
| 実際の返却列と型を確認する | `format`, `mode`, `view` | [例 6](#example-6) |
| 配列要素を展開する | `format`, `mode`, `target`, `row`, `field` | [例 7](#example-7) |

[全オプション](#all-format-options) · [エラーと対処](#errors-and-fixes) · [型と構造](#type-structure-and-representation-rules) · [バイト列の抽出](#field-bytes) · [COPY 出力からの配列復元](#read-copy-array)

長い結果は先頭の行だけを表示します。件数は返された行全体の数です。

## オプションを組み合わせた例 {#combine-options}

<a id="example-2"></a>

### 2. ネストしたスカラー値を選択する {#2-project-nested-scalars}

先頭行の `pose.x` は 0.5、`items[0]` は 1 です。元の構造が複数の要素を持っていても、特定の位置だけを選べば観測 1 件につき 1 行を維持できます。

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]') ORDER BY key LIMIT 3;
```

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/02.sql)

<a id="example-3"></a>

### 3. 元ファイル名と SQL の数値型を確認する {#3-check-file-names-and-sql-numeric-types}

仮想 filename 列と元の列の名前が衝突しないようにしてください。

```sql
SELECT id,v,filename
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'filename=true',
 'type.id=LONG') LIMIT 3;
```

| id | v | filename |
| --- | --- | --- |
| 1 | 10 | /srv/dfq/sensor.parquet |
| 2 | 20 | /srv/dfq/sensor.parquet |
| 3 | 30 | /srv/dfq/sensor.parquet |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/03.sql)

<a id="example-4"></a>

### 4. 同じスキーマの複数ファイルを読む {#4-query-files-with-the-same-schema}

列名、順序、型、nullable、意味に関わるメタデータが一致している必要があります。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=parquet', 'sources=/srv/dfq/part-1.parquet,/srv/dfq/part-2.parquet',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 10 | 300 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/04.sql)

<a id="example-5"></a>

### 5. 入れ子のオブジェクトの構造を保つ {#5-preserve-the-structure-of-nested-objects}

選択したオブジェクト構造を DATA として読みます。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

| DATA |
| --- |
| {"x":0.5} |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/05.sql)

<a id="example-6"></a>

### 6. 実際に返る列と型を確認する {#6-check-result-columns-and-types}

外側 SELECT の式ではなく、READ 自体の結果スキーマを確認します。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

結果 6 行のうち先頭 3 行を示します。

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |
| label | TEXT |

結果は 6 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/06.sql)

<a id="example-7"></a>

### 7. 配列要素を展開する {#7-expand-array-elements}

最初の観測の `items` には要素が 2 つあるため、結果も 2 行です。[特定の位置を選択した場合](#example-2)とは異なり、ここで数えた行数は要素数になります。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

結果は 2 行で、列は順に `_SOURCE`、`_TARGET`、`_ROW`、`_TIME_NS`、`_CLOCK`、`DATA`、`_META`、`_REFS`、`_ELEMENT`、`_INDEX` です。

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/07.sql)

## 数値配列を返す {#return-a-numeric-array}

Parquet の 1 次元の数値 LIST を投影すると、実際の長さと NULL 要素が保持されます。戻り値の型は `type.payload=DOUBLE[65536]` のように指定します。
ネストした配列や宣言した上限を超える入力については [READ の数値リスト変換](/ja/dbms-v2/files/read/read-options/#typed-numeric-array)を参照してください。

## 時刻列の読み込み {#read-time-columns}

{{< dbms_since "v9.0.0" >}}

現地の予約日時は `LOCAL_TIMESTAMP` で読みます。時差付きの測定値には DATETIME を指定します。

[列の型指定](/ja/dbms-v2/files/read/read-options/#file90)

### COPY と READ で精度を確認 {#check-precision-with-copy-and-read}

Standard Edition でサーバーが書き込める未使用のパスを両方の文に指定します。

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.parquet' FORMAT PARQUET;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.parquet', 'format=parquet');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[形式別の保存型](/ja/dbms-v2/files/export/types/#file90)

上のファイルの現地日時がソウルの時刻であれば、次のように実際の時点を求めます。サーバーの DATETIME の表示はセッションのタイムゾーンに従います。

```sql
SELECT l, l AT TIME ZONE 'Asia/Seoul' AS measured_at
FROM READ('source=/tmp/mb90_round.parquet');
```

## フィールドのバイトを BINARY で読む {#field-bytes}

[バイナリ実習](/ja/dbms-v2/files/read/#binary-lab)の専用ファイルを用意し、`TO_HEX` でバイト列を確認します。

```sql
SELECT TO_HEX(id)
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.id=BINARY'
);
```

文字列とバイナリ値は内容だけを読み込みます。整数、浮動小数点数、DATE、TIME、対応する TIMESTAMP は物理型のリトルエンディアン表現で返します。
論理型が INT8 や INT16 でも物理サイズは 4 バイトです。例の INT16 の値 123 は `7B000000` になります。

BOOLEAN、DECIMAL、INT96、ナノ秒 TIMESTAMP、FLOAT16・FLOAT32 の NaN、STRUCT・LIST・MAP 全体は対象外です。対応する子フィールドを指定するか型を省略します。

## COPY で保存した数値配列を読む {#read-copy-array}

この節の入力は `/srv/dfq` の基本センサーサンプルと異なります。次の COPY 例で `/srv/export` に配列ファイルを作成してから進んでください。
[数値配列の保存と復元](/ja/dbms-v2/files/export/formats/parquet/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;
```

Machbase が記録した要素型と上限は READ が自動復元します。

## エラーと対処法 {#errors-and-fixes}

### 未対応のオプション {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet',
 'format=parquet',
 'unknown_option=true');
```

`INVALID_OPTION` が発生する例です。`unknown_option` を削除し、[オプション表](#all-format-options)で名前と大文字・小文字を確認します。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/08.sql)

### 形式または選択条件のエラー {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.parquet',
 'format=parquet');
```

`CORRUPT_DATA` エラーが発生します。`bad.parquet` は意図的に破損させたサンプルです。元のファイルを再取得するか、正常な実習ファイルに切り替えて再実行してください。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/parquet/09.sql)

## 形式別の全オプション {#all-format-options}

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `source.mode` | 未指定 | prefix | `/`で終わる S3 URI 配下の Parquet を探索 |
| `partitioning` | 未指定 | hive | S3 プレフィックスのキー=値のパスを文字列型の列に追加 |
| `validate_columns` | all | all, projected | リモート native 照会で必要な列だけを検証するには projected を指定 |
| `sources` | 未指定 | カンマ区切りのリスト。必要に応じて二重引用符を使用 | 順序付きのファイルリスト。位置引数のパスや `source` との併用不可 |
| `names` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,BINARY,VARBINARY,LOCAL_TIMESTAMP | 列ごとの SQL 型。`*` に列名を指定 |
| `filename` | false | true / false | 元のファイル名の列を追加 |
| `parallel` | auto | auto,false | 指定できる組み合わせは下記を参照 |
| `on_error` | error | error | error だけに対応。エラー行のスキップは不可 |
| `union_by_name` | false | false のみ対応 | 複数入力の列の対応付け。形式ごとの制約を確認 |

[READ の共通オプション](/ja/dbms-v2/files/read/read-options/)で `mode`、`columns`、`target`、`row`、`field`、`project.*`、`column.*`、`source`、`raw` を確認します。`parallel` があっても実際に並列処理されるかどうかは形式と入力によります。
このファイルで使える操作は [`view=capabilities`](/ja/dbms-v2/files/read/inspect/#inspect-by-task) で確認してください。

## 優先順位と有効な組み合わせ {#precedence-and-allowed-combinations}

- `parallel` に指定できるのは `auto` と `false` だけです。どちらも同期的に実行します。
- `union_by_name=true` と `on_error=skip` には対応していません。
- 複数ファイルは列名、順序、論理型、nullable、意味に関わるメタデータがすべて一致する必要があります。
- 存在しないネストしたフィールドを指定するとエラーです。親が NULL の場合、宣言済みの子フィールドは SQL NULL になります。

[複数ファイル](/ja/dbms-v2/files/read/multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。
glob は通常パスでのみ使用できます。列名、順序、型、NULL の許可が一致する必要があります。`union_by_name=true` は使用できません。

## 型、構造、表現の詳細な規則 {#type-structure-and-representation-rules}

### 元の型と SQL の戻り値の型 {#source-types-and-sql-return-types}

| Parquet/Arrow の保存型 | デフォルトのネイティブ SQL 結果型 | envelope の正規値 |
|---|---|---|
| BOOLEAN | BOOLEAN | JSON boolean |
| 符号付き 8・16、32、64 ビット整数 | SHORT, INTEGER, LONG | 正確な 10 進文字列 |
| 符号なし 8・16、32、64 ビット整数 | USHORT, UINTEGER, ULONG | 正確な 10 進文字列 |
| FLOAT16/FLOAT32, FLOAT64 | FLOAT, DOUBLE | 有限値は JSON 数値、非有限値は文字列 `NaN`、`Infinity`、`-Infinity` |
| STRING | VARCHAR | UTF-8 文字列 |
| BINARY、FIXED_LEN_BYTE_ARRAY | BINARY | base64 文字列 |
| DECIMAL | 対応精度の範囲内の DECIMAL | スケールを維持する正確な 10 進文字列 |
| DATE | DATE | 元の単位で正確なティック数を表した文字列 |
| TIMESTAMP、INT96 | DATETIME (UTC) / TIMESTAMP WITHOUT TIME ZONE | 元の単位で正確なティック数を表した文字列 |
| TIME | TIME(9) | 元の単位で正確なティック数を表した文字列 |
| STRUCT | JSON | オブジェクト |
| LIST | JSON | 配列 |
| MAP | JSON | `[{"key":...,"value":...},...]` 形式のエントリ配列 |

SQL のテーブル関数 `READ()` でサーバー上の Parquet ファイルを照会します。既定の論理ターゲットは `rows` で、結果は既定で native の SQL 列です。

`format=parquet` を明示するか、ファイル内容から形式を自動検出します。拡張子が異なっても内容で判断します。自動検出では先頭の `PAR1` や `PARE` に加えて、フッターのマジックバイトと長さまで確認します。
そのため、偶然同じ文字列で始まる正常な CSV を Parquet と誤認しません。

[S3 の Parquet](/ja/dbms-v2/files/read/remote-read/s3/#s3-parquet-multiple) はオブジェクト一覧とプレフィックスに対応します。
HTTP(S) と S3 は条件に応じて[部分読み込み](/ja/dbms-v2/files/read/operations/#remote-read-spool)を使います。
このクエリではローカルの Hive データセット、暗号化 Parquet、Arrow IPC、Feather は対象外です。結果を Parquet ファイルに書き出すには [`COPY TO FILE … FORMAT PARQUET`](/ja/dbms-v2/files/export/formats/parquet/) を使います。

ローカルパスは DB サーバーのファイルシステムを基準に解釈します。一般ユーザーには読み込み対象の[ディレクトリ権限またはリモート権限](/ja/dbms-v2/files/read/operations/)が必要です。

`list`、`schema`、`inspect` は READ 共通の結果スキーマと診断形式を使います。`parquet.standard@1` プロファイルも指定できます。

元の型、NULL の許可、精度、スケール、時刻単位、タイムゾーンは型定義とメタデータに保持されます。

- 辞書（dictionary）は保存されている値の型で読み込みます。
- 未知の拡張型は、対応する保存型で読み込み、元の拡張メタデータを保持します。
- その保存型でも安全に表現できなければエラーを返します。

構造は元のまま保ちます。

- MAP をオブジェクトに変換せず、キーの元の型、エントリーの順序、重複キーを維持します。
- 入れ子フィールドを自動で平坦化せず、元の名前と大文字・小文字を保ちます。

そのため、SQL の名前が長すぎる場合や大文字と小文字を区別せずに比較すると重複する場合、native クエリは拒否されます。`names=` で改名するか envelope を使います。

SQL NULL は空文字列、空の BINARY、空の LIST、空の MAP と区別します。

ネイティブの FLOAT と DOUBLE は NaN、無限大、負のゼロをそのまま保持します。DB が NULL として予約するビット列と範囲外の値は拒否します。
整数の NULL 予約値も通常の値として暗黙には返しません。

タイムゾーン付きの TIMESTAMP には DATETIME の範囲が適用されます。元のティック数が必要なら envelope を使ってください。タイムゾーンなしの TIMESTAMP はローカル時刻をそのまま保持します。

DECIMAL がエンジンの上限を超えると、既定の native クエリの準備時にエラーになります。精度は最大 65、スケールは 0～30 です。

上限を超える値は envelope で読み込むか、`type.amount=TEXT` または `type.amount=JSON` を明示して正確な十進表現で取得します。
元の DECIMAL のメタデータと、明示した SQL 戻り値型の精度およびスケールは別々に保持されます。

ネストした native JSON にも SQL の JSON セルサイズ上限が適用されます。より大きなネスト値を native で取得するには、その最上位列に `type.<列>=TEXT` を指定します。

envelope、探索、canonical raw の各経路にも文の作業メモリ上限と READ の深さや値サイズの上限が適用されます。

ファイルの順序は指定方法で決まります。明示的なリストでは引数の順序、glob では READ 共通処理で準備したソート順を維持します。

スキーマの違いで `SCHEMA_MISMATCH` が発生したら、まず[例 6](#example-6)で各ファイルの列を比較してください。列順の変更、型の昇格、欠落した列の NULL 補完は自動では行いません。

ファイル数の上限は 4,096 で、`source.consistency=strong` で複数ファイルを読み込む場合は 256 です。

共通の厳密なパス構文でネストした値を選択します。引用符が必要なフィールド名には READ のパスの引用規則を適用します。

対象を指定しない stored raw は、元のファイル全体のバイト列を返します。

個々の論理セルは圧縮ページや複数の列チャンクに分散して保存されるため、連続した stored のバイト範囲として取得できません。論理値の raw には正規 JSON を使います。
論理配列のインデックスと物理ファイルのオフセットは区別してください。

静的パッケージは非圧縮、Snappy、Gzip、Brotli、Zstd、LZ4 系に対応します。

- LZO や暗号化ファイルは `UNSUPPORTED_FORMAT` になります。
- フッターやページの破損は `CORRUPT_DATA` になります。
- I/O、権限、キャンセル、メモリ上限による失敗では、元の診断がそのまま保持されます。

`strong` での実行は JOIN の再スキャンが終わるまで専用のスナップショットを保持します。

`best_effort` での実行は Arrow のバッチキャッシュに値が残っていても、行の出力前後にソースの変更とキャンセルの有無を確認します。

<a id="dfe--copy"></a>

## 出力ファイルを読み直す {#read-the-exported-file-back}

[COPY → PARQUET](/ja/dbms-v2/files/export/formats/parquet/) · [DFQ と DFE でファイルを変換する](/ja/dbms-v2/files/export/conversion/)

## 関連項目 {#related-pages}

- [構造と列の確認](/ja/dbms-v2/files/read/inspect/)
- [構造化された値と元データの抽出](/ja/dbms-v2/files/read/extract/)
- [権限と運用](/ja/dbms-v2/files/read/operations/)
