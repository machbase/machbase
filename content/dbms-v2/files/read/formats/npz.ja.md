---
type: dbms-v2
title: NPZ を読み込む
weight: 70
toc: true
original: /ja/dbms/dfq/formats/npz/
description: 複数の配列を含むファイルから 1 つを選択したり、長さの等しい配列を列として結合したりします。
nextstep: files/export/formats/npz
---

{{< dbms_since "v9.0.0" >}}

`arrays.npz` には観測レコードと行列が一緒に入っています。[配列一覧](#example-4)でメンバーを確認し、`array=` に拡張子 `.npy` を除いた名前を指定します。配列名は大文字と小文字を区別します。

| 目的 | 指定する値 | 取得結果 |
|---|---|---|
| レコード集計 | [`array=main`](#example-1) | `id` と `v` を含む 5 行 |
| 行列を取得 | [`array=matrix`](#example-6) | 各行に `C1` と `C2` |
| COPY で保存した列単位のファイルを復元 | [`arrays_as_columns=true`](#read-copy-array) | 同じ位置の値を 1 行に結合 |

1 つの配列を選ぶ `array=` と複数の配列を列としてまとめる `arrays_as_columns=true` は同時に指定できません。

## 実習の準備 {#prepare-the-exercise}

[実習ファイル一式](/assets/dbms-v2/ja/9.0/dfq/samples.zip)を **DB サーバー**上の空の `/srv/dfq` に展開します。
ディレクトリを変えた場合は SQL の `/srv/dfq` も変更します。[接続と権限を確認](/ja/dbms-v2/files/read/getting-started/)してから SQL を 1 文ずつ実行します。

`arrays.npz` の `main` と `matrix` は用途が異なります。最初のクエリでは `main` だけを読み込み、`matrix` は[例 6](#example-6)で選択します。
基本のセンサーサンプルでは `id` は 1～5、`v` は ID の 10 倍です。ID の合計は 15、測定値の合計は 150 です。ほかのファイルの配列とまとめて読み込む場合は、選択する配列の型と次元を先に確認してください。

<a id="example-1"></a>

### 1. 構造化配列の数値を集計する {#1-aggregate-numbers-in-a-structured-array}

元の構造化 dtype の id と v を SQL の列として取得します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/npz/01.sql)

## 目的から例を探す {#find-an-example-by-task}

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| 構造化配列の数値を集計する | `format`, `array`, `parallel` | [例 1](#example-1) |
| 出力の別名と型を指定する | `format`, `array`, `names`, `type.key` | [例 2](#example-2) |
| 必要なレコードフィールドだけを選択 | `format`, `array`, `project.key`, `project.reading` | [例 3](#example-3) |
| 配列の構造と圧縮を確認する | `format`, `mode`, `view` | [例 4](#example-4) |
| 1 行をエンベロープとして取得 | `format`, `array`, `columns`, `target`, `row` | [例 5](#example-5) |
| 行列を列として取得する | `format`, `array`, `parallel` | [例 6](#example-6) |
| 強い整合性を指定して配列を読み込む | `format`, `array`, `source.consistency` | [例 7](#example-7) |

[全オプション](#all-format-options) · [エラーと対処](#errors-and-fixes) · [型と構造](#type-structure-and-representation-rules) · [バイト列の抽出](#field-bytes) · [COPY 出力からの配列復元](#read-copy-array)

長い結果は先頭の行だけを表示します。件数は返された行全体の数です。

## ファイルと照会対象 {#file-and-query-target}

```text
arrays.npz (ZIP)
 ├─ main.npy   → array=main   → 構造化配列 id/v、5 行
 └─ matrix.npy → array=matrix → shape [5,2], C1/C2

 mode=inspect + view=arrays → 配列名、dtype、shape、圧縮方式
 array を選択              → 指定したメンバーのデータを読み込む
```

## オプションを組み合わせた例 {#combine-options}

<a id="example-2"></a>

### 2. 出力の別名と型を指定する {#2-set-output-aliases-and-types}

元の順序に従って別名を付け、ID を整数として読み込みます。

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'names=key,reading',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/npz/02.sql)

<a id="example-3"></a>

### 3. 必要なレコードフィールドだけを選ぶ {#3-select-individual-record-fields}

SQL で使うフィールドだけを選択します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'project.key=id',
 'project.reading=v') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/npz/03.sql)

<a id="example-4"></a>

### 4. 配列の構造と圧縮を確認する {#4-check-array-structure-and-compression}

一覧はヘッダー情報です。ペイロード全体を検証したことを意味しません。

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'mode=inspect',
 'view=arrays') ;
```

結果は 2 行で、列は `SOURCE`、`ARRAY_NAME`、`DTYPE`、`SHAPE`、`FORTRAN_ORDER`、`COMPRESSION`、`STORED_BYTES`、`UNCOMPRESSED_BYTES`、`VALIDATION` です。

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/npz/04.sql)

<a id="example-5"></a>

### 5. 1 行をエンベロープ形式で取得する {#5-read-one-row-as-an-envelope}

構造化レコードを元の構造を保った 1 つの値として取得します。

```sql
SELECT DATA
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

| DATA |
| --- |
| {"id":1,"v":10} |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/npz/05.sql)

<a id="example-6"></a>

### 6. 行列を列として取得する {#6-read-a-matrix-as-columns}

2 次元配列では先頭の軸が行に、この例では 2 番目の軸が C1、C2 列に対応します。

```sql
SELECT C1,C2
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/npz/06.sql)

<a id="example-7"></a>

### 7. 強い整合性を指定して配列を読み込む {#7-read-the-selected-array-with-strong-consistency}

クエリの実行中にファイルが置き換わる可能性があり、ある時点の内容を維持したい場合は `source.consistency=strong` を使います。
入力全体を格納できる[一時ディスク](/ja/dbms-v2/files/read/operations/#remote-read-spool)の空き容量を確認してください。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'source.consistency=strong') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/npz/07.sql)

## 数値配列を返す {#return-a-numeric-array}

NPZ メンバーの構造化レコードから 1 次元の数値配列フィールドを選びます。戻り値の型は `type.payload=DOUBLE[65536]` のように指定します。
ネストした配列や宣言した上限を超える入力については [READ の数値リスト変換](/ja/dbms-v2/files/read/read-options/#typed-numeric-array)を参照してください。

## 時刻列の読み込み {#read-time-columns}

{{< dbms_since "v9.0.0" >}}

時刻には `type.t=TIME`、現地日時には `type.l=LOCAL_TIMESTAMP` を使います。NULL を含む論理値は `nan_as_null=true` と `type.b=BOOLEAN` で復元します。

[列の型指定](/ja/dbms-v2/files/read/read-options/#file90)

### COPY と READ で精度を確認 {#check-precision-with-copy-and-read}

Standard Edition でサーバーが書き込める未使用のパスを両方の文に指定します。

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.npz' FORMAT NPZ;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.npz', 'format=npz',
    'arrays_as_columns=true','nan_as_null=true','type.b=BOOLEAN','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[形式別の保存型](/ja/dbms-v2/files/export/types/#file90)

## フィールドのバイトを BINARY で読む {#field-bytes}

[バイナリ実習](/ja/dbms-v2/files/read/#binary-lab)の専用ファイルを用意し、`TO_HEX` でバイト列を確認します。

```sql
SELECT TO_HEX(id), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/sensor.npz', 'format=npz', 'type.id=BINARY',
    'type.v=VARBINARY'
);
```

選択した要素、固定配列、構造化レコードは `numpy_bytes` と同じ順序で、dtype の幅とバイト順を保ちます。ビッグエンディアン 32 ビット整数 123 は `0000007B`、リトルエンディアン 16 ビット整数 `[1,256]` は `01000001` です。
object dtype は対象外です。

## COPY で保存した数値配列を読む {#read-copy-array}

[数値配列の特定の要素を読み込む実習](/ja/dbms-v2/files/export/types/#numpy-fields)で `A[1]` が NULL になる 4 行を配列長と照らし合わせてください。
[2 つのファイルで列が異なる場合](/ja/dbms-v2/files/export/types/#numpy-union)も確認できます。

この節の入力は `/srv/dfq` の基本センサーサンプルと異なります。次の COPY 例で `/srv/export` に配列ファイルを作成してから進んでください。
[数値配列の保存と復元](/ja/dbms-v2/files/export/formats/npz/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

Machbase が記録した要素型と上限は READ が自動復元します。

## エラーと対処法 {#errors-and-fixes}

### 未対応のオプション {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz',
 'format=npz',
 'array=main',
 'unknown_option=true');
```

`INVALID_OPTION` が発生する例です。`unknown_option` を削除し、[オプション表](#all-format-options)で名前と大文字・小文字を確認します。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/npz/08.sql)

### 形式または選択条件のエラー {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.npz',
 'format=npz');
```

`CORRUPT_DATA` エラーが発生します。`bad.npz` は意図的に破損させたサンプルです。元のファイルを再取得するか、正常な実習ファイルに切り替えて再実行してください。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/npz/09.sql)

## 形式別の全オプション {#all-format-options}

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `array` | 未指定 | 形式別の規則を参照 | NPZ メンバー名から最後の.npy だけを除いた論理名。 |
| `nan_as_null` | false | true, false | 型変換前に通常の NaN を含むすべての NaN を SQL NULL として読みます。 |
| `arrays_as_columns` | false | true, false | 同じ長さの 1 次元スカラー配列を位置ごとに結合します。`array=` とは併用できません。COPY で保存した数値配列の列は補助情報を使って復元します。 |
| `names` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,BOOLEAN,DATE,TIME,LOCAL_TIMESTAMP | 列ごとの SQL 型。`*` に列名を指定 |
| `filename` | false | true / false | 元のファイル名の列を追加 |
| `union_by_name` | true | true / false | 複数入力の列の対応付け。形式ごとの制約を確認 |
| `on_error` | error | error,skip | 完全な行で回復可能な変換エラーを処理します。破損全体を無視する設定ではありません。 |
| `max_uncompressed_bytes` | 1073741824 | 1~9223372036854775807 | 選択した圧縮チャンク・メンバーを展開するバイト数の上限。 |
| `max_spool_bytes` | 4294967296 | 1~9223372036854775807 | 実行ごとのスプール容量上限（バイト） |
| `parallel` | auto | auto / false（順次実行） | 指定できる組み合わせは下記を参照 |
| `threads` | 未指定 | 1~32 | ワーカー数の上限。形式によっては逐次実行 |
| `sources` | 未指定 | カンマ区切りのリスト。必要に応じて二重引用符を使用 | 順序付きのファイルリスト。位置引数のパスや `source` との併用不可 |

[READ の共通オプション](/ja/dbms-v2/files/read/read-options/)で `mode`、`columns`、`target`、`row`、`field`、`project.*`、`column.*`、`source`、`raw` を確認します。`parallel` があっても実際に並列処理されるかどうかは形式と入力によります。
このファイルで使える操作は [`view=capabilities`](/ja/dbms-v2/files/read/inspect/#inspect-by-task) で確認してください。

## 優先順位と有効な組み合わせ {#precedence-and-allowed-combinations}

- `array=` にはメンバー名から末尾の `.npy` だけを除いた名前を指定します。大文字と小文字も一致させます。
- 選択したメンバーの CRC を確認します。ほかのメンバーの破損も調べるには、それぞれを取得してください。
- ZIP 自体が破損している場合、`on_error=skip` では解決できません。

[複数ファイル](/ja/dbms-v2/files/read/multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。
glob は通常パスでのみ使用できます。各ファイルで選択した配列のデータ型と次元に互換性があるか確認します。

## 型、構造、表現の詳細な規則 {#type-structure-and-representation-rules}

### 選択した配列の行と列の対応 {#map-the-selected-array-to-rows-and-columns}

| 元の配列 | `READ()` の 1 行 | 列 |
|---|---|---|
| 0D scalar | 値 1 つ | `VALUE` |
| 1D `(N,)` | スカラー 1 つ | `VALUE` |
| 2D `(N,M)`, `M≥1` | 第 2 軸の値 | `C1` … `CM` |
| 2D `(N,0)` | 空配列 `[]` | `VALUE` JSON |
| 3 次元以上 `(N,...)` | 残りの軸全体の配列 | `VALUE` JSON |
| 構造化 0 次元・1 次元 | 1 レコード | 元のフィールド名 |
| 構造化 2 次元以上 | 各フィールドの残りの軸の配列 | フィールドごとの JSON 列 |
| 第 1 軸の長さ 0 | 0 行、dtype のスキーマは維持 | 上記の規則に従う列 |

### dtype ごとの SQL 型 {#sql-types-by-dtype}

| NumPy dtype | 既定の SQL 型 | 値の規則 |
|---|---|---|
| `bool` | INTEGER | false=0, true=1 |
| `i1`, `i2` / `i4` / `i8` | SHORT / INTEGER / LONG | 符号付き整数 |
| `u1`, `u2` / `u4` / `u8` | USHORT / UINTEGER / ULONG | 符号なし整数 |
| `f4` / `f8` | FLOAT / DOUBLE | 元の IEEE 値。native では NaN と ±Infinity を区別 |
| `S` | BINARY | 固定幅の元バイト列と 0 パディングを保持 |
| `U` | VARCHAR または TEXT | UTF-32 を検証して UTF-8 で返し、末尾の NUL パディングだけを除去 |
| `datetime64` | DATETIME | UTC エポックを基準にしたタイムゾーンなしの時刻。NaT は SQL NULL |
| `timedelta64` | LONG | 単位変換前のティック数。NaT は SQL NULL |
| ネストしたレコード、サブ配列、多次元スライス | JSON | 元のネスト構造を論理的な C 順序で返す |

最初の引数にファイルパスを直接指定することもできます。内容から形式を検出しますが、判定が曖昧な場合やファイル名から形式が分からない場合は `format=npy` または `format=npz` を明示します。
標準プロファイル `profile=npy.standard@1`、`profile=npz.standard@1` が固定するのは形式だけです。配列の dtype、shape、NPZ のメンバーまでは固定しません。

同じプロファイルで 1 次元の整数配列と 2 次元の浮動小数点配列をそれぞれ読み込めます。複数の配列がある NPZ から 1 つだけを読み込む場合は、プロファイルを使っていても `array=` でメンバーを選択します。

`FROM 'ファイル名'` と `DESC 'ファイル名'` もファイルの認識を試みます。同名のテーブルやビューが存在する場合はそちらを優先します。SYS 以外のユーザーはサーバーのディレクトリに対する READ 権限が必要です。

### 配列から行と列を作る規則 {#how-an-array-becomes-rows-and-columns}

先頭の軸が行です。元のデータが Fortran 順に保存されていても、値は**論理的な C 順序**で読み込みます。保存時のバイトオフセットは dtype、shape、保存順序から計算します。

そのため `(N,1)` の結果もスカラーの `VALUE` ではなく、**`C1` 列を持つオブジェクトの行**になります。空の構造化 dtype は先頭軸の行数を維持し、`VALUE` に JSON の `{}` を返します。
構造化フィールド内のレコードとサブ配列は JSON として保持します。パディングのバイトは列になりませんが、元のバイト列を抽出するときは保持されます。

### NPZ 内の配列の一覧と選択 {#list-and-select-arrays-in-npz}

NPZ に配列が 1 つだけなら自動的に選択されます。2 つ以上なら `array=名前` で 1 つ選ぶか、`arrays_as_columns=true` で互換性のある配列を結合します。
名前は大文字と小文字を区別し、ZIP メンバー名の**末尾の `.npy` だけを取り除いたもの**です。したがって `main` と `main.npy` は別の配列を選択します。`.npy` というメンバーの空の論理名は `'array='` で明示できます。

一覧と同じ情報はカタログの JSON 配列 `reader.arrays` にもあります。カタログの `shape` は文字列ではなく JSON 数値配列で、`validation` は `header_only` です。

### NumPy の dtype と SQL 型 {#numpy-dtype-and-sql-types}

型は NPY ヘッダーの dtype から決まります。値をサンプリングして数値や日付を推定することはありません。`mode=inspect,view=columns` で結果列の SQL 型を事前に確認できます。

バイト列を格納する SQL 型は **BINARY** で、可変長の入力を受け付けます。`type.列=BINARY` と `type.列=VARBINARY` は同じ宣言です。`S` の論理 `DATA` と正規 JSON では、元のバイト列を **base64 文字列**で表し、`_META` の encoding に `base64` と表示します。
native の BINARY のバイト列と論理出力の base64 文字列を区別してください。

SQL の各整数型には NULL の予約値があります。たとえば `i8` の最小値や `u8` の最大値を既定の SQL 型で読み込むと明示的なエラーになります。
より広い型があればそれを指定し、`i8` や `u8` の境界値には DECIMAL を使えます。`i2` の最小値を `INTEGER` に、`u4` の最大値を `ULONG` に拡張することもできます。

FLOAT と DOUBLE にも SQL NULL 用の予約ビット列があります。`f4` の最大の有限値が既定の FLOAT の予約値と一致するとエラーになりますが、`type.n=DOUBLE` を指定すれば正確な DOUBLE 値として読み込めます。`f8` の DOUBLE 予約値には、さらに広いネイティブの浮動小数点型がないため、元のビット列が必要なら `numpy_bytes` を使います。
NULL との競合は元の dtype ではなく、**選択した SQL 出力型**に基づいて判定します。

`S0` は空のバイト列、`U0` は空の文字列で、どちらも SQL NULL と区別されます。`U` の末尾のパディング以外の NUL 文字、不正な UTF-32 コードポイント、native で表現できない値は暗黙に変換せず、エラーと元のバイト列の取得方法を示します。
既存の `JSON_EXTRACT_STRING` 関数は空の JSON 文字列を抽出すると SQL NULL を返すことがあります。元の値が空かどうかは、native の列か envelope の `DATA` の JSON 値を直接確認してください。
空文字列の例ではインラインの JSON リテラルではなく、ファイルから読み込んだ `DATA` を使います。

### 名前の変更、ネストしたフィールド、型の明示 {#column-names-nested-fields-and-explicit-types}

`names=` は出力列**すべて**の名前を順番に並べた CSV 形式のリストです。個数を列数と一致させ、カンマを含む名前は CSV の規則に従って引用符で囲みます。`filename=true` で末尾にファイル名の列が加わる場合は、その名前も `names=` に含めます。
元の名前の大文字と小文字、Unicode は保持されます。SQL の列名に使えない名前や識別子の衝突があると、自動で改名せずエラーが返ります。`names=` または `project.*=` で安全な別名を指定してください。

`type.*` に使う名前は最終的な出力列名です。`project.x=pose.x` を使ったら、`type.x=INTEGER` のように元のパスではなく別名 `x` に対して指定します。
元の dtype、サブ配列の shape、バイト順、単位はメタデータに残ります。`dateformat`、`timestampformat`、`encoding`、`header`、`delimiter`、`sample_size` はバイナリの dtype の解釈には適用しません。

`datetime64` は元のティック数と単位から UTC 基準の DATETIME を計算します。`Y` と `M` は暦年と暦月として扱い、ほかの固定単位は整数演算で変換します。
エンジンの時刻範囲やナノ秒精度で正確に表現できなければエラーになります。`type.ts=LONG` を指定すると変換前のティック数を確認できます。`timedelta64` は変換前のティック数を LONG で返します。

`datetime64` と `timedelta64` の論理 `DATA` と正規 JSON は、時刻文字列ではなく**元のティック数を表す JSON 整数**です。
NaT は論理出力では JSON の null、native では SQL NULL になります。選択したスカラーが NaT の場合は `_META.validity.fields` に `reason=NaT` を記録します。
大きな配列全体の NaT の位置をメタデータの DOM に際限なく列挙することはありません。この規則は `numpy_source.nat_reporting=selected_scalar_only` で確認できます。
配列全体の dtype、shape、単位、元のビット列は別途保持されます。

### 大きな値、参照、元のバイト列 {#large-values-references-and-raw-bytes}

通常の native JSON セルは実際の正規化後のサイズが **32,768 バイト以下**の場合に限り返されます。行サイズの推定値だけでそれより小さい値が拒否されることはありません。`JSON_EXTRACT_STRING` と `JSON_EXTRACT` が返す VARCHAR の上限も 32,768 バイトです。
下の固定入力では抽出文字列が 32,760 バイト、オブジェクト全体がちょうど 32,768 バイトなので、両方が返ります。抽出結果が上限を超えると、切り詰めたりサーバーを終了したりせずに `Buffer size insufficient.` エラーを返します。
これは元の native JSON セルとは別の**関数の結果**に対する上限です。

大きな配列は最初から JSON DOM 全体を作らず、`_REFS` の再取得操作でアクセスします。非有限の FLOAT と DOUBLE は native SQL では元の IEEE 値ですが、JSON の数値にはできません。
この場合、envelope の DATA は SQL NULL、`_META.selection.status` は `REFERENCE` になります。`_REFS` で `raw_canonical=no`、`raw_numpy=yes` と実行可能なクエリ引数を確認できます。

`numpy_bytes` は選択した値の **NPY ペイロードの元のバイト列**を論理的な C 順序で集めて返します。各スカラーの元のバイト順と `S`、`U` のパディングも保持します。
Fortran 順で保存された場合は、離れた位置にある各要素をオフセットで探して集めます。NPZ では選択したメンバーを展開した後の NPY ペイロードのバイト列であり、ZIP 内の圧縮バイトや元ファイルのオフセットではありません。`_OFFSET` もこの返されたバイト列内のオフセットです。

`raw.representation=canonical_json` は論理値の UTF-8 JSON バイト列をチャンクで返します。有限値の大きな配列は再結合できる JSON になります。
選択した値に NaN や Infinity が含まれる場合は、最初のチャンクを返す前に明示的なエラーになります。表現を指定しない `mode=raw` はファイル自体の物理バイト列を読み込みます。
NPZ では ZIP ファイルのバイト列です。

`_REFS` の `locator.operations.raw_canonical` または `raw_numpy` で `query_args` と `example_sql` を取得できます。
同じ値の再取得には元のソース、target、全体を通した row、絶対フィールドパス、マッピング、ソースのリビジョン確認が必要です。強い整合性のスナップショットを要求した場合は、再取得 SQL がソース集合と選択した NPZ 配列を照合し、ファイルや解釈が変わると明示的なエラーを返します。
NPZ で単一配列を自動選択した場合は、再取得時も実際に選択した名前に固定します。複数の NPZ でそれぞれ異なる単一配列を自動選択した場合は、先頭ファイルの名前を全体に適用せず、ファイルごとの選択と集合全体の整合性チェックを保持します。
単一の NPZ でも、強い整合性を要求した後に元ファイルが置き換わると再取得時に `SOURCE_CHANGED` エラーになります。一時的に展開したメンバーを新しいソースとして扱うことはありません。

最初の SQL の `replay_sql` を新たなクエリとして実行すると、ロケーターで指定した元のバイト列を再取得できます。設定が長すぎて直接表示できない場合は、`READ_SQL` の代わりに `READ_TOKEN` を確認します。

### 複数ファイル、エラー行、実行オプション {#multiple-inputs-rejected-rows-and-execution-options}

よく使う引数を以下に示します。各項目は `'name=value'` の形式で個別の SQL 文字列として渡します。

先頭に複数のファイルを位置引数で指定するか、`sources=` のリストや glob を使えます。同じ形式のファイルを指定順に読み込みます。既定は `union_by_name=true` です。
false ではファイルごとの列集合が異なるとエラーになります。`filename=true` は元のファイル名の列を末尾に追加します。`source.consistency=strong` は最初の結果を返す前に全ファイルのスナップショットを固定します。
通常のソース集合は最大 4096 ファイル、強い整合性を指定する複数ファイル読み込みは最大 256 ファイルです。形式の自動検出で NPY と NPZ が混在する場合は、別々の `READ()` を使い `UNION ALL` で結合します。

既定は `on_error=error` です。`on_error=skip` は**完全な行の native 値の変換に失敗した場合**に限り、その行全体をスキップします。
ヘッダー、dtype、ZIP 構造、CRC、I/O、メモリ、キャンセルのエラーはスキップできません。スキップ可能なエラーは、同じオプションで `mode=inspect,view=rejects` を別途実行して確認します。

`parallel=auto` と `parallel=false` は現在、逐次実行です。`parallel=true` は未対応のためエラーになります。`threads` は 1～32 の範囲で検査されますが、実際にワーカーを使ったとは報告されません。

### 構造の確認、制限、対応範囲 {#inspect-structure-and-check-support-and-limits}

モードは `data`、`list`、`schema`、`inspect`、`elements`、`nodes`、`raw` です。`row=` は元の先頭軸の行を 0 から数えて選択し、`target=rows` と組み合わせます。`field=` はその親の論理値の中のパスです。
たとえば多次元スライスの子配列を調べるには `mode=elements` を使い、`row` と `field` を明示します。NPY と NPZ には JSON の document ターゲットはありません。
既定のターゲットは選択した配列の `rows` です。

NPZ は stored、deflate、ZIP64 のメンバーを読み込めます。ネストしたものを含む object/pickle、複素数、float16 と float128、意味が定まらない単独の void dtype、暗号化 ZIP、論理名が重複したメンバー、複数ディスクの ZIP、未対応の圧縮方式は、読み込みエラーまたは未対応形式のエラーになります。
外部から `.npy.gz`、`.npy.zst`、`.npz.gz`、`.npz.zst` でラップした形式には対応していません。NPZ 内部の deflate とは区別してください。

<a id="dfe--copy"></a>

## 出力ファイルを読み直す {#read-the-exported-file-back}

[エクスポート実習](/ja/dbms-v2/files/export/formats/npz/)で `/srv/export/out.npz` を作成してから実行します。
結果は全 4 行、有効な値 3 件、合計 30、平均 10 です。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[COPY → NPZ](/ja/dbms-v2/files/export/formats/npz/) · [DFQ と DFE でファイルを変換する](/ja/dbms-v2/files/export/conversion/)

## 関連項目 {#related-pages}

- [構造と列の確認](/ja/dbms-v2/files/read/inspect/)
- [構造化された値と元データの抽出](/ja/dbms-v2/files/read/extract/)
- [権限と運用](/ja/dbms-v2/files/read/operations/)
