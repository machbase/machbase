---
type: docs
title: '12.4.4 JSONL'
weight: 40
toc: true
aliases:
  - /dbms-9.0/dfq/formats/jsonl/
---

{{< dbms_since "v9.0.0" >}}

空行以外の各行を親レコードとして読みます。1行のルート配列は自動で複数行にはならず、展開にはrecordsを指定します。

[複数ファイル](../../multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。glob は通常パスでのみ使用できます。
既定の `union_by_name=true` ではキーの初出順に列を結合します。

## 実習の準備

[実習ファイル一式](/assets/dbms-9.0/dfq/samples.zip)を**DBサーバー**の `/srv/dfq` に展開します。
別の場所を使う場合は、SQLの `/srv/dfq` を実際のサーバーパスに置き換えてください。
接続と権限は[はじめに](../../getting-started/)を参照してください。
各SQLは同じ入力を使い、個別の準備コマンドは不要です。
センサー例はid=1〜5、v=id×10なので、COUNT=5、SUM(id)=15、SUM(v)=150です。
LeRobotの例は、このセンサーファイルとは別のデータです。

## フィールドのバイトを BINARY で読む {#field-bytes}

[バイナリ実習](../../#binary-lab)の別サンプルを使います。`TO_HEX` でバイトを確認します。

```sql
SELECT TO_HEX(n), TO_HEX(s), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/tokens.jsonl', 'format=jsonl', 'type.n=BINARY',
    'type.s=BINARY', 'type.v=BINARY'
)
LIMIT 1;
```

数値の表記、文字列の引用符とエスケープ、オブジェクトや配列内部の空白を保ち、キーと値の外側の空白を除きます。先頭行の `1.20e+3`、`""`、`[1, 2]` は順に
`312E3230652B33`、`2222`、`5B312C20325D` です。2行目の null と欠損フィールドは SQL NULL です。

UTF-8 はトークンを直接読みます。CP949、Latin-1、UTF-16 は元の文字集合で再エンコードします。UTF-16
は入力のバイト順に従います。1文字に複数の表現がある場合は元のバイトと異なることがあります。

## COPY で保存した数値配列を読む {#read-copy-array}

この例は別のファイルを使います。リンク先の COPY 例で先に作成してください。 [数値配列の保存と復元](../../../dfe/formats/jsonl/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

出力されたフィールド名と大文字・小文字を合わせます。`project.a=a` で選択し、`type.a=DOUBLE[3]` で元の要素型と上限を指定します。

## 目的から例を探す

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| 数値型を指定して順次実行する | `format`, `type.id`, `parallel` | [例1](#example-1) |
| 入れ子の配列を行として選ぶ | `format`, `records`, `type.id` | [例2](#example-2) |
| 入れ子フィールドと配列要素を投影する | `format`, `project.key`, `project.x`, `project.first`, `type.key` | [例3](#example-3) |
| 日付文字列を明示的に変換する | `format`, `type.day`, `dateformat.day`, `timezone` | [例4](#example-4) |
| 親1行の配列要素を展開する | `format`, `mode`, `target`, `row`, `field` | [例5](#example-5) |
| 元の構造をenvelopeで保つ | `format`, `columns`, `target`, `row`, `field` | [例6](#example-6) |
| 圧縮と全件のスキーマ推論を組み合わせる | `format`, `compression`, `sample_size`, `parallel` | [例7](#example-7) |
| フィールドを選び、元の行番号を追加する | `format`, `project.key`, `column.position`, `column.original_v` | [例8](#example-8) |

## フォーマットの全オプション

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `parallel` | auto | auto,true,false | 実行方針。有効な組み合わせを確認してください。 |
| `threads` | 未指定 | 1〜32 | ワーカー数の上限。リーダーによっては並列ワーカーを作りません。 |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | 入力文字を厳密にデコードします。 |
| `compression` | auto | auto,none,gzip,zstd | 外側のファイル圧縮形式。 |
| `records` | 未指定 | 論理フィールドパス | 行として展開するJSON配列のパス。 |
| `on_error` | error | error,skip | 完全な行の回復可能な変換エラーの扱い。すべての破損を無視する設定ではありません。 |
| `union_by_name` | true | true / false | 複数入力の列の結合方針。リーダーごとの制約を参照してください。 |
| `filename` | false | true / false | 出所のファイル名列を追加します。 |
| `sources` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 順序付きのファイル一覧。位置引数やsourceと併用できません。 |
| `sample_size` | -1 | 後述の文字列・型の規則を参照 | 正のレコード数、または-1（全件）。 |
| `max_record_bytes` | 67108864 | 1〜9223372036854775807 | デコード後のUTF-8レコードのバイト数上限。 |
| `type.*` | 未指定 | VARCHAR,TEXT,LONG,ULONG,SHORT,INTEGER,USHORT,UINTEGER,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,LOCAL_TIMESTAMP | 列ごとのSQL型。*には対象の列名を指定します。 |
| `dateformat` | 未指定 | 後述の文字列・型の規則を参照 | 共通の日付解釈形式。 |
| `dateformat.*` | 未指定 | 後述の文字列・型の規則を参照 | 列ごとの日付形式。共通形式より優先します。 |
| `timestampformat` | 未指定 | 後述の文字列・型の規則を参照 | 共通の時刻解釈形式。 |
| `timestampformat.*` | 未指定 | 後述の文字列・型の規則を参照 | 列ごとの時刻形式。 |
| `timezone` | UTC | 後述の文字列・型の規則を参照 | UTCまたは数値オフセット。名前付きタイムゾーンは指定できません。 |

mode、columns、target、row、field、project、column、source、rawには
[READ共通オプション](../../read-options/)も適用します。
上の表の値一覧は入力形式です。以下の制約で制限される値は、そのリーダーでは実行できません。
特にparallelの値が登録されていても、実際の並列実行を保証するわけではありません。
viewごとの詳細はinspectのoptions/capabilitiesも確認してください。

## 優先順位と有効な組み合わせ

recordsは各親行の配列に適用します。親rowは空行を除いて0から、元の物理行番号は1から始まります。typeとdateformatは出力列名に指定します。JSON nullと存在しないキーはnativeではSQL NULLですが、元の状態はenvelopeとinspectで区別できます。

## オプションを組み合わせた例

<a id="example-1"></a>

### 1. 数値型を指定して順次実行する

既定の行マッピングで数値の合計を確認します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.id=LONG',
 'parallel=false') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/01.sql)

<a id="example-2"></a>

### 2. 入れ子の配列を行として選ぶ

recordsでオブジェクト内の配列を行に展開します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/wrapped.jsonl', 'format=jsonl', 'records=items',
 'type.id=LONG') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/02.sql)

<a id="example-3"></a>

### 3. 入れ子フィールドと配列要素を投影する

入れ子のパスと出力の別名を区別して指定します。

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

返却列： `key`, `x`, `first`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/03.sql)

<a id="example-4"></a>

### 4. 日付文字列を明示的に変換する

JSON文字列は日付のように見えても自動で日付型にはなりません。

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'timezone=UTC') LIMIT 3;
```

返却列： `id`, `day`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/04.sql)

<a id="example-5"></a>

### 5. 親1行の配列要素を展開する

rowはWHERE適用前の元の親行番号で、0から始まります。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

返却列： `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. 返却行数： 2.

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/05.sql)

<a id="example-6"></a>

### 6. 元の構造をenvelopeで保つ

native列ではなく、選択した論理構造をDATAとして取得します。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

返却列： `DATA`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| DATA |
| --- |
| {"x":0.5} |

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/06.sql)

<a id="example-7"></a>

### 7. 圧縮と全件のスキーマ推論を組み合わせる

全件標本ではprepareの処理量が増えることがあります。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl.gz', 'format=jsonl', 'compression=gzip',
 'sample_size=-1',
 'parallel=false') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/07.sql)

<a id="example-8"></a>

### 8. フィールドを選び、元の行番号を追加する

projectとcolumnは元の本文パスを基準に値を選びます。

```sql
SELECT key,position,original_v
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'column.position=meta.row',
 'column.original_v=data.v') ORDER BY key LIMIT 3;
```

返却列： `key`, `position`, `original_v`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | position | original_v |
| --- | --- | --- |
| 1 | 0 | 10 |
| 2 | 1 | 20 |
| 3 | 2 | 30 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/08.sql)

