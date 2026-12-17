---
type: docs
title: '12.4.7 NPZ'
weight: 70
toc: true
aliases:
  - /dbms-9.0/dfq/formats/npz/
---

{{< dbms_since "v9.0.0" >}}

ZIP内のNPY配列を選択して取得します。arrays.npzにはmainとmatrixの2配列があるため、データ照会にはarrayを指定してください。

[複数ファイル](../../multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。glob は通常パスでのみ使用できます。
各ファイルで選択した配列のデータ型と次元に互換性があるか確認します。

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
SELECT TO_HEX(id), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/sensor.npz', 'format=npz', 'type.id=BINARY',
    'type.v=VARBINARY'
);
```

選択した要素、固定配列、構造化レコードは `numpy_bytes` と同じ順序で、dtype の幅とバイト順を保ちます。ビッグエンディアン32ビット整数 123 は
`0000007B`、リトルエンディアン16ビット整数 `[1,256]` は `01000001` です。object dtype は対象外です。

## COPY で保存した数値配列を読む {#read-copy-array}

この例は別のファイルを使います。リンク先の COPY 例で先に作成してください。 [数値配列の保存と復元](../../../dfe/formats/npz/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

Machbase が記録した要素型と上限は READ が自動復元します。

## 目的から例を探す

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| 構造化配列の数値を集計する | `format`, `array`, `parallel` | [例1](#example-1) |
| 出力の別名と型を指定する | `format`, `array`, `names`, `type.key` | [例2](#example-2) |
| 構造化フィールドを選んで投影する | `format`, `array`, `project.key`, `project.reading` | [例3](#example-3) |
| 配列の構造と圧縮を確認する | `format`, `mode`, `view` | [例4](#example-4) |
| 1行をenvelopeで取得する | `format`, `array`, `columns`, `target`, `row` | [例5](#example-5) |
| 行列を列として取得する | `format`, `array`, `parallel` | [例6](#example-6) |
| 選択した配列をstrongで読む | `format`, `array`, `source.consistency` | [例7](#example-7) |

## ファイルと照会対象

```text
arrays.npz (ZIP)
 ├─ main.npy   → array=main   → structured id/v, 5行
 └─ matrix.npy → array=matrix → shape [5,2], C1/C2

 mode=inspect + view=arrays → 配列名、dtype、shape、圧縮の一覧
 array選択                → 選択メンバーのデータ照会
```

## フォーマットの全オプション

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `array` | 未指定 | 後述の文字列・型の規則を参照 | NPZメンバー名から最後の.npyだけを除いた論理名。 |
| `nan_as_null` | false | true, false | 型変換前に通常のNaNを含むすべてのNaNをSQL NULLとして読みます。 |
| `arrays_as_columns` | false | true, false | 同じ長さの1次元スカラー配列を位置ごとに結合します。`array=`とは併用できません。 COPY で保存した数値配列列は補助情報で復元します。 |
| `names` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,BOOLEAN,DATE,TIME,LOCAL_TIMESTAMP | 列ごとのSQL型。*には対象の列名を指定します。 |
| `filename` | false | true / false | 出所のファイル名列を追加します。 |
| `union_by_name` | true | true / false | 複数入力の列の結合方針。リーダーごとの制約を参照してください。 |
| `on_error` | error | error,skip | 完全な行の回復可能な変換エラーの扱い。すべての破損を無視する設定ではありません。 |
| `max_uncompressed_bytes` | 1073741824 | 1〜9223372036854775807 | 選択した圧縮チャンク・メンバーを展開するバイト数の上限。 |
| `max_spool_bytes` | 4294967296 | 1〜9223372036854775807 | 1実行でスプールするバイト数の上限。 |
| `parallel` | auto | auto / false（順次実行） | 実行方針。有効な組み合わせを確認してください。 |
| `threads` | 未指定 | 1〜32 | ワーカー数の上限。リーダーによっては並列ワーカーを作りません。 |
| `sources` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 順序付きのファイル一覧。位置引数やsourceと併用できません。 |

mode、columns、target、row、field、project、column、source、rawには
[READ共通オプション](../../read-options/)も適用します。
上の表の値一覧は入力形式です。以下の制約で制限される値は、そのリーダーでは実行できません。
特にparallelの値が登録されていても、実際の並列実行を保証するわけではありません。
viewごとの詳細はinspectのoptions/capabilitiesも確認してください。

## 優先順位と有効な組み合わせ

複数メンバーから1つだけを読む場合は `array=`
で選択します。名前は最後の.npyだけを除いた値で、大文字・小文字を区別します。選択メンバーのCRCは検査しますが、未選択メンバーの全データまで読み取ったことにはなりません。ZIPの破損はon_error=skipで隠しません。

## オプションを組み合わせた例

<a id="example-1"></a>

### 1. 構造化配列の数値を集計する

元のstructured dtypeのidとvをSQL列として取得します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'parallel=false') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/npz/01.sql)

<a id="example-2"></a>

### 2. 出力の別名と型を指定する

元の順序で別名を指定し、整数の返却型を維持します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'names=key,reading',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

返却列： `key`, `reading`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/npz/02.sql)

<a id="example-3"></a>

### 3. 構造化フィールドを選んで投影する

SQLで使うフィールドだけを選択します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'project.key=id',
 'project.reading=v') ORDER BY key LIMIT 3;
```

