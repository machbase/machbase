---
type: docs
title: '12.4.1 CSV'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfq/formats/csv/
---

{{< dbms_since "v9.0.0" >}}

区切り、ヘッダー、エンコーディング、列の型を組み合わせて読みます。実習データはid、v、label、dayの4列、5行です。

[複数ファイル](../../multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。glob は通常パスでのみ使用できます。
ヘッダー名で列を揃えるには `header=true` と `union_by_name=true` を指定します。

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
SELECT TO_HEX(id), TO_HEX(s)
FROM READ(
    '/srv/dfq/binary/samples/tokens.csv', 'format=csv', 'header=true',
    'type.id=BINARY', 'type.s=VARBINARY'
);
```

NULL オプションを先に適用します。引用符とエスケープを含み、区切りと行末は除きます。`001` は `303031`、`"a""b"` は `226122226222` です。

UTF-8 はトークンを直接読みます。CP949、Latin-1、UTF-16 は元の文字集合で再エンコードします。UTF-16
は入力のバイト順に従います。1文字に複数の表現がある場合は元のバイトと異なることがあります。

## COPY で保存した数値配列を読む {#read-copy-array}

この例は別のファイルを使います。リンク先の COPY 例で先に作成してください。 [数値配列の保存と復元](../../../dfe/formats/csv/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

出力されたフィールド名と大文字・小文字を合わせます。`project.a=a` で選択し、`type.a=DOUBLE[3]` で元の要素型と上限を指定します。

## 目的から例を探す

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| ヘッダーと数値型を固定する | `format`, `header`, `type.id`, `type.v` | [例1](#example-1) |
| ヘッダーなしで名前と型を指定する | `format`, `header`, `names`, `type.id`, `type.v` | [例2](#example-2) |
| 日付形式と全件標本を指定する | `format`, `type.day`, `dateformat.day`, `sample_size` | [例3](#example-3) |
| フィールドを選び、別名を付ける | `format`, `project.key`, `project.reading`, `type.id` | [例4](#example-4) |
| 元の列にファイル名と物理行番号を加える | `format`, `column.source_file`, `column.line_no` | [例5](#example-5) |
| 複数ファイルを列名で結合する | `format`, `sources`, `union_by_name`, `filename` | [例6](#example-6) |
| gzipと固定型で読む | `format`, `compression`, `type.v`, `parallel` | [例7](#example-7) |
| メモリと返却型を考慮してTEXTを指定する | `format`, `type.label`, `auto_detect`, `header` | [例8](#example-8) |
| 小数点・桁区切りと明示型を組み合わせる | `format`, `delimiter`, `header`, `type.id`, `type.v`, `decimal_separator`, `thousands` | [例9](#example-9) |
| NULLマーカー・引用NULL・不足フィールドを組み合わせる | `format`, `header`, `type.id`, `type.v`, `type.label`, `null_values`, `allow_quoted_nulls`, `null_padding`, `force_not_null` | [例10](#example-10) |
| コメント・先頭行のスキップ・ヘッダーなしの型を組み合わせる | `format`, `skip`, `comment`, `header`, `names`, `all_varchar`, `type.v` | [例11](#example-11) |

## フォーマットの全オプション

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `parallel` | auto | auto,true,false | 実行方針。有効な組み合わせを確認してください。 |
| `threads` | 未指定 | 1〜32 | ワーカー数の上限。リーダーによっては並列ワーカーを作りません。 |
| `header` | true | true / false | 最初の論理レコードをヘッダーにします。 |
| `names` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 元の順序に従って出力列名を指定します。 |
| `delimiter` | カンマ | 後述の文字列・型の規則を参照 | 1文字のフィールド区切り。TSVはタブに固定します。 |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | 入力文字を厳密にデコードします。 |
| `null_values` | 空値 | CSVの引用規則を使うカンマ区切りの一覧 | 完全一致する非引用のNULLマーカー一覧。 |
| `type.*` | 未指定 | string,int64,uint64,float64,bool,int16,int32,uint16,uint32,float32,VARCHAR,LONG,BIGINT,ULONG,UBIGINT,SHORT,SMALLINT,INTEGER,INT,USHORT,USMALLINT,UINTEGER,FLOAT,REAL,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,date,datetime,TIMESTAMP,TIME,TEXT | 列ごとのSQL型。*には対象の列名を指定します。 |
| `auto_detect` | true | true / false | ヘッダー、区切り、型を推論します。 |
| `all_varchar` | false | true / false | 推論型の代わりにVARCHARを使います。明示typeを優先します。 |
| `sample_size` | 20480 | 後述の文字列・型の規則を参照 | 正のレコード数、または-1（全件）。 |
| `quote` | 二重引用符 | 後述の文字列・型の規則を参照 | 引用文字。空値で引用を無効にします。 |
| `escape` | 二重引用符 | 後述の文字列・型の規則を参照 | エスケープ文字。空値で無効にします。 |
| `dateformat` | 未指定 | 後述の文字列・型の規則を参照 | 共通の日付解釈形式。 |
| `dateformat.*` | 未指定 | 後述の文字列・型の規則を参照 | 列ごとの日付形式。共通形式より優先します。 |
| `timestampformat.*` | 未指定 | 後述の文字列・型の規則を参照 | 列ごとの時刻形式。 |
| `timestampformat` | 未指定 | 後述の文字列・型の規則を参照 | 共通の時刻解釈形式。 |
| `timezone` | UTC | 後述の文字列・型の規則を参照 | UTCまたは数値オフセット。名前付きタイムゾーンは使えません。 |
| `auto_type_candidates` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 型推論の候補群。文字列フォールバックは別に扱います。 |
| `on_error` | error | error,skip | 完全な行の回復可能な変換エラーの扱い。すべての破損を無視する設定ではありません。 |
| `null_padding` | false | true / false | 不足する末尾フィールドをSQL NULLで埋めます。 |
| `allow_quoted_nulls` | false | true / false | 引用フィールドにもNULLマーカーを適用します。 |
| `force_not_null` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 値がNULLマーカーと一致してもNULLにしない列。 |
| `decimal_separator` | . | 後述の文字列・型の規則を参照 | 数値の小数点文字。 |
| `thousands` | 未指定 | 後述の文字列・型の規則を参照 | 数値の桁区切り文字。 |
| `comment` | 未指定 | 後述の文字列・型の規則を参照 | 引用の外の物理行で、コメントを開始する文字。 |
| `skip` | 0 | 0〜9223372036854775807 | ヘッダー検出前に飛ばす物理行数。 |
| `strict_mode` | true | true / false | 不正な引用を厳密に処理します。 |
| `compression` | auto | auto,none,gzip,zstd | 外側のファイル圧縮形式。 |
| `sources` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 順序付きのファイル一覧。位置引数やsourceと併用できません。 |
| `union_by_name` | false | true / false | 複数入力の列の結合方針。リーダーごとの制約を参照してください。 |
| `filename` | false | true / false | 出所のファイル名列を追加します。 |

mode、columns、target、row、field、project、column、source、rawには
[READ共通オプション](../../read-options/)も適用します。
上の表の値一覧は入力形式です。以下の制約で制限される値は、そのリーダーでは実行できません。
特にparallelの値が登録されていても、実際の並列実行を保証するわけではありません。
viewごとの詳細はinspectのoptions/capabilitiesも確認してください。

## 優先順位と有効な組み合わせ

namesはheader=falseと組み合わせます。type.*は元の入力列名に指定します。自動判別は未指定のheader、delimiter、typeを推論し、表のheader=trueは自動判別を無効にした場合の既定値です。明示typeはall_varcharと自動推論より優先します。実行中に型を暗黙に拡張しません。日付形式は列ごとの設定を共通設定より優先します。

## オプションを組み合わせた例

<a id="example-1"></a>

### 1. ヘッダーと数値型を固定する

ヘッダーを明示し、数値の合計を計算します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'header=true',
 'type.id=LONG',
 'type.v=LONG') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/01.sql)

<a id="example-2"></a>

### 2. ヘッダーなしで名前と型を指定する

ヘッダーのない入力の先頭行をデータとして保持します。

```sql
SELECT id,v
FROM READ('/srv/dfq/no-header.csv', 'format=csv', 'header=false',
 'names=id,v,label,day',
 'type.id=LONG',
 'type.v=LONG') ORDER BY id LIMIT 3;
```

返却列： `id`, `v`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | v |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/02.sql)

<a id="example-3"></a>

### 3. 日付形式と全件標本を指定する

日付を文字列のままにせず、指定形式で変換します。

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'sample_size=-1') LIMIT 3;
```

返却列： `id`, `day`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/03.sql)