## エラーと対処

### 未対応のオプションを指定した場合

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl',
 'format=jsonl',
 'unknown_option=true');
```

想定するエラー： `INVALID_OPTION`. 未登録のオプションは無視せず、INVALID_OPTIONで拒否します。オプション表の名前を使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/09.sql)

### 形式や選択条件に誤りがある場合

```sql
SELECT *
FROM READ('/srv/dfq/bad.jsonl',
 'format=jsonl');
```

想定するエラー： `CORRUPT_DATA`. 破損したファイルは正常な空結果とは扱いません。元の形式とファイル内容を確認してください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/jsonl/10.sql)


## 型・構造・表現の詳細規則

### JSONとJSONLの行の対応

| 入力 | JSON | JSONL |
|---|---|---|
| オブジェクト | 1行。キーが列になる | その行が1レコード |
| 最上位の配列 | 要素ごとに1行 | その行の配列全体が1レコード |
| 数値、文字列、bool、null | 1行 | その行が1レコード |
| 空行 | JSONの空白の一部 | レコードとして数えない |

パスはサーバー上のファイルです。SYS以外にはREADディレクトリー権限が必要です。
内容から形式を判別しますが、曖昧なら `'format=json'` または `'format=jsonl'` を明示してください。
.ndjsonはJSONLの拡張子ヒントです。

### 行と列を作る規則

選択した行がすべてオブジェクトなら、キーの和集合を列にします。
キーの順序はファイル、行、オブジェクトメンバーで最初に現れた順です。
存在しないキーとJSON nullはnativeではSQL NULLです。
オブジェクトと他の値が混在する場合は、値全体を1つのVALUE JSON列で返します。
空配列などの0行の結果や、空オブジェクトだけの場合もVALUE列で説明します。

recordsのパスがなければMISSING_VALUE、nullまたは配列以外ならCORRUPT_DATA、空配列なら0行です。
JSONの明示records展開では、元文書のparent_rowは0、child_indexは配列の添字です。
JSONLのparent_rowは空行を除いた親レコードの0基点の番号です。
start_lineは空行も含む元の物理行番号で、1から始まります。

自動列と指定projectパスの型を推論します。
`"123"` や日付のような文字列は、VARCHAR/TEXTのまま保持します。
数値はLONG、ULONG、DECIMALで正確に表し、互換性のない混合値や、
DECIMALの精度65・小数桁30を超える数値はJSONとして保ちます。
幅の異なる整数の混合もDECIMALになることがあります。
DOUBLE/FLOATは明示的な変換で使います。
整数のNULL予約値は自動推論ではDECIMALで保持し、該当整数型を明示して表せない場合はエラーです。

`type.*`、`dateformat.*`、`timestampformat.*` の名前は出力列名に合わせます。
projectを使う場合は元のパスではなく、出力別名に指定してください。
timezoneはUTC/Zまたは数値オフセットで、名前付きタイムゾーンはサポートしません。
日付と時刻の明示変換は、UTC変換後が1970年以降のエンジンのナノ秒範囲に従います。
それ以前の年はLONGまたは元の文字列で読んでください。

既定のsample_size=-1は全レコードを調べて構造と型を決めます。
LIMITが小さくても、初回の構造探索で全体を読む場合があります。
`'sample_size=1000'` などに減らすと、標本外の新しいキーや互換性のない元の型は、
実行中にSCHEMA_CHANGEDとして通知します。
明示DATEなどの変換規則に合わない値は、構造の変化とは区別してドメインエラーにします。
sniffのREAD_SQLで同じ解釈を再生できます。SQLセル上限を超える大きな要求にはREAD_TOKENを使います。

既定はエラーで即時停止です。
skipは境界の確認できたJSON配列要素またはJSONLの1行に適用します。
JSONLのrecords展開で子の1つでも変換に失敗すると、親行の全子を除外します。
単一JSONルートのエラー、境界が壊れた構造、エンコーディング、リソース、キャンセルのエラーは隠しません。
DECODED_OFFSETはデコード後のUTF-8位置であり、圧縮ファイルの保存バイト位置ではありません。

### 複数ファイルと共通オプション

同じ形式の複数ファイルとglobを使えます。
union_by_name=trueが既定で、falseではファイルごとのキー集合が異なるとエラーです。
同じパスの重複は許可しません。
自動呼び出しでJSONとJSONLが混在する場合は、別々のREADをUNION ALLしてください。
strongは最初の結果を返す前に全ファイルのスナップショットを固定し、最大256ファイルです。
通常のsource集合は最大4096ファイルです。

JSONのdocument targetはルート全体を1つの値として返します。
JSONLは単一文書ではないためdocument targetに対応しません。
DATAのJSON nullは有効なJSON値で、SQL NULLと異なります。
envelopeのメタデータはmissing/null/presentも区別します。

通常の文字列にはサイズに応じてVARCHAR/TEXTを使います。
native JSONは最大32,768バイトです。それを超える構造や数値、native文字列で表せないNULを含む値には、
明示エラーとenvelope referenceまたはraw抽出を使います。
元の数値トークンはenvelopeとcanonical rawで保持し、JSON専用encodingはjson_number_lexemeです。

max_record_bytesの既定は67,108,864バイトで、正の値に変更できます。
実際のメモリはMAX_QPX_MEMなどの実行予算にも制限されます。
深さ64、パス32 KiB、4096列の上限が適用されます。
JSON rowsの大きな配列は文書全体のDOMを作らず、要素単位で読みます。

JSON/JSONLのrejectsは元のレコード単位です。
PATH、START_LINE、DECODED_OFFSETで位置を確認します。
共通結果のCOLUMN_INDEXとCOLUMN_NAMEはJSONでは提供せず、NULLです。
rejectsのPATHは元のレコード位置を表すメタデータで、records=やproject.*=の入力パス構文とは異なります。

## 関連項目

- [構造と列の確認](../../inspect/)
- [構造化された値と元データの抽出](../../extract/)
- [権限と運用](../../operations/)

## 数値配列を返す

JSONLの各行の数値リストを投影します。空リストは空配列で、nullは配列全体のSQL NULLです。
返却型は `type.payload=DOUBLE[65536]` のように指定します。
入れ子配列や宣言上限を超える入力は、[READの数値リスト変換](../../read-options/#typed-numeric-array)を参照してください。

## DFE · COPY

[COPY → JSONL](/ja/dbms/dfe/formats/jsonl/) · [13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

## 時刻列の読み込み

{{< dbms_since "v9.0.0" >}}

現地の予約日時は `LOCAL_TIMESTAMP` で読みます。時差付きの測定値には DATETIME を指定します。

[列の型指定](../../read-options/#file90)

### COPY と READ で精度を確認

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

[形式別の保存型](../../../dfe/types/#file90)