返却列： `key`, `reading`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/npz/03.sql)

<a id="example-4"></a>

### 4. 配列の構造と圧縮を確認する

一覧はヘッダー情報です。ペイロード全体を検証したことを意味しません。

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'mode=inspect',
 'view=arrays') ;
```

返却列： `SOURCE`, `ARRAY_NAME`, `DTYPE`, `SHAPE`, `FORTRAN_ORDER`, `COMPRESSION`, `STORED_BYTES`, `UNCOMPRESSED_BYTES`, `VALIDATION`. 返却行数： 2.

[SQLをダウンロード](/assets/dbms-9.0/dfq/npz/04.sql)

<a id="example-5"></a>

### 5. 1行をenvelopeで取得する

structured recordを、構造を保った値として取得します。

```sql
SELECT DATA
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

返却列： `DATA`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| DATA |
| --- |
| {"id":1,"v":10} |

[SQLをダウンロード](/assets/dbms-9.0/dfq/npz/05.sql)

<a id="example-6"></a>

### 6. 行列を列として取得する

2次元配列では第1軸が行、第2軸がC1、C2の列になります。

```sql
SELECT C1,C2
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

返却列： `C1`, `C2`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/npz/06.sql)

<a id="example-7"></a>

### 7. 選択した配列をstrongで読む

元のファイルを固定する必要がある照会にはstrong方針を使います。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'source.consistency=strong') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/npz/07.sql)

## エラーと対処

### 未対応のオプションを指定した場合

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz',
 'format=npz',
 'array=main',
 'unknown_option=true');
```

想定するエラー： `INVALID_OPTION`. 未登録のオプションは無視せず、INVALID_OPTIONで拒否します。オプション表の名前を使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/npz/08.sql)

### 形式や選択条件に誤りがある場合

```sql
SELECT *
FROM READ('/srv/dfq/bad.npz',
 'format=npz');
```

想定するエラー： `CORRUPT_DATA`. 破損したファイルは正常な空結果とは扱いません。元の形式とファイル内容を確認してください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/npz/09.sql)


## 型・構造・表現の詳細規則

### 選択した配列の行と列の対応

| 元の配列 | READ()の1行 | 列 |
|---|---|---|
| 0Dスカラー | 1つの値 | VALUE |
| 1D (N,) | 1つのスカラー | VALUE |
| 2D (N,M)、M≥1 | 第2軸の値 | C1 … CM |
| 2D (N,0) | 空配列 [] | VALUE JSON |
| 3D以上 (N,...) | 残りの軸全体の配列 | VALUE JSON |
| structured 0D・1D | 1レコード | 元のフィールド名 |
| structured 2D以上 | 各フィールドの残りの軸の配列 | フィールドごとのJSON列 |
| 第1軸の長さが0 | 0行。dtypeスキーマは保持 | 上の規則による列 |

### dtypeごとのSQL型