<a id="example-4"></a>

### 4. フィールドを選び、別名を付ける

CSV/TSVのtypeには元の入力列名を使い、projectで出力の別名を指定します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'project.key=id',
 'project.reading=v',
 'type.id=LONG') ORDER BY key LIMIT 3;
```

返却列： `key`, `reading`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/04.sql)

<a id="example-5"></a>

### 5. 元の列にファイル名と物理行番号を加える

引用内の改行やヘッダーにより、論理行番号と物理行番号は異なることがあります。

```sql
SELECT id,source_file,line_no
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'column.source_file=meta.source',
 'column.line_no=meta.csv.start_line') LIMIT 3;
```

返却列： `id`, `source_file`, `line_no`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | source_file | line_no |
| --- | --- | --- |
| 1 | /srv/dfq/sensor.csv | 2 |
| 2 | /srv/dfq/sensor.csv | 3 |
| 3 | /srv/dfq/sensor.csv | 4 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/05.sql)

<a id="example-6"></a>

### 6. 複数ファイルを列名で結合する

sourceとsourcesは併用しないでください。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=csv', 'sources=/srv/dfq/part-1.csv,/srv/dfq/part-2.csv',
 'union_by_name=true',
 'filename=true') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 10 | 300 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/06.sql)

<a id="example-7"></a>

### 7. gzipと固定型で読む

圧縮形式と数値型を明示し、順次実行します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv.gz', 'format=csv', 'compression=gzip',
 'type.v=LONG',
 'parallel=false') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/07.sql)

<a id="example-8"></a>

### 8. メモリと返却型を考慮してTEXTを指定する

明示したTEXTは自動判別より優先します。LENGTHはバイト数です。

```sql
SELECT id,LENGTH(label) AS BYTES
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'type.label=TEXT',
 'auto_detect=false',
 'header=true') LIMIT 3;
