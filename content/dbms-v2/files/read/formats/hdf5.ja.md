---
type: dbms-v2
title: HDF5 を読み込む
weight: 90
toc: true
original: /ja/dbms/dfq/formats/hdf5/
description: データセットを 1 つだけ選ぶ場合と、同じグループ内の複数のデータセットを列として結合する場合を比較します。
nextstep: files/export/formats/hdf5
---

{{< dbms_since "v9.0.0" >}}

HDF5 ファイル内部のパスと DB サーバー上のファイルパスを区別します。`READ` の第 1 引数にはファイル名、`dataset` または `group` には内部パスを指定します。**2 つのオプションのどちらか一方だけを指定してください。**

| ファイル内の構造 | 選択 | SQL の結果 |
|---|---|---|
| `/records` の複合レコード | [`dataset=/records`](#example-1) | 各レコードのフィールドを `id` 列と `v` 列に割り当て |
| `/table/id` と `/table/v` | [`group=/table`](#example-2) | グループ直下の配列の同じ位置を 1 行にまとめる |
| `/matrix` の 5×2 行列 | [`dataset=/matrix`](#example-4) | 5 行、列名は `C1` と `C2` |

初めて扱うファイルでは[データセット一覧](#example-5)でパスと次元を確認します。同じグループにある配列でも、同じ位置が同じ観測に対応しているか元の作成規則で確認してください。

<figure class="v2-figure">
<figcaption>同じ測定値 5 件を保存した 2 つの構造</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="records の複合レコードと table グループの id・v 配列から同じ 2 列が得られます。" viewBox="0 0 760 238" xmlns="http://www.w3.org/2000/svg">
<title>HDF5 のデータセットとグループを SQL 列に対応付ける</title>
<rect x="18" y="20" width="315" height="83" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<rect x="18" y="124" width="315" height="94" rx="8" fill="var(--wash)" stroke="var(--line)"/>
<text x="175" y="51">dataset=/records</text>
<text x="175" y="78" class="flow-detail">(1, 10)   (2, 20)   …   (5, 50)</text>
<text x="175" y="150">group=/table</text>
<text x="175" y="176" class="flow-detail">/table/id　[ 1, 2, 3, 4, 5 ]</text>
<text x="175" y="198" class="flow-detail">/table/v　[ 10, 20, 30, 40, 50 ]</text>
<g stroke="var(--a)" stroke-width="2" fill="none"><path d="M333 60 H382 Q395 60 395 73 V155 Q395 170 382 170 H333 M395 115 H470 m-8 -6 8 6 -8 6"/></g>
<rect x="472" y="20" width="265" height="198" rx="8" fill="var(--tint)"/>
<text x="605" y="49">SQL 結果 · 5 行</text>
<g stroke="var(--a)" stroke-width="1"><path d="M503 84 H707 M605 60 V199"/></g>
<text x="555" y="76">id</text><text x="655" y="76">v</text>
<text x="555" y="103" class="flow-detail">1</text><text x="655" y="103" class="flow-detail">10</text>
<text x="555" y="125" class="flow-detail">2</text><text x="655" y="125" class="flow-detail">20</text>
<text x="555" y="147" class="flow-detail">3</text><text x="655" y="147" class="flow-detail">30</text>
<text x="555" y="169" class="flow-detail">4</text><text x="655" y="169" class="flow-detail">40</text>
<text x="555" y="191" class="flow-detail">5</text><text x="655" y="191" class="flow-detail">50</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>dataset=/records</strong><br>1 レコード内に id と v を一緒に保存します。</div>
<div><strong>group=/table</strong><br>2 つの配列の先頭要素が、ID 1、値 10 の 1 行になります。</div>
</div>
<p>2 つのパスで同じ観測値の配置が異なります。どちらか一方を読むと 5 行、測定値の合計は 150 です。</p>
</figure>

## 実習の準備 {#prepare-the-exercise}

[実習ファイル一式](/assets/dbms-v2/ja/9.0/dfq/samples.zip)を **DB サーバー**上の空の `/srv/dfq` に展開します。
ディレクトリを変えた場合は SQL の `/srv/dfq` も変更します。[接続と権限を確認](/ja/dbms-v2/files/read/getting-started/)してから SQL を 1 文ずつ実行します。

HDF5 に対応したパッケージで実行します。最初のクエリは `sensor.h5` の `/records` を、次は `/table` を読みます。同じ測定値を別々に配置した例です。
基本サンプルでは `id` は 1～5、`v` は ID の 10 倍です。ID の合計は 15、測定値の合計は 150 です。

<a id="example-1"></a>

### 1. データセットのレコードを読み込んで集計する {#1-read-and-aggregate-dataset-records}

`/records` の 1 レコードが SQL の 1 行です。`id` と `v` フィールドを列として読み込み、`v` を合計します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/01.sql)

## 目的から例を探す {#find-an-example-by-task}

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| データセットのレコードの読み込みと集計 | `format`, `dataset`, `parallel` | [例 1](#example-1) |
| グループ内のデータセットを列として結合 | `format`, `group`, `source.consistency` | [例 2](#example-2) |
| データセットのフィールドを選択して型を指定 | `format`, `dataset`, `project.key`, `project.reading`, `type.key` | [例 3](#example-3) |
| 行列データセットの先頭 3 行を表示 | `format`, `dataset`, `parallel` | [例 4](#example-4) |
| データセットとグループの一覧の確認 | `format`, `mode`, `view` | [例 5](#example-5) |
| 選択したデータセットの SQL スキーマ | `format`, `dataset`, `mode`, `view` | [例 6](#example-6) |
| 論理行を envelope で保持 | `format`, `dataset`, `columns`, `target`, `row` | [例 7](#example-7) |

[全オプション](#all-format-options) · [エラーと対処](#errors-and-fixes) · [型と構造](#type-structure-and-representation-rules) · [バイト列の抽出](#field-bytes) · [COPY 出力からの配列復元](#read-copy-array)

長い結果は先頭の行だけを表示します。件数は返された行全体の数です。

## ファイルと照会対象 {#file-and-query-target}

```text
sensor.h5
 ├─ /records        → dataset=/records → 複合型 id/v、5 行
 ├─ /table
 │   ├─ id [5]      ┐
 │   └─ v  [5]      ┴→ group=/table → id/v、5 行
 └─ /matrix [5,2]   → dataset=/matrix → C1/C2

 mode=inspect + view=datasets → ファイル内のパスを一覧表示
```

## オプションを組み合わせた例 {#combine-options}

<a id="example-2"></a>

### 2. グループ内のデータセットを列として結合する {#2-combine-datasets-in-a-group-as-columns}

グループ直下のデータセットの第 1 軸を基準に行を結合します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'group=/table',
 'source.consistency=strong') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/02.sql)

<a id="example-3"></a>

### 3. データセットのフィールドを選び、型を指定する {#3-project-dataset-fields-and-set-their-types}

元のパスと出力の別名を区別します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'project.key=id',
 'project.reading=v',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/03.sql)

<a id="example-4"></a>

### 4. 行列データセットの先頭 3 行を読み込む {#4-read-the-first-three-rows-of-a-matrix-dataset}

`/matrix` の形状は `[5,2]` です。第 1 軸の長さ 5 が行数、第 2 軸の長さ 2 が列数です。この例は `C1` 順に並べて先頭 3 行だけを返します。

```sql
SELECT C1,C2
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/04.sql)

<a id="example-5"></a>

### 5. データセットとグループの一覧を調べる {#5-list-datasets-and-groups}

選択前に内部パスと型を確認します。

```sql
SELECT DATASET,KIND,DTYPE,SHAPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'mode=inspect',
 'view=datasets') ;
```

結果 6 行のうち先頭 3 行を示します。

| DATASET | KIND | DTYPE | SHAPE |
| --- | --- | --- | --- |
| / | group | none | [] |
| /matrix | dataset | int64 | [5,2] |
| /records | dataset | compound | [5] |

結果は 6 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/05.sql)

<a id="example-6"></a>

### 6. 選択したデータセットの SQL スキーマ {#6-sql-schema-of-the-selected-dataset}

HDF5 の元の型（`dtype`）と SQL の結果型が異なることがあります。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/06.sql)

<a id="example-7"></a>

### 7. 論理行を envelope で保持する {#7-preserve-a-logical-row-as-an-envelope}

複合レコードの元の構造を維持します。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

| DATA |
| --- |
| {"id":"1","v":"10"} |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/07.sql)

## 数値配列を返す {#return-a-numeric-array}

複合レコードの数値配列フィールドと、対応する可変長の数値データセットを読み込みます。戻り値の型は `type.payload=DOUBLE[65536]` のように指定します。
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
TO FILE '/tmp/mb90_round.h5' FORMAT HDF5;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.h5', 'format=hdf5',
    'group=/','nan_as_null=true','fill_value_as_null=true');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[形式別の保存型](/ja/dbms-v2/files/export/types/#file90)

## フィールドのバイトを BINARY で読む {#field-bytes}

[バイナリ実習](/ja/dbms-v2/files/read/#binary-lab)の専用ファイルを用意し、`TO_HEX` でバイト列を確認します。

```sql
SELECT TO_HEX("VALUE")
FROM READ(
    '/srv/dfq/binary/samples/sensor.h5', 'format=hdf5', 'dataset=/num',
    'type.VALUE=BINARY'
);

SELECT TO_HEX("VALUE")
FROM READ(
    '/srv/dfq/binary/samples/sensor.h5', 'format=hdf5', 'dataset=/fixed',
    'type.VALUE=BINARY'
);
```

ファイルの型が持つバイト順と固定長パディングを維持します。`num` のビッグエンディアン整数 123 は `0000007B` です。`fixed` は途中と末尾の 0 を含む `61006200` です。

固定配列、固定長構造体、可変長文字列、要素幅が固定の VLEN を読めます。可変参照を含む構造体全体や複数データセットのグループ全体は指定できません。データセットか子フィールドを選びます。

## COPY で保存した数値配列を読む {#read-copy-array}

この節の入力は `/srv/dfq` の基本センサーサンプルと異なります。次の COPY 例で `/srv/export` に配列ファイルを作成してから進んでください。
[数値配列の保存と復元](/ja/dbms-v2/files/export/formats/hdf5/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

Machbase が記録した要素型と上限は READ が自動復元します。

## エラーと対処法 {#errors-and-fixes}

### 未対応のオプション {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.h5',
 'format=hdf5',
 'dataset=/records',
 'unknown_option=true');
```

`INVALID_OPTION` が発生する例です。`unknown_option` を削除し、[オプション表](#all-format-options)で名前と大文字・小文字を確認します。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/08.sql)

### 形式または選択条件のエラー {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.h5',
 'format=hdf5');
```

`CORRUPT_DATA` が発生する例です。`bad.h5` は意図的に破損させたファイルです。元データを入手し直すか、正常な実習ファイルで試してください。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/hdf5/09.sql)

## 形式別の全オプション {#all-format-options}

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `dataset` | 未指定 | 形式別の規則を参照 | / で始まる HDF5 データセットのパス |
| `group` | 未指定 | 形式別の規則を参照 | / で始まる HDF5 グループのパス |
| `nan_as_null` | false | true, false | 型変換前に通常の NaN を含むすべての NaN を SQL NULL として読みます。 |
| `fill_value_as_null` | false | true, false | 数値データセットに明示した同じ型の `_FillValue` を NULL として読み込みます。 |
| `names` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,DATE,TIME,LOCAL_TIMESTAMP | 列ごとの SQL 型。`*` に列名を指定 |
| `filename` | false | true / false | 元のファイル名の列を追加 |
| `sources` | 未指定 | カンマ区切りのリスト。必要に応じて二重引用符を使用 | 順序付きのファイルリスト。位置引数のパスや `source` との併用不可 |
| `union_by_name` | true | true / false | 複数入力の列の対応付け。形式ごとの制約を確認 |
| `on_error` | error | error,skip | 完全な行で回復可能な変換エラーを処理します。破損全体を無視する設定ではありません。 |
| `parallel` | auto | auto / false（順次実行） | 指定できる組み合わせは下記を参照 |
| `threads` | 1 | 1~32 | ワーカー数の上限。形式によっては逐次実行 |
| `max_value_bytes` | 67108864 | 1~2147483647 | 論理値と読み込みチャンクのバイト数上限。作業全体の上限とは別 |

[READ の共通オプション](/ja/dbms-v2/files/read/read-options/)で `mode`、`columns`、`target`、`row`、`field`、`project.*`、`column.*`、`source`、`raw` を確認します。`parallel` があっても実際に並列処理されるかどうかは形式と入力によります。
このファイルで使える操作は [`view=capabilities`](/ja/dbms-v2/files/read/inspect/#inspect-by-task) で確認してください。

## 優先順位と有効な組み合わせ {#precedence-and-allowed-combinations}

- `dataset` と `group` のどちらかを選び、`/` で始まる内部パスを指定します。
- `group` では直下のデータセットだけを列として結合します。
- `parallel=auto` と `parallel=false` は逐次処理します。`true` は使用できません。
- 外部リンク、仮想データセット（VDS）、外部の生データストレージ、任意の動的プラグインは使用できません。

[複数ファイル](/ja/dbms-v2/files/read/multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。
glob は通常パスでのみ使用できます。各ファイルで選択した配列のデータ型と次元に互換性があるか確認します。

## 型、構造、表現の詳細な規則 {#type-structure-and-representation-rules}

### データセットの行と列の対応 {#map-a-dataset-to-rows-and-columns}

| 元のデータセット | SQL 行 | 既定の列 |
|---|---:|---|
| scalar |1 行 | VALUE |
| 1 次元 `(N)` |N 行 | VALUE |
| 2 次元の数値配列 `(N,M)` |N 行 | C1 … CM |
| 3 次元以上 `(N,…)` |N 行 | 残りの軸の配列を格納する VALUE |
| 複合レコード |第 1 軸が基準 | メンバー別の列。入れ子のレコードと配列メンバーは JSON または TEXT |
| 第 1 軸が 0 または null データ空間 |0 行 | 宣言された dtype に従う列 |
| `(N,0)` |N 行 | 空配列の値 |

まず `dataset` または `group` を指定してから次元とフィールドに応じて列を選んでください。[例 6](#example-6) で元の型と SQL 型を比較できます。

### データセットとグループを選択する {#select-a-dataset-or-group}

データセット（dataset）は配列またはレコードの集合です。グループ（group）はデータセットを格納するフォルダーに相当します。

`dataset` と `group` は併用できません。どちらのパスも `/` で始まり、大文字と小文字を区別します。dataset でグループを指定したり、group でデータセットを指定したりするとエラーになります。

ファイルに**一意なデータセットが 1 つ**しかない場合、選択を省略できます。同じデータセットへの内部リンクは別のデータとして数えません。

複数の異なるデータセットを含むファイルをクエリするときは、dataset または group を選びます。特定のデータセットの SQL 列を確認するには、選択オプションを指定できる `mode=inspect, view=columns` を使います。

ファイル名だけで構造を調べるには DESC を使います。返される内容はファイルにより異なります。

- 固有のデータセットが 1 つなら、従来の NAME、TYPE_NAME、COLUMN_SIZE の列情報が表示されます。
- 一意なデータセットが 0 個または複数の場合は DATASET、KIND、DTYPE、SHAPE の構造一覧が自動で返ります。[例 5](#example-5) はサンプルの実際の出力から空白と改行だけを整えたものです。

ハードリンクやソフトリンクによる別名は同じデータセットとして数えます。

構造一覧を読む際は次の点に注意してください。

- DTYPE は HDF5 の元の型です。SQL の結果型とは区別してください。
- 構造の確認では長い文字列や参照先のデータをネイティブ SQL 値に変換しません。
- 構造の確認でもファイル破損、権限不足、リソース不足のエラーは通知されます。

同じ説明を SQL で取得するには `mode=inspect, view=describe`、HDF5 の構造全体を明示して取得するには `mode=inspect, view=structure` を使います。
どちらも通常の READ データ取得および `view=columns` を明示した場合のデータセット選択規則に従います。

ファイル名ではなく HDF5 のシグネチャで判定します。拡張子が `.bin` でも HDF5 形式なら読み込めます。ユーザーブロックの後にあるシグネチャも調べます。
形式を固定するには `'format=hdf5'` を追加します。

HDF5 のみが対象です。HDF4 には対応していません。

固定プロファイルも使えます。プロファイルで固定した設定を同じ呼び出しで再指定すると、OPTION_CONFLICT が発生する場合があります。

### 配列から行と列を作る規則 {#how-an-array-becomes-rows-and-columns}

例えば `/matrix` の先頭行が `[1,10,-1]` なら C1=1、C2=10、C3=-1 になります。

group を指定すると**直下のデータセットのみ**を結合します。下位グループを再帰的に結合することはありません。

- スカラー以外のデータセットは第 1 軸の長さをそろえる必要があります。異なっていると SCHEMA_MISMATCH になります。
- スカラーデータセットの値は全行で繰り返されます。すべてがスカラーの場合、結果は 1 行です。
- グループ直下にデータセットがない場合は INVALID_OPTION が発生します。

グループの `state[N,2]` は `state.C1` と `state.C2` に展開されます。列はデータセット名の UTF-8 バイト順、メンバー順、配列の列順で並びます。

### 列名と必要なフィールドを選ぶ {#choose-column-names-and-fields}

SQL では点を含む列名を `"state.C1"` のように二重引用符で囲みます。READ のパスでも**点を含む 1 つのキー**と入れ子のパスを区別してください。

`names` を使う場合は次の規則に従います。

- 出力列の総数と同じ数の名前を指定します。`filename=true` の場合は仮想列 filename も数に含めます。
- 別名の適用後に大文字と小文字を区別せずに比較し、名前が重複すればエラーになります。
- `type.*` には**別名を適用した後**の名前を使います。
- 名前はカンマで区切ります。名前自体にカンマが含まれるときは READ 共通の CSV 引用規則に従います。

### SQL の型と大きな値 {#sql-types-and-large-values}

HDF5 には dtype があるため、通常の数値型を文字列のサンプルから推定する必要はありません。SQL の結果型は元の dtype と異なる場合があります。

ネイティブで返せる浮動小数点数は標準 IEEE の 32・64 ビットのみです。`type.*=DOUBLE` を指定しても、IEEE の 16・128 ビットや非標準の精度・指数の配置は自動変換されません。
メタデータまたは対応する固定幅の生バイト列で確認してください。

enum を bool と解釈するのも、FALSE=0 と TRUE=1 が正確に対応する標準形式に限ります。それ以外の enum は元の整数コードとラベルを保持します。

デフォルトの結果型を変更するには type.* を使います。元の dtype、列挙型のラベル、バイト順は変わりません。

SQL の整数型には NULL 用の予約値があり、通常の数値として返せません。LONG の最小値や ULONG の最大値が該当します。

8 ビットの元データを SHORT や USHORT に拡張した場合は、**拡張後の SQL 型**の予約値を基準に検査します。競合すると NATIVE_VALUE_UNREPRESENTABLE になり、値を暗黙に NULL に変えることはありません。

これらの値は、値に応じて VARCHAR、TEXT、DECIMAL の結果型、エンベロープ、対応する raw 表現から選んで読み込みます。

値が自動的に NULL に置き換えられることはありません。

- NaN、Inf、SQL NULL 用に予約された浮動小数点値を区別します。
- 埋め込み値（fill value）が 0 というだけで SQL NULL に変換されることはありません。
- 空文字列と空配列は NULL と別です。
- SQL の文字列で表現できない内部 NUL が残っていても、暗黙に切り捨てて返すことはありません。

大きな複合値のデフォルト型は、実際の値のサイズではなく dtype と shape から見積もった **JSON 長の安全側の上限**で決まります。32,768 バイトを超える可能性のある固定長配列やオブジェクト、長さが未確定の VLEN 複合値は TEXT になることがあります。

そのため、実際の行が小さくても結果型が TEXT の場合があります。

ネイティブ SQL の整数列は整数を返します。エンベロープ内の正規 JSON では、64 ビットの精度を保つため整数を 10 進文字列で表すことがあります。

このため、ここでは `JSON_EXTRACT_STRING` で取り出した後、LONG などに変換します。

### スキーマと属性を確認する {#inspect-the-schema-and-attributes}

SQL の結果列は view=columns、元の論理フィールドは mode=schema で確認します。

選択したデータセットまたはグループの属性は meta.hdf5.attributes で追加します。JSON を含む TEXT なので、既存の JSON 関数で値を取り出せます。

サンプル `sensor.h5` の `/table` には `run=7` があります。`/table/id` 自体の unit はそのデータセットを選んで確認します。

併用できるパスは `meta.hdf5.dataset`、`meta.hdf5.group`、`meta.hdf5.file_row` です。

- 選択方法に対応しない側のデータセット名またはグループ名は NULL です。例として `dataset` を使うと `meta.hdf5.group` は NULL になります。
- `file_row` は**現在のファイル内で** 0 から始まる行番号です。複数ファイルを結合した結果全体の行番号とは異なります。

各オブジェクトの属性（attributes）はカタログでも照会できます。

現在の実行でファイルを開いた時点で属性を読み取り、固定します。同じプリペアドステートメントでも次の Execute では新しく開いたファイルの属性を読み取ります。
dtype、shape、enum 宣言の変更で既存のスキーマを使えなくなると SCHEMA_CHANGED が発生するため、文を再度準備してください。

標準の次元スケールの DIMENSION_LIST など、参照を含む配列、VLEN、複合属性を自動では参照解除しません。メタデータには元の型と `unsupported`、`unsupported_type`、`reason` などの未対応を示す情報が残ります。
このような属性があっても、通常の数値データセットは取得できます。データセット自体の dtype に未対応のメンバーがあれば、datasets 一覧で NATIVE_SUPPORT が no になります。

通常のクエリにはデフォルトの mode=data を使います。ほかのモードは構造の確認、選択値の展開、バイト列の取得に使います。

`row` は `WHERE` と `LIMIT` を適用する前の**0 始まりの元の行番号**です。`target=rows` も指定してください。配列のインデックスも 0 から始まります。

columns=envelope は通常の SQL 列に代えて DATA、`_SOURCE`、`_TARGET`、`_ROW`、`_META`、`_REFS` などを返します。
共通の `_TIME_NS` と `_CLOCK` 列もありますが、HDF5 の数値や属性から時刻を自動推定しません。DATA がセル上限を超えても参照から再取得できる場合があるので、`_REFS` も確認してください。

メタデータの対象 @read/catalog は元の型定義とリーダー情報、@read/inventory は対象の一覧、@read/diagnostics は説明と診断を返します。
これらの対象でデータを読むときは columns=envelope を指定します。

ファイル内のデータセットのパスを一覧表示するには `mode=inspect, view=datasets` を使います。`mode=list` が返す READ 対象の一覧とは区別してください。
複数のデータセットがあるファイルでは list と schema でも dataset または group を選ぶ必要があります。

### 元のバイト列を BINARY で受け取る {#return-original-bytes-as-binary}

mode=raw の `_CONTENT` は**バイナリ型（BINARY）** です。元ファイル全体を復元する操作と 1 値のバイト列を読む操作を使い分けてください。

クライアントは `_CONTENT` をバイナリとして取得し、`_OFFSET` 順に連結します。`_LENGTH` はチャンクのサイズ、`_LAST`=1 は最後のチャンクです。
全体のサイズがわかる場合は `_TOTAL_SIZE` が入ります。raw.chunk_bytes には 1 バイト～1 MiB を指定できます。

hdf5_bytes は展開した論理値のバイト列で、単体の .h5 ファイルではありません。クライアントで dtype、shape、バイト順に合わせて解釈します。
固定幅の数値配列で保存した画像や音声にも使えますが、画像・動画・音声のコーデックを自動でデコードすることはありません。

複合レコードの行全体では元の itemsize とメンバーのオフセットを保ち、パディングを 0 で再構成します。ディスク上の元のパディングとは異なることがあります。
グループ全体には単一の dtype がないため hdf5_bytes は使えません。グループ全体には正規 JSON、固定幅バイト列には個々のフィールドを指定します。

VLEN 文字列・配列やオブジェクト参照・領域参照のメモリポインターはバイト列として公開しません。高精度数値をネイティブで扱えなくても、対応する固定幅型なら raw で取得できます。
未対応の raw 表現は UNSUPPORTED_FORMAT で拒否されます。

### 参照を使って再取得する {#read-a-value-again-by-reference}

固定幅のバイト列として取得できる値には `_REFS` の raw_hdf5 操作が追加されます。小さな値は DATA にも残ります。

返された SQL を実行すると `_CONTENT` チャンクを取得できます。発行された example_sql と query_args を使うと、選択パスと元データ・スキーマ・マッピングの検査条件が維持されます。
操作一覧は mode=inspect、view=ref_operations でも確認できます。

READ の参照が発行されても、任意の HDF5 オブジェクト参照をたどれるわけではありません。HDF5 のオブジェクト参照型と領域参照型ではメタデータだけを提供し、自動では参照先に移動しません。

### 複数ファイルと SQL の組み合わせ {#multiple-files-and-sql-queries}

複数のファイルに同じ内部選択パスを適用します。位置引数のファイル名はオプションの前に列挙します。

sources=a.h5,b.h5 というリストも使えます。明示した入力順を保ち、glob は準備時に決まったファイル一覧を使います。結果の順序を固定するには SQL の ORDER BY を明示してください。
glob が展開するのは単一の入力パターンです。複数の位置引数や sources の各項目には実在するファイルパスを指定します。READ('a*.h5', 'b*.h5') のようにリスト中のパターンを個別に展開する方法には対応していません。

デフォルトの union_by_name=true は名前が同じで互換性のある列を結合し、特定のファイルにない列はそのファイルの行で NULL になります。
false なら列数、順序、型の一致が必要です。名前が同じでも異なる dtype は自動変換されません。

バイト順や列挙型が異なる互換ファイルでも元の型情報はファイル別に保持します。詳細 `_META`.types の type_id とカタログ定義を照合すると、現在の行の元の定義を確認できます。
2 番目のファイルだけ宣言が変わった場合もスキーマとマッピングの検査に反映されます。

filename=true の仮想列には実際のファイルパスが入ります。元の同名フィールドと競合する場合は names で区別します。仮想 filename 列の戻り値型に指定できるのは VARCHAR と TEXT だけです。

READ は WHERE、集計、GROUP BY、JOIN、CTE、UNION ALL と組み合わせて使えます。

### エラー処理、権限と上限 {#error-handling-privileges-and-limits}

既定は on_error=error です。skip が適用されるのは完全な元の行における回復可能な native 変換エラーだけです。SQL 関数、式、個別の投影結果の変換エラーを一括で無視する設定ではありません。
権限、ファイル I/O、圧縮、破損、リソース、キャンセルのエラーはスキップできません。

回復可能な元データの変換エラー行を個別に確認するには rejects ビューを使います。SQL で ROW を指定するときは二重引用符で囲みます。

一般ユーザーにはディレクトリの READ 権限が必要です。管理者は通常の構文で付与・取消しを行います。

Windows の一般ユーザーにディレクトリの READ 権限を付与する場合、`E:/data` のようにドライブ文字付きのローカル NTFS パスを使います。
ドライブのルート、UNC・デバイスパス、再解析ポイント、ジャンクション、シンボリックリンク、SUBST ドライブ、ADS、大文字小文字を区別するディレクトリなどには許可できません。
例の `/data` は実際のサーバーパスに置き換えます。Windows では `/data` を Unix の絶対パスとして扱えません。

上記の最大値に達する前でも、作業やメタデータの上限により拒否される場合があります。

SQL、可変長データ（VLEN）、作業バッファは文のメモリ予算に含まれます。ただし、属性の処理などで HDF5 ライブラリが内部的に確保する一時メモリはこの枠を超えることがあります。

外部リンク、仮想データセット（VDS）、外部の生データストレージ、family・multi ドライバー、任意の動的プラグイン、稼働中の SWMR に依存する読み取りには対応していません。
内部のハードリンクとソフトリンクは循環と深さを制限してたどります。一覧に未対応のオブジェクトがあっても対応データセットを明示して取得できます。属性に単位や時刻があっても、それだけでタイムスタンプ列にはなりません。

<a id="dfe--copy"></a>

## 出力ファイルを読み直す {#read-the-exported-file-back}

[出力実習](/ja/dbms-v2/files/export/formats/hdf5/)で `/srv/export/out.h5` を作成してから実行してください。
結果は全 4 行、有効値 3 件、合計 30、平均 10 です。

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

[COPY → HDF5](/ja/dbms-v2/files/export/formats/hdf5/) · [DFQ と DFE によるファイル変換](/ja/dbms-v2/files/export/conversion/)

## 関連項目 {#related-pages}

- [構造と列の確認](/ja/dbms-v2/files/read/inspect/)
- [構造化された値と元データの抽出](/ja/dbms-v2/files/read/extract/)
- [権限と運用](/ja/dbms-v2/files/read/operations/)