| NumPy dtype | 既定のSQL型 | 値の規則 |
|---|---|---|
| bool | INTEGER | false=0、true=1 |
| i1、i2 / i4 / i8 | SHORT / INTEGER / LONG | 符号付き整数 |
| u1、u2 / u4 / u8 | USHORT / UINTEGER / ULONG | 符号なし整数 |
| f4 / f8 | FLOAT / DOUBLE | 元のIEEE値。nativeではNaNと±Infinityを区別 |
| S | BINARY | 固定幅の元バイト。0パディングも保持 |
| U | VARCHARまたはTEXT | UTF-32を検証してUTF-8で返す。末尾のNULパディングだけを除去 |
| datetime64 | DATETIME | UTC基準のnaive epoch時刻。NaTはSQL NULL |
| timedelta64 | LONG | 単位変換しない元のtick。NaTはSQL NULL |
| 入れ子のrecord、subarray、高次元slice | JSON | 元の入れ子構造を論理C順序で返す |

ファイルパスは最初の位置引数にも指定できます。内容から形式を判別しますが、
判別が曖昧な場合や名前から形式が分からない場合はformat=npyまたはformat=npzを明示してください。
標準プロファイルprofile=npy.standard@1、profile=npz.standard@1は形式だけを固定し、
dtype、shape、NPZメンバーまでは固定しません。
同じプロファイルで1D整数配列も2D実数配列も読めます。
NPZに複数の配列から1つだけ読む場合は、プロファイルを使ってもarray=で選択します。

`FROM 'ファイル名'` と `DESC 'ファイル名'` もファイル認識を試みます。
同名の実テーブルやビューがあれば、そのリレーションを優先します。
SYS以外の利用者には、サーバーディレクトリーへのREAD権限が必要です。

### 配列を行と列に変換する規則

第1軸が行です。元の保存順がFortranでも、値は**論理C順序**で読みます。
保存バイトのオフセットはdtype、shape、保存順から計算します。
したがって(N,1)もスカラーVALUEではなく、**C1列を持つオブジェクト行**です。
空のstructured dtypeは第1軸の行数を維持し、VALUE JSONとして{}を返します。
structuredフィールド内のrecordとsubarrayはJSONで保ちます。
パディングバイトは列にはなりませんが、元バイトの抽出では保持します。

### NPZ内の配列の選択と一覧

NPZの配列が1つなら自動選択します。複数なら`array=名前`で1つを選ぶか、`arrays_as_columns=true`で互換性のある配列を結合します。
名前は大文字・小文字を区別し、ZIPメンバー名の**最後の.npyだけを除いた値**です。
mainとmain.npyは別の選択です。.npyというメンバーの空の論理名は `'array='` で明示できます。

一覧と同じ情報はcatalogのreader.arrays JSON配列にもあります。
catalogのshapeは文字列ではなくJSON数値配列で、validationはheader_onlyです。

### NumPy dtypeとSQL型

型はNPYヘッダーのdtypeから決めます。値を標本抽出して数値や日付を推測しません。
mode=inspect、view=columnsで返却列のSQL型を事前に確認できます。

SQLでバイト列を返す型名は**BINARY**で、可変長のバイト列を格納します。
type.列=BINARYとtype.列=VARBINARYは同じ宣言です。
Sの論理DATAとcanonical JSONは元バイトを**base64文字列**で表し、
_METAのencodingにbase64を記録します。native BINARYと論理base64文字列を混同しないでください。

各整数SQL型にはNULL予約値があります。
例えばi8の最小値やu8の最大値を既定のSQL型で読むと明示的なエラーになります。
より広い型があれば指定し、i8/u8の境界値にはDECIMALを使えます。
i2の最小値をINTEGER、u4の最大値をULONGで読む拡張も可能です。

FLOATとDOUBLEにもSQL NULL予約ビットがあります。
f4の最大有限値が既定FLOATの予約値に当たる場合はエラーですが、type.n=DOUBLEなら正確なDOUBLE値で読めます。
f8のDOUBLE予約値には、より広いnative実数型がありません。元のビットが必要ならnumpy_bytesを使ってください。
NULLとの衝突は元のdtypeではなく、**選択したSQL出力型**で判定します。