```

返却列： `id`, `BYTES`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | BYTES |
| --- | --- |
| 1 | 8 |
| 2 | 8 |
| 3 | 8 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/08.sql)

<a id="example-9"></a>

### 9. 小数点・桁区切りと明示型を組み合わせる

フィールド区切りと、数値の小数点・桁区切り文字を別々に指定します。桁区切りは厳密な3桁グループ規則です。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/locale.csv',
 'format=csv',
 'delimiter=;',
 'header=true',
 'type.id=LONG',
 'type.v=DOUBLE',
 'decimal_separator=,
 ',
 'thousands=.');
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 2 | 3234.75 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/09.sql)

<a id="example-10"></a>

### 10. NULLマーカー・引用NULL・不足フィールドを組み合わせる

非引用と引用の両方にNULLマーカーを適用し、短い最終行で欠けたlabelもSQL NULLにします。実際の空文字列とは区別します。

```sql
SELECT id,label
FROM READ('/srv/dfq/nulls.csv',
 'format=csv',
 'header=true',
 'type.id=LONG',
 'type.v=LONG',
 'type.label=TEXT',
 'null_values=NULL',
 'allow_quoted_nulls=true',
 'null_padding=true',
 'force_not_null=id') ORDER BY id;
```

返却列： `id`, `label`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | label |
| --- | --- |
| 1 | NULL |
| 2 | NULL |
| 3 | NULL |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/10.sql)

<a id="example-11"></a>

### 11. コメント・先頭行のスキップ・ヘッダーなしの型を組み合わせる

物理的な先頭行を飛ばし、コメント行を除きます。他の列は文字列で読み、vだけを明示的なLONGに固定します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/comments.csv',
 'format=csv',
 'skip=1',
 'comment=#',
 'header=false',
 'names=id,v,label',
 'all_varchar=true',
 'type.v=LONG');
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 2 | 30 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/csv/11.sql)

## エラーと対処

### 未対応のオプションを指定した場合

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'unknown_option=true');
```

