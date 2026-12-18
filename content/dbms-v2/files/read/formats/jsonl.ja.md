---
type: dbms-v2
title: JSONL を読み込む
weight: 40
toc: true
original: /ja/dbms/dfq/formats/jsonl/
description: 1 行ずつ記録したイベントを、親レコードと内部の配列要素に分けて集計します。
nextstep: files/export/formats/jsonl
---

{{< dbms_since "v9.0.0" >}}

機器がイベントを 1 行に 1 件ずつ記録する場合は、`format=jsonl` で各行を個別に解析します。複数行にわたってインデントした文書は [JSON](/ja/dbms-v2/files/read/formats/json/) として読み込みます。

| 元ファイル | 親レコードと結果行 |
|---|---|
| [sensor.jsonl](#example-1) | 空行を除くと 5 行です。各行が 1 レコードなので結果も 5 行です。 |
| [wrapped.jsonl](#example-2) | 1 行のオブジェクトに `items` 配列があります。`records=items` で展開すると 5 行になります。 |
| [1 回の観測の要素一覧](#example-5) | `mode=elements` で先頭の観測の `items` のみを展開すると、要素ごとに結果が返ります。 |

各行が何を表すか確認してください。1 行のルートが配列でも、自動で複数行には展開されません。

リモートの JSONL で `sample_size` に正の値を指定すると、先頭の数行から構造を推定します。後半にしか出現しないフィールドがあれば、サンプルが全体の構造を代表しているか確認してください。
[サンプルファイルのリクエストと結果](/ja/dbms-v2/files/read/remote-read/ranges/#run)では、全件を集計する場合との違いを確認できます。

## 実習の準備 {#prepare-the-exercise}

[実習ファイル一式](/assets/dbms-v2/ja/9.0/dfq/samples.zip)を **DB サーバー**上の空の `/srv/dfq` に展開します。
ディレクトリを変えた場合は SQL の `/srv/dfq` も変更します。[接続と権限を確認](/ja/dbms-v2/files/read/getting-started/)してから SQL を 1 文ずつ実行します。

`sensor.jsonl` は 1 行に 1 件の観測値を記録したファイルです。`wrapped.jsonl` はオブジェクトの `items` に複数の観測値をまとめた 1 行のファイルです。
基本のセンサーサンプルでは `id` は 1～5、`v` は ID の 10 倍です。ID の合計は 15、測定値の合計は 150 です。

<a id="example-1"></a>

### 1. 数値型を指定して順次実行する {#1-numeric-types-and-sequential-execution}

既定の行マッピングで数値の合計を確認します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.id=LONG',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/01.sql)

## 目的から例を探す {#find-an-example-by-task}

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| 数値型を指定して順次実行する | `format`, `type.id`, `parallel` | [例 1](#example-1) |
| ネストした配列を行として選択 | `format`, `records`, `type.id` | [例 2](#example-2) |
| ネストしたフィールドと配列要素を選択 | `format`, `project.key`, `project.x`, `project.first`, `type.key` | [例 3](#example-3) |
| 日付文字列を明示的に変換する | `format`, `type.day`, `dateformat.day`, `timezone` | [例 4](#example-4) |
| 親 1 行の配列要素を展開 | `format`, `mode`, `target`, `row`, `field` | [例 5](#example-5) |
| 元の構造を envelope で保つ | `format`, `columns`, `target`, `row`, `field` | [例 6](#example-6) |
| 圧縮と全件のスキーマ推論を組み合わせる | `format`, `compression`, `sample_size`, `parallel` | [例 7](#example-7) |
| フィールドを選び、元の行番号を追加する | `format`, `project.key`, `column.position`, `column.original_v` | [例 8](#example-8) |

[全オプション](#all-format-options) · [エラーと対処](#errors-and-fixes) · [型と構造](#type-structure-and-representation-rules) · [バイト列の抽出](#field-bytes) · [COPY 出力からの配列復元](#read-copy-array)

長い結果は先頭の行だけを表示します。件数は返された行全体の数です。

## オプションを組み合わせた例 {#combine-options}

<a id="example-2"></a>

### 2. ネストした配列を行として選択する {#2-select-a-nested-array-as-rows}

records でオブジェクト内の配列を行に展開します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/wrapped.jsonl', 'format=jsonl', 'records=items',
 'type.id=LONG') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/02.sql)

<a id="example-3"></a>

### 3. ネストしたフィールドと配列要素を選択する {#3-project-nested-fields-and-array-elements}

`pose.x` はオブジェクト内のフィールド、`items[0]` は配列の先頭要素です。先頭行でそれぞれ 0.5 と 1 が得られます。`type.key` には元の `id` ではなく別名 `key` を指定します。

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/03.sql)

<a id="example-4"></a>

### 4. 日付文字列を明示的に変換する {#4-convert-date-strings-explicitly}

JSON 文字列は日付のように見えても自動で日付型にはなりません。

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'timezone=UTC') LIMIT 3;
```

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/04.sql)

<a id="example-5"></a>

### 5. 親 1 行の配列要素を展開する {#5-expand-array-elements-from-one-parent-row}

row は WHERE 適用前の元の親行番号で、0 から始まります。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

結果は 2 行で、列は順に `_SOURCE`、`_TARGET`、`_ROW`、`_TIME_NS`、`_CLOCK`、`DATA`、`_META`、`_REFS`、`_ELEMENT`、`_INDEX` です。

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/05.sql)

<a id="example-6"></a>

### 6. 元の構造を envelope で保持する {#6-preserve-the-original-structure-in-an-envelope}

native 列ではなく、選択した論理構造を DATA として取得します。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

| DATA |
| --- |
| {"x":0.5} |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/06.sql)

<a id="example-7"></a>

### 7. 圧縮と全件のスキーマ推論を組み合わせる {#7-compression-and-full-file-schema-inference}

全件をサンプルにすると文の準備時の負荷が増えることがあります。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl.gz', 'format=jsonl', 'compression=gzip',
 'sample_size=-1',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/07.sql)

<a id="example-8"></a>

### 8. フィールドを選び、元の行番号を追加する {#8-select-fields-and-add-original-row-numbers}

project と column は元の本文パスを基準に値を選びます。

```sql
SELECT key,position,original_v
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'column.position=meta.row',
 'column.original_v=data.v') ORDER BY key LIMIT 3;
```

| key | position | original_v |
| --- | --- | --- |
| 1 | 0 | 10 |
| 2 | 1 | 20 |
| 3 | 2 | 30 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/08.sql)

## 数値配列を返す {#return-a-numeric-array}

JSONL の各行の数値リストを選択します。空のリストは空配列で、null は配列全体が SQL NULL になります。戻り値の型は `type.payload=DOUBLE[65536]` のように指定します。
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
TO FILE '/tmp/mb90_round.jsonl' FORMAT JSONL;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.jsonl', 'format=jsonl',
    'type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[形式別の保存型](/ja/dbms-v2/files/export/types/#file90)

## フィールドのバイトを BINARY で読む {#field-bytes}

[バイナリ実習](/ja/dbms-v2/files/read/#binary-lab)の専用ファイルを用意し、`TO_HEX` でバイト列を確認します。

```sql
SELECT TO_HEX(n), TO_HEX(s), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/tokens.jsonl', 'format=jsonl', 'type.n=BINARY',
    'type.s=BINARY', 'type.v=BINARY'
)
LIMIT 1;
```

数値の表記、文字列の引用符とエスケープ、オブジェクトや配列内の空白は保持されます。キーと値の外側にある空白は含みません。1 行目の `1.20e+3`、`""`、`[1, 2]` は順に `312E3230652B33`、`2222`、`5B312C20325D` です。
2 行目の null と欠落したフィールドは、どちらも SQL NULL になります。

UTF-8 はトークンを直接読みます。CP949、Latin-1、UTF-16 は解釈した原文を同じ文字セットに再エンコードします。UTF-16 では入力のバイト順を保ちます。
同じ文字を複数の方法で表現できる場合、バイト列が元と異なることがあります。

## COPY で保存した数値配列を読む {#read-copy-array}

この節の入力は `/srv/dfq` の基本センサーサンプルと異なります。次の COPY 例で `/srv/export` に配列ファイルを作成してから進んでください。
[数値配列の保存と復元](/ja/dbms-v2/files/export/formats/jsonl/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

出力されたフィールド名と大文字・小文字を合わせます。`project.a=a` で選択し、`type.a=DOUBLE[3]` で元の要素型と上限を指定します。

## エラーと対処法 {#errors-and-fixes}

### 未対応のオプション {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl',
 'format=jsonl',
 'unknown_option=true');
```

`INVALID_OPTION` が発生する例です。`unknown_option` を削除し、[オプション表](#all-format-options)で名前と大文字・小文字を確認します。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/09.sql)

### 形式または選択条件のエラー {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.jsonl',
 'format=jsonl');
```

`CORRUPT_DATA` エラーが発生します。`bad.jsonl` は意図的に破損させたサンプルです。元のファイルを再取得するか、正常な実習ファイルに切り替えて再実行してください。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/jsonl/10.sql)

## 形式別の全オプション {#all-format-options}

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `parallel` | auto | auto,true,false | 指定できる組み合わせは下記を参照 |
| `threads` | 未指定 | 1~32 | ワーカー数の上限。形式によっては逐次実行 |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | 入力文字を厳密にデコードします。 |
| `compression` | auto | auto,none,gzip,zstd | 外側のファイル圧縮形式。 |
| `records` | 未指定 | 論理フィールドパス | 行として展開する JSON 配列のパス。 |
| `on_error` | error | error,skip | 完全な行で回復可能な変換エラーを処理します。破損全体を無視する設定ではありません。 |
| `union_by_name` | true | true / false | 複数入力の列の対応付け。形式ごとの制約を確認 |
| `filename` | false | true / false | 元のファイル名の列を追加 |
| `sources` | 未指定 | カンマ区切りのリスト。必要に応じて二重引用符を使用 | 順序付きのファイルリスト。位置引数のパスや `source` との併用不可 |
| `sample_size` | -1 | 形式別の規則を参照 | 正のレコード数、または-1（全件）。 |
| `max_record_bytes` | 67108864 | 1~9223372036854775807 | デコード後の UTF-8 レコードのバイト数上限。 |
| `type.*` | 未指定 | VARCHAR,TEXT,LONG,ULONG,SHORT,INTEGER,USHORT,UINTEGER,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,LOCAL_TIMESTAMP | 列ごとの SQL 型。`*` に列名を指定 |
| `dateformat` | 未指定 | 形式別の規則を参照 | 共通の日付解釈形式。 |
| `dateformat.*` | 未指定 | 形式別の規則を参照 | 列ごとの日付形式。共通形式より優先します。 |
| `timestampformat` | 未指定 | 形式別の規則を参照 | 共通の時刻解釈形式。 |
| `timestampformat.*` | 未指定 | 形式別の規則を参照 | 列ごとの時刻形式。 |
| `timezone` | UTC | 形式別の規則を参照 | UTC または数値の時差。地域名は指定不可 |

[READ の共通オプション](/ja/dbms-v2/files/read/read-options/)で `mode`、`columns`、`target`、`row`、`field`、`project.*`、`column.*`、`source`、`raw` を確認します。`parallel` があっても実際に並列処理されるかどうかは形式と入力によります。
このファイルで使える操作は [`view=capabilities`](/ja/dbms-v2/files/read/inspect/#inspect-by-task) で確認してください。

## 優先順位と有効な組み合わせ {#precedence-and-allowed-combinations}

records は各親行の配列に適用します。親 row は空行を除いて 0 から、元の物理行番号は 1 から始まります。type と dateformat は出力列名に指定します。
JSON null と存在しないキーは native では SQL NULL ですが、元の状態は envelope と inspect で区別できます。

[複数ファイル](/ja/dbms-v2/files/read/multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。
glob は通常パスでのみ使用できます。既定の `union_by_name=true` ではキーの初出順に列を結合します。

## 型、構造、表現の詳細な規則 {#type-structure-and-representation-rules}

### JSON と JSONL の行の対応 {#row-mapping-in-json-and-jsonl}

| 入力 | JSON | JSONL |
|---|---|---|
| オブジェクト | 1 行。オブジェクトのキーが列になる | その行を 1 レコードとして扱う |
| 最上位の配列 | 要素ごとに 1 行 | その行の配列全体で 1 行 |
| 数値、文字列、真偽値、null | 1 行 | その行を 1 レコードとして扱う |
| 空行 | JSON の空白の一部 | 行数には含めない |

サーバー上のファイルパスを使います。SYS 以外のユーザーはディレクトリに対する READ 権限が必要です。形式はファイルの内容から判定します。判定が曖昧な場合は `'format=json'` または `'format=jsonl'` を指定してください。
拡張子 `.ndjson` は JSONL を判定する手がかりになります。

### 行と列を作る規則 {#how-rows-and-columns-are-formed}

選択した行がすべてオブジェクトなら、全行のキーをまとめてキーごとに列を作ります。列順はファイル、行、オブジェクトのメンバーをたどって各キーが最初に現れた順です。
native 形式では欠落したキーと JSON の null は SQL NULL になります。オブジェクトとほかの値が混在する場合は、各値を丸ごと `"VALUE"` という 1 つの JSON 列に返します。
空の配列などで結果が 0 行の場合や、空のオブジェクトしかない場合も、スキーマには VALUE 列が表示されます。

`records` のパスが存在しない場合は MISSING_VALUE、値が null または配列以外の場合は CORRUPT_DATA になります。
空の配列は 0 行です。JSON で records を明示的に展開すると、元の文書の parent_row は 0、child_index は配列内の位置です。
JSONL の parent_row は空行を除いた親レコードの通し番号で 0 から始まります。start_line は空行を含む元ファイルの物理行番号で、1 から始まります。

自動選択した列と明示した project パスの型を推定します。`"123"` や日付に見える文字列は VARCHAR または TEXT のままです。数値は LONG、ULONG、DECIMAL で正確に表現します。
互換性のない混在値や、DECIMAL の精度 65 または小数桁数 30 を超える数値は JSON で保持します。幅の異なる整数の組み合わせも DECIMAL に統合される場合があります。
DOUBLE と FLOAT は明示変換で使います。整数の NULL 予約値は自動推定時には DECIMAL で保持し、表現できない整数型を明示した場合はエラーになります。

`type.*`、`dateformat.*`、`timestampformat.*` の名前は出力列名に合わせます。project を使う場合は出力の別名を指定します。
timezone は UTC/Z または数値オフセットで、名前付きタイムゾーンには対応しません。ナノ秒精度の日時への明示変換は UTC 変換後が 1970 年以降というエンジンの時刻範囲に従います。
それ以前の年は LONG または元の文字列で読み込んでください。

既定の `sample_size=-1` では、すべてのレコードを調べて構造と型を決定します。LIMIT が小さくても、最初の構造検出でファイル全体を読み込むことがあります。`'sample_size=1000'` のように正の値でサンプルを絞ると、範囲外で新しいキーや互換性のない元データの型が見つかった時点で SCHEMA_CHANGED が返ります。
DATE など明示した変換規則に合わない値は、構造の変更と区別してドメインエラーになります。sniff の READ_SQL で同じ解釈を再現できます。
SQL のセル上限を超える大きな要求には READ_TOKEN を使います。

既定では最初のエラーで読み込みを中止します。skip は境界が特定できる JSON 配列の要素、または JSONL の 1 行に適用されます。JSONL で records を展開するとき、子の 1 つでも変換に失敗すると、その親行の子をすべて除外します。
単一の JSON ルートのエラー、境界が壊れた構造、エンコーディング、リソース不足、キャンセルによるエラーは skip でも回避できません。DECODED_OFFSET は UTF-8 にデコードした後のバイト位置です。圧縮ファイル内の位置とは異なります。

### 複数ファイルと共通オプション {#multiple-files-and-common-options}

同じ形式の複数ファイルと glob を使えます。union_by_name=true が既定で、false ではファイルごとのキー集合が異なるとエラーです。
同じパスの重複は許可しません。自動呼び出しで JSON と JSONL が混在する場合は、別々の READ を UNION ALL してください。strong は最初の結果を返す前に全ファイルのスナップショットを固定し、最大 256 ファイルです。
通常の source 集合は最大 4096 ファイルです。

JSON の document ターゲットはルート全体を 1 つの値として返します。JSONL は独立したレコードの集まりなので、document ターゲットには対応していません。
DATA 内の JSON の null は有効な JSON 値で、SQL NULL と区別します。envelope のメタデータでは missing、null、present も区別できます。

通常の文字列にはサイズに応じて VARCHAR または TEXT を使います。native の JSON は最大 32,768 バイトです。上限を超える構造や数値、native の文字列で表せない NUL を含む値は明示的なエラーになります。
envelope の参照や raw 抽出を使って取得してください。元の数値トークンは envelope と canonical raw で維持され、JSON 専用の encoding は json_number_lexeme です。

max_record_bytes の既定は 67,108,864 バイトで、正の値に変更できます。実際のメモリは MAX_QPX_MEM などの実行予算にも制限されます。
深さ 64、パス 32 KiB、4096 列の上限が適用されます。JSON rows の大きな配列は文書全体の DOM を作らず、要素単位で読みます。

JSON と JSONL の rejects は元のレコードごとに返ります。PATH、START_LINE、DECODED_OFFSET で位置を確認します。
JSON は共通の結果の COLUMN_INDEX と COLUMN_NAME を現在提供していないため、どちらも NULL です。

rejects の PATH は元データ内のレコードの位置を表すメタデータです。`records=` や `project.*=` に指定する入力パスとは構文が異なります。

<a id="dfe--copy"></a>

## 出力ファイルを読み直す {#read-the-exported-file-back}

[COPY → JSONL](/ja/dbms-v2/files/export/formats/jsonl/) · [DFQ と DFE でファイルを変換する](/ja/dbms-v2/files/export/conversion/)

## 関連項目 {#related-pages}

- [構造と列の確認](/ja/dbms-v2/files/read/inspect/)
- [構造化された値と元データの抽出](/ja/dbms-v2/files/read/extract/)
- [権限と運用](/ja/dbms-v2/files/read/operations/)