S0とU0はそれぞれ空バイト列と空文字列で、SQL NULLと区別します。
U内の末尾パディング以外のNUL文字、無効なUTF-32コードポイント、nativeで表せない値は、
暗黙に変換せず、エラーと元バイトの取得手段を提供します。
既存のJSON_EXTRACT_STRINGは空のJSON文字列をSQL NULLとして返すため、
元が空かどうかはnative列またはenvelopeのDATA JSONを直接確認してください。
空文字列の例では、インラインJSONリテラルではなく、ファイルから読んだDATAを使います。

### 名前の変更、入れ子フィールド、明示的な型

names=は出力列**全体**の名前を順に指定するCSV形式の一覧です。
列数が一致する必要があり、名前にカンマがあればCSVの引用規則で囲みます。
filename=trueでは末尾にファイル名列を追加するため、その列名もnames=に含めてください。
元の名前の大文字・小文字とUnicodeを保ちます。
SQL列に使えない名前や識別子の衝突は勝手に改名せず、エラーにします。
names=またはproject.*=で安全な別名を指定してください。

type.*は最終的な出力列名に指定します。project.x=pose.xなら、元のパスではなく
別名xを使いtype.x=INTEGERとします。元のdtype、subarray shape、バイト順、単位はメタデータに残ります。
dateformat、timestampformat、encoding、header、delimiter、sample_sizeはバイナリdtypeの解釈には適用しません。

datetime64は元のtickと単位からUTC基準のDATETIMEを計算します。
Y/Mは暦の年・月として、それ以外の固定単位は整数演算で変換します。
エンジンの時刻範囲やナノ秒精度で正確に表せない値はエラーです。
type.ts=LONGなら変換前のtickを取得できます。timedelta64は変換しないLONGのtickです。

datetime64とtimedelta64の論理DATA/canonical JSONは、時刻文字列ではなく**元のtickのJSON整数**です。
NaTは論理JSON nullとnative SQL NULLになります。
選択したスカラーがNaTなら、_META.validity.fieldsにreason=NaTを記録します。
大きな配列全体のNaT位置をメタデータDOMに無制限には列挙しません。
方針はnumpy_source.nat_reporting=selected_scalar_onlyに示します。
配列全体のdtype、shape、単位、元のビットは別途保持します。

### 大きな値、参照、元のバイト

通常のnative JSONセルは、実際のcanonicalサイズが**32,768バイト以下**の場合に返します。
行サイズの推定だけで、この上限以内の値を拒否することはありません。
JSON_EXTRACT_STRINGとJSON_EXTRACTの返却VARCHAR上限も32,768バイトです。
例えば固定入力で抽出文字列が32,760バイト、オブジェクト全体がちょうど32,768バイトなら、両方を返します。
抽出結果が上限を超える場合は、切り捨てたりサーバーを終了したりせず、
`Buffer size insufficient.` エラーを返します。これは元のnative JSONセルの許容判定とは別の**関数結果**の上限です。

大きな配列は、最初にJSON DOM全体を作らず、_REFSの再照会操作で取得します。
非有限FLOAT/DOUBLEはnative SQLではIEEE値のままですが、JSON数値にはできません。
この場合envelopeのDATAはSQL NULL、_META.selection.statusはREFERENCEです。
_REFSでraw_canonical=no、raw_numpy=yesと実行可能な引数を確認してください。

numpy_bytesは、選択した値の**NPYペイロードの元バイト**を論理C順序で集めて返します。
各スカラーの元のバイト順とS/Uのパディングを保持します。
Fortran順の保存では、要素ごとのオフセットから離れた場所の値を集めます。
NPZでは選択メンバーを展開した後のNPYペイロードで、ZIP内の圧縮バイトや元ファイルのオフセットではありません。
_OFFSETも、この返却バイト列内の位置です。

raw.representation=canonical_jsonは、論理値のUTF-8 JSONをチャンクで返します。
有限値の大きな配列は再結合可能なJSONで取得できますが、NaNやInfinityを含む選択値は最初のチャンク前にエラーになります。
表現を指定しないmode=rawはファイル自体の物理バイトを読み、NPZならZIPのバイトです。