想定するエラー： `INVALID_OPTION`. 未登録のオプションは無視せず、INVALID_OPTIONで拒否します。オプション表の名前を使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/csv/12.sql)

### 形式や選択条件に誤りがある場合

```sql
SELECT *
FROM READ('/srv/dfq/sensor.csv',
 'format=csv',
 'header=true',
 'names=id,v,label,day');
```

想定するエラー： `INVALID_OPTION`. namesはheader=falseと併用します。ヘッダーがある場合は元の名前を使うか、ヘッダーをデータとして読む設定を明示してください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/csv/13.sql)


## 型・構造・表現の詳細規則

引数はすべて `'名前=値'` のSQL文字列リテラルです。
**config=JSON入力は受け付けません。** 詳細は平坦なオプションで指定します。
DATA/_META/_REFS/DETAILSとconfig_schemaのJSON出力は維持します。

columnsはdataの返却形式で、list/schemaはその形式を説明します。
elements/nodes/rawにはcolumnsを明示できません。
rowは明示targetの元の親番号、fieldは元の論理値を基準にしたパスで、native dataには指定できません。
物理rawにはrow、field、format、profile、CSV設定、time、axis、canonical_jsonを付けないでください。

既定の引用文字は二重引用符で、内部では二重引用符を重ねてエスケープします。
quote/escape、comment、skip、auto_detectなどの動作はオプション表に従います。
trimとskip_rowsは登録されたオプションではありません。
空文字列とNULLは区別し、表現できない値を暗黙に変えません。
通常の返却型はstring→VARCHAR、int64→LONG、uint64→ULONG、float64→DOUBLE、bool→INTEGERの0/1です。
LONGのINT64_MINとULONGのUINT64_MAXはSQL NULL予約値のため、native/projectでは
NATIVE_VALUE_UNREPRESENTABLEになり、envelopeでは正確な10進文字列として保持します。
具体的な上限は[READ共通オプション](../../read-options/)を参照してください。

## 自動判別・引用・NULLの詳細

明示しない区切り、ヘッダー、型はauto_detectで推論します。
auto_detect=falseの既定区切りはCSVがカンマ、TSVがタブです。
sample_sizeはレコード数で、既定20,480、-1は全件です。
非圧縮入力は先頭・中央・末尾の有限標本を使います。
標本にない長い値や別の型が実行中に現れても、自動で型を昇格しません。

encoding=autoはBOMがあればUTF-8/UTF-16を選び、なければ厳密なUTF-8として解釈します。
CP949とLatin-1は明示してください。
引用内の区切り文字、改行、重ねた二重引用符はセルの一部です。
quoteとescapeにはASCII文字またはバックスラッシュを指定し、空値でその処理を無効にします。
strict_mode=falseでも、すべての壊れたレコード境界を修復するわけではありません。

null_valuesの既定は空の一覧で、非引用マーカーに適用します。
引用された空文字列とSQL NULLを区別します。
allow_quoted_nullsは引用フィールドにもマーカーを適用します。
force_not_nullは存在する値のNULL変換を止めますが、null_paddingによる実際の不足値には適用しません。

on_error=skipは、境界が確定した行の列数・値変換エラーを飛ばします。
エンコーディング、不閉引用、I/O、リソース、キャンセルのエラーは隠しません。
mode=inspect、view=rejectsではROW、START_LINE、COLUMN_NAME、CODE、MESSAGE、RAW_PREFIX_HEXなどを確認できます。
これは以前の実行結果の保存ではなく、ファイルを読み直す診断です。

文字列標本がUTF-8で32 KiBを超えると自動的にTEXTを選びます。
明示VARCHARとall_varcharはVARCHAR上限を維持し、明示TEXTはそれより優先します。
TEXTの1セル64 MiBの上限とは別に、CSV/TSVレコードはデコード後の全フィールドのバイト数と
フィールドごとの終端1バイトの合計が64 MiB以下である必要があります。
したがって、1フィールドのペイロードに64 MiBすべてを使うことはできません。

## 関連項目

- [構造と列の確認](../../inspect/)
- [構造化された値と元データの抽出](../../extract/)
- [権限と運用](../../operations/)

## 名前のないヘッダーフィールド