_REFSのlocator.operations.raw_canonicalまたはraw_numpyでquery_argsとexample_sqlを取得できます。
同じ値の再照会には、元のsource、target、全体のrow、絶対fieldパス、mapping、source revision guardが必要です。
strongスナップショットなら、再照会SQLが同じsource集合と選択したNPZ配列を検証し、
ファイルや解釈が変わっていれば明示的なエラーになります。
NPZの単一配列の自動選択は、再照会時には実際に選んだ名前を固定します。
複数NPZがそれぞれ異なる単一配列を自動選択した場合は、先頭ファイルの名前を全体に強制せず、
ファイルごとの選択と集合全体のguardを保持します。
単一NPZでも、strongを要求した後に元ファイルが置換されると、再照会はSOURCE_CHANGEDです。
一時的に展開したメンバーを新たな元ファイルとして扱いません。

最初のSQLのreplay_sqlを新しい問い合わせとして実行すると、locatorが指定する元バイトを再取得します。
直接表示できない長い設定は、READ_SQLではなくREAD_TOKENを確認してください。

### 複数ファイル、エラー行、実行方針

各引数は独立した `'name=value'` のSQL文字列で渡します。
位置引数を複数指定するほか、sources=の一覧とglobを使えます。同じ形式のファイルを要求順に読みます。
union_by_name=trueが既定で、falseではファイルごとの列集合が異なるとエラーになります。
filename=trueは末尾に出所ファイル名の列を追加します。
source.consistency=strongは最初の結果を返す前に全ファイルのスナップショットを固定します。
通常のsource集合は最大4096ファイル、strongの複数ファイルは最大256です。
自動判別でNPYとNPZが混在する集合は、別々のREAD()をUNION ALLしてください。

on_error=errorが既定です。on_error=skipが飛ばすのは、**完全な行のnative値変換失敗**による行全体です。
ヘッダー、dtype、ZIP構造、CRC、I/O、メモリ、キャンセルのエラーは隠しません。
飛ばせるエラーを調べるには、同じオプションでmode=inspect、view=rejectsを別に照会してください。

parallel=autoとparallel=falseは順次実行です。parallel=trueは未対応のエラーになります。
threadsは1〜32の範囲を検査しますが、実際にワーカーを使ったとは報告しません。

### 構造の照会、上限、対応範囲

data、list、schema、inspect、elements、nodes、rawを使えます。
row=は元の第1軸の0基点の行番号で、target=rowsも明示します。
field=はその親論理値内のパスです。高次元sliceの子配列などは、
mode=elementsと明示row、fieldで取得します。
NPY/NPZにはJSON document targetを追加せず、選択配列のrowsが既定の対象です。

NPZはstored、deflate、ZIP64メンバーを読みます。
object/pickle（入れ子も含む）、complex、float16、float128、意味を持たない単独void dtype、
暗号化ZIP、重複した論理メンバー、複数ディスクZIP、未対応圧縮方式は、読込エラーまたは未対応形式として返します。
外側の.npy.gz、.npy.zst、.npz.gz、.npz.zstラッピングには対応しません。
NPZ内部のdeflateとは区別してください。

## 関連項目

- [構造と列の確認](../../inspect/)
- [構造化された値と元データの抽出](../../extract/)
- [権限と運用](../../operations/)

## 数値配列を返す

NPZメンバーの構造化レコードから1次元数値配列フィールドを選択します。
返却型は `type.payload=DOUBLE[65536]` のように指定します。
入れ子配列や宣言上限を超える入力は、[READの数値リスト変換](../../read-options/#typed-numeric-array)を参照してください。

## DFE · COPY

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[COPY → NPZ](/ja/dbms/dfe/formats/npz/) · [13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

## 時刻列の読み込み

{{< dbms_since "v9.0.0" >}}

時刻には `type.t=TIME`、現地日時には `type.l=LOCAL_TIMESTAMP` を使います。NULL を含む論理値は `nan_as_null=true` と
`type.b=BOOLEAN` で復元します。

[列の型指定](../../read-options/#file90)

### COPY と READ で精度を確認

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

[形式別の保存型](../../../dfe/types/#file90)