名前が空のフィールドは元の位置を保ち、1から数えた位置に応じてcNを割り当てます。
例えば `year,,unit,` の列名は `year,c2,unit,c4` です。
既存名と大文字・小文字を無視して衝突する場合は、c2_2、c2_3の順に一意な名前を作ります。
SELECTとtype.列名にはこの名前を使ってください。
[リモート実習](../../remote-read/)で生成する `/tmp/dfq-read-lab/sql/http.sql` で確認できます。

## DFE · COPY

[COPY → CSV](/ja/dbms/dfe/formats/csv/) · [13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

## 時刻列の読み込み

{{< dbms_since "v9.0.0" >}}

現地の予約日時は `LOCAL_TIMESTAMP` で読みます。時差付きの測定値には DATETIME を指定します。

[列の型指定](../../read-options/#file90)

### COPY と READ で精度を確認

Standard Edition でサーバーが書き込める未使用のパスを両方の文に指定します。

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.csv' FORMAT CSV;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.csv', 'format=csv',
    'header=true','type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[形式別の保存型](../../../dfe/types/#file90)

上のファイルで真の行だけを選択します。合計する場合は BOOLEAN を INTEGER に変換します。

```sql
SELECT b, d, t FROM READ('source=/tmp/mb90_round.csv','header=true',
    'type.b=BOOLEAN','type.d=DATE','type.t=TIME') WHERE b;
```

## 空フィールドの保存 {#empty-load}

{{< dbms_since "v9.0.0" >}}

[empty.csv](/assets/dbms-9.0/dfq/validation/empty.csv) · [empty.sql](/assets/dbms-9.0/dfq/validation/empty.sql)

空の実習スキーマで実行します。2 行目はカンマで終わり、3 行目は引用符付きの空文字列です。いずれも長さは 0 で `IS NULL` は偽です。

```csv
id,label
1,
2,""
3,abc
```

```sql
SELECT id, label, LENGTH(label), label IS NULL
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;
```

### 空文字列を保持する

```sql
CREATE TRANSACTION TABLE ZZ_BIM_CSV (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_BIM_CSV
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_BIM_CSV;
SELECT ID, LENGTH(LABEL), LABEL IS NULL FROM ZZ_BIM_CSV ORDER BY ID;
```

```sql
SELECT ID FROM ZZ_BIM_CSV WHERE LENGTH(LABEL) = 0 ORDER BY ID;
SELECT ID FROM ZZ_BIM_CSV WHERE LABEL IS NULL ORDER BY ID;
```

新しい TRANSACTION テーブルは 3 行、`COUNT(LABEL)=3`、長さは 0、0、3 です。ID 1 と 2 は空で、NULL はありません。

### 空欄を欠損値とする場合

空欄が欠損を表す場合だけ両オプションを使います。結果は 3 行、`COUNT(LABEL)=1` です。ID 1 と 2 が NULL になります。

```sql
CREATE TRANSACTION TABLE ZZ_MISSING (
    ID LONG PRIMARY KEY,
    LABEL VARCHAR(16)
);

INSERT INTO ZZ_MISSING
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true',
                   'null_values=""', 'allow_quoted_nulls=true');

SELECT COUNT(*), COUNT(LABEL) FROM ZZ_MISSING;
SELECT ID FROM ZZ_MISSING WHERE LABEL IS NULL ORDER BY ID;
```

特定の列だけ変換するには SELECT 式を使います。

```sql
SELECT id, CASE WHEN LENGTH(label) = 0 THEN NULL ELSE label END AS label
FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true')
ORDER BY id;
```

### 空の値を保存できない場合

LOG では 2 件が `EMPTY_UNSUPPORTED` で拒否されます。1 件は通りますが、検証なので保存は 0 件です。

```sql
CREATE LOG TABLE ZZ_LOG (ID LONG, LABEL VARCHAR(16));
VALIDATE INSERT INTO ZZ_LOG
SELECT * FROM READ('/srv/dfq/empty.csv', 'format=csv', 'header=true');

SELECT SELECT_ROW, COLUMN_NAME, VALUE_KIND, REASON, HINT
FROM V$INSERT_ERRORS ORDER BY ERROR_NO;
```

[TRANSACTION](../../../rdb-table-usage/table-structure-schema/#empty-values) · [VALIDATE COPY](../../validate-load/)
