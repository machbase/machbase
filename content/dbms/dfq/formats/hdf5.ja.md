---
type: docs
title: '12.4.9 HDF5'
weight: 90
toc: true
aliases:
  - /dbms-9.0/dfq/formats/hdf5/
---

{{< dbms_since "v9.0.0" >}}

1つのdataset、または同じgroup直下のdatasetを列にまとめて照会します。実習ファイルには/records、/table/id、/table/v、/matrixがあります。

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

ファイル型のバイト順と固定長パディングを保持します。`num` のビッグエンディアン整数 123 は `0000007B`、`fixed` は途中と末尾の 0 を含む `61006200` です。

固定配列、固定長構造体、可変長文字列、要素幅が固定の VLEN を読めます。可変参照を含む構造体全体や複数データセットのグループ全体は指定できません。データセットか子フィールドを選びます。

## COPY で保存した数値配列を読む {#read-copy-array}

この例は別のファイルを使います。リンク先の COPY 例で先に作成してください。 [数値配列の保存と復元](../../../dfe/formats/hdf5/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

Machbase が記録した要素型と上限は READ が自動復元します。

## 目的から例を探す

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| datasetのレコードを集計する | `format`, `dataset`, `parallel` | [例1](#example-1) |
| groupのdatasetを列に結合する | `format`, `group`, `source.consistency` | [例2](#example-2) |
| datasetのフィールドを投影し、型を指定する | `format`, `dataset`, `project.key`, `project.reading`, `type.key` | [例3](#example-3) |
| 行列datasetの先頭行を読む | `format`, `dataset`, `parallel` | [例4](#example-4) |
| datasetとgroupの一覧を調べる | `format`, `mode`, `view` | [例5](#example-5) |
| 選択datasetのSQLスキーマを確認する | `format`, `dataset`, `mode`, `view` | [例6](#example-6) |
| 論理行をenvelopeで保つ | `format`, `dataset`, `columns`, `target`, `row` | [例7](#example-7) |

## ファイルと照会対象

```text
sensor.h5
 ├─ /records        → dataset=/records → compound id/v, 5行
 ├─ /table
 │   ├─ id [5]      ┐
 │   └─ v  [5]      ┴→ group=/table → id/v, 5行
 └─ /matrix [5,2]   → dataset=/matrix → C1/C2

 mode=inspect + view=datasets → 内部パスの探索
```

## フォーマットの全オプション

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `dataset` | 未指定 | 後述の文字列・型の規則を参照 | /で始まるHDF5 datasetのパス。 |
| `group` | 未指定 | 後述の文字列・型の規則を参照 | /で始まるHDF5 groupのパス。 |
| `nan_as_null` | false | true, false | 型変換前に通常のNaNを含むすべてのNaNをSQL NULLとして読みます。 |
| `fill_value_as_null` | false | true, false | 数値データセットに明示された同じ型の`_FillValue`をNULLにします。 |
| `names` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,DATE,TIME,LOCAL_TIMESTAMP | 列ごとのSQL型。*には対象の列名を指定します。 |
| `filename` | false | true / false | 出所のファイル名列を追加します。 |
| `sources` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 順序付きのファイル一覧。位置引数やsourceと併用できません。 |
| `union_by_name` | true | true / false | 複数入力の列の結合方針。リーダーごとの制約を参照してください。 |
| `on_error` | error | error,skip | 完全な行の回復可能な変換エラーの扱い。すべての破損を無視する設定ではありません。 |
| `parallel` | auto | auto / false（順次実行） | 実行方針。有効な組み合わせを確認してください。 |
| `threads` | 1 | 1〜32 | ワーカー数の上限。リーダーによっては並列ワーカーを作りません。 |
| `max_value_bytes` | 67108864 | 1〜2147483647 | 論理値と読込チャンクのバイト数上限。全体の作業予算とは別です。 |

mode、columns、target、row、field、project、column、source、rawには
[READ共通オプション](../../read-options/)も適用します。
上の表の値一覧は入力形式です。以下の制約で制限される値は、そのリーダーでは実行できません。
特にparallelの値が登録されていても、実際の並列実行を保証するわけではありません。
viewごとの詳細はinspectのoptions/capabilitiesも確認してください。

## 優先順位と有効な組み合わせ

datasetとgroupは排他的で、どちらも/で始まる内部パスです。groupは直下のdatasetを結合します。parallel=auto/falseは順次実行で、trueは未対応です。external link、VDS、external raw storage、任意の動的プラグインはサポートしません。

## オプションを組み合わせた例

<a id="example-1"></a>

### 1. datasetのレコードを集計する

選択したcompound datasetのフィールドを列として読みます。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'parallel=false') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/01.sql)

<a id="example-2"></a>

### 2. groupのdatasetを列に結合する

直下のdatasetの第1軸を基準に行を組み合わせます。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'group=/table',
 'source.consistency=strong') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/02.sql)

<a id="example-3"></a>

### 3. datasetのフィールドを投影し、型を指定する

元のパスと出力の別名を区別します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'project.key=id',
 'project.reading=v',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

返却列： `key`, `reading`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/03.sql)

<a id="example-4"></a>

### 4. 行列datasetの先頭行を読む

行列の第1軸がSQLの行です。

```sql
SELECT C1,C2
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

返却列： `C1`, `C2`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/04.sql)

<a id="example-5"></a>

### 5. datasetとgroupの一覧を調べる

選択前に内部パスと型を確認します。

```sql
SELECT DATASET,KIND,DTYPE,SHAPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'mode=inspect',
 'view=datasets') ;
```

返却列： `DATASET`, `KIND`, `DTYPE`, `SHAPE`. 返却行数： 6.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| DATASET | KIND | DTYPE | SHAPE |
| --- | --- | --- | --- |
| / | group | none | [] |
| /matrix | dataset | int64 | [5,2] |
| /records | dataset | compound | [5] |

[SQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/05.sql)

<a id="example-6"></a>

### 6. 選択datasetのSQLスキーマを確認する

元のdtypeとSQL返却型は異なる場合があります。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

返却列： `COLUMN_NAME`, `SQL_TYPE`. 返却行数： 2.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

[SQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/06.sql)

<a id="example-7"></a>

### 7. 論理行をenvelopeで保つ

compound recordの元の構造を保持します。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.h5', 'format=hdf5', 'dataset=/records',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

返却列： `DATA`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| DATA |
| --- |
| {"id":"1","v":"10"} |

[SQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/07.sql)

## エラーと対処

### 未対応のオプションを指定した場合

```sql
SELECT *
FROM READ('/srv/dfq/sensor.h5',
 'format=hdf5',
 'dataset=/records',
 'unknown_option=true');
```

想定するエラー： `INVALID_OPTION`. 未登録のオプションは無視せず、INVALID_OPTIONで拒否します。オプション表の名前を使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/08.sql)

### 形式や選択条件に誤りがある場合

```sql
SELECT *
FROM READ('/srv/dfq/bad.h5',
 'format=hdf5');
```

想定するエラー： `CORRUPT_DATA`. 破損したファイルは正常な空結果とは扱いません。元の形式とファイル内容を確認してください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/hdf5/09.sql)


## 型・構造・表現の詳細規則

### datasetの行と列の対応

| 元のdataset | SQL行 | 既定の列 |
|---|---|---|
| scalar | 1行 | VALUE |
| 1次元 (N) | N行 | VALUE |
| 2次元数値配列 (N,M) | N行 | C1 … CM |
| 3次元以上 (N,…) | N行 | 残りの軸の配列を持つVALUE |
| compound record | 第1軸に従う | メンバーごとの列。入れ子のrecordと配列はJSON/TEXT |
| 第1軸が0、またはnull dataspace | 0行 | 宣言dtypeによる列 |
| (N,0) | N行 | 空配列の値 |

以下では、照会結果の構造と型の決まり方を説明します。
パスはDBMSサーバーが解釈し、オプションはそれぞれ `'name=value'` の文字列で指定します。
まずdataset/groupを選び、行と列の対応、列名と必要フィールド、SQL返却型と大きな値の扱いを順に確認してください。

### datasetとgroupを選ぶ

datasetは配列やレコードの集合、groupはそれらを格納するフォルダーに相当します。
datasetとgroupを同時には指定できません。両方とも/で始まり、大文字・小文字を区別します。
datasetオプションでgroupを選ぶなど、対象の種類が違う場合はエラーです。

ファイルに**一意なdatasetが1つ**なら選択を省略できます。
同じdatasetへの内部リンク別名は別データとして数えません。
複数ある場合は、データ照会でdatasetまたはgroupを選びます。
特定datasetのSQL列は、選択オプションを受け付けるmode=inspect、view=columnsで確認します。

ファイル名だけで構造を見るにはDESCを使います。

- 一意なdatasetが1つなら、NAME/TYPE_NAME/COLUMN_SIZEによる列説明を返します。
- 0個または複数なら、DATASET/KIND/DTYPE/SHAPEの構造一覧を返します。
  [例5](#example-5)がこの形式で、固定サンプルの実結果の空白と改行だけを整理したものです。

hard/soft linkの別名は同じdatasetとして数えます。
DTYPEは元のHDF5型で、SQL返却型ではありません。
構造照会は長い文字列やreference payloadをnative値に変換しません。
破損、権限、リソースのエラーを構造照会成功として隠すこともありません。

同じ説明をSQLで得るにはmode=inspect、view=describe、
HDF5の全構造を明示的に得るにはmode=inspect、view=structureを使います。
どちらもREAD dataと明示view=columnsのdataset選択規則に従います。

形式はファイル名ではなくHDF5 signatureで判別し、.binでもHDF5なら読みます。
user blockの後のsignatureも確認します。固定するには `'format=hdf5'` を指定してください。
HDF4には対応しません。
固定profileも使えますが、固定済みの設定を同じ呼び出しで重複指定するとOPTION_CONFLICTになる場合があります。

### 配列を行と列に変換する規則

例えば/matrixの先頭行が `[1,10,-1]` なら、C1=1、C2=10、C3=-1です。
groupでは**直下のdatasetだけ**を結合し、下位groupへ再帰的に結合しません。

- 非scalar datasetの第1軸の長さが違うとSCHEMA_MISMATCHです。
- scalar datasetの値は全行に繰り返します。すべてscalarなら1行です。
- 直下にdatasetがないgroupはINVALID_OPTIONです。

groupのstate[N,2]はstate.C1、state.C2になります。
列順はdataset名のUTF-8バイト順、メンバー順、配列列順です。

### 列名と必要なフィールドを選ぶ

SQLで点を含む列名は `"state.C1"` のように二重引用符で囲みます。
READパスでも、点を含む**1つのキー**と入れ子パスを区別してください。

namesには全出力列と同じ個数の名前を指定します。filename=trueなら仮想ファイル名列も数えます。
別名適用後も、大文字・小文字を無視して名前が重なるとエラーです。
type.*には別名適用**後**の名前を使います。
一覧はカンマ区切りで、名前にカンマを含む場合はREAD共通のCSV引用規則に従います。

### SQL型と大きな値

HDF5はdtypeを持ち、数値を文字列の標本から推測しません。元のdtypeとSQL返却型は区別してください。
native実数は標準IEEE 32/64ビットだけです。
IEEE 16/128ビット、非標準の精度や指数配置はtype.*=DOUBLEでも自動変換しません。
メタデータ、または対応する固定幅raw bytesで確認してください。

boolと解釈するenumは、FALSE=0、TRUE=1が正確に対応する標準形式に限ります。
それ以外は元の整数codeとラベルを保持します。
type.*で返却型を変更しても、元のdtype、enumラベル、バイト順は変わりません。

SQL整数にはNULL予約値があり、LONGの最小値やULONGの最大値などを通常の数値として返せません。
8ビット入力をSHORT/USHORTに拡張した場合は、**拡張後のSQL型**の予約値で検査します。
衝突はNATIVE_VALUE_UNREPRESENTABLEで、任意にNULLへ変えません。
値に応じてVARCHAR/TEXT、DECIMAL、envelope、対応するraw表現を選んでください。

- NaN、Inf、SQL NULL予約実数は区別します。
- fill値が0でもSQL NULLにはしません。
- 空文字列と空配列はNULLと別です。
- 内部NULなどSQL文字列で表せない値も、暗黙に切り捨てません。

大きな複合値の既定型は、実測サイズではなくdtypeとshapeによる**保守的なJSON長の上限**で決めます。
32,768バイトを超え得る固定配列・オブジェクトや、長さが決まらないVLEN複合値はTEXTになる場合があります。
そのため、実際の1行が小さくても返却型がTEXTになることがあります。
native整数は整数で返しますが、envelopeの正規JSONは64ビット精度を保つため10進文字列を使うことがあります。
例でJSON_EXTRACT_STRINGからLONGなどへ変換するのは、このためです。

### schemaとattributesを確認する

SQL返却列はview=columns、元の論理フィールドはmode=schemaで確認します。
選択dataset/groupのattributesはmeta.hdf5.attributesで追加でき、JSONを格納したTEXTとして既存JSON関数で参照できます。
sensor.h5の/tableにはrun=7があります。/table/id自体のunitを見るには、そのdatasetを選びます。
meta.hdf5.dataset、meta.hdf5.group、meta.hdf5.file_rowも使えます。
選択方式に該当しないdataset/group名はNULLで、dataset選択ならmeta.hdf5.groupはNULLです。
file_rowは**現在のファイル内**の0基点の行番号で、複数ファイル全体の番号とは異なります。
各オブジェクトのattributesはcatalogにもあります。

attributesは現在の実行でファイルを開いたときに読み、固定します。
同じ準備済み文でも次のExecuteでは新しく開いたファイルの属性を読みます。
dtype、shape、enum宣言の変化で既存スキーマを使えなくなるとSCHEMA_CHANGEDです。再prepareしてください。

標準dimension scaleのDIMENSION_LISTなど、referenceを含む配列・VLEN・compound属性は自動参照しません。
元の型とunsupported、unsupported_type、reasonなどのマーカーをメタデータに保持します。
その属性があるだけで、正常な数値datasetの照会を妨げることはありません。
dataset自体のdtypeに未対応メンバーがある場合は、datasets一覧のNATIVE_SUPPORTがnoです。

通常はmode=dataを使い、他のmodeで構造、値の展開、バイト列を取得します。
rowは**0基点の元行番号**で、WHEREやLIMITとは別です。rowを使う場合はtarget=rowsも明示します。
配列の添字も0から始まります。

columns=envelopeではDATA、_SOURCE、_TARGET、_ROW、_META、_REFSなどを返します。
共通の_TIME_NS、_CLOCKもありますが、数値やattributesから時刻を自動推測しません。
DATAがセル上限を超える場合は参照で再取得できるため、_REFSも確認してください。

メタデータtargetの@read/catalogは元の型定義とreaderの情報、@read/inventoryはtarget一覧、
@read/diagnosticsは説明と診断を返します。これらのdata照会にはcolumns=envelopeを指定します。
内部datasetの一覧はmode=inspect、view=datasetsです。mode=listのREAD target一覧とは区別してください。
複数datasetファイルでは、list/schemaにもdatasetまたはgroup選択が必要です。

### 元のバイトをBINARYで取得する

mode=rawの_CONTENTは文字列でなく**BINARY**です。
クライアントはバイナリとして受け取り、_OFFSET順に結合します。
_LENGTHはチャンク長、_LAST=1は最終チャンク、_TOTAL_SIZEは判明している場合の全体サイズです。
raw.chunk_bytesは1バイト〜1 MiBです。

hdf5_bytesは独立した.h5ファイルではありません。
展開した論理値のバイトなので、dtype、shape、endianに従いクライアントで解釈します。
画像や音声の固定幅数値配列にも使えますが、画像・映像・音声コーデックを自動解釈しません。

compound行全体は元のitemsizeとメンバーoffsetを維持し、パディングは0で再構成します。
ディスクの元パディングではありません。group全体には単一dtypeがなく、hdf5_bytesは使えません。
全体が必要ならcanonical JSON、固定幅バイトが必要なら個別fieldを選んでください。
VLEN文字列・配列・object/region referenceのメモリポインターは公開しません。
高精度数値をnative解釈できなくても、安全な固定幅型ならrawを使える場合があります。
未対応の表現はUNSUPPORTED_FORMATです。

### 参照から再照会する

固定幅バイトを取得できる値には、_REFSのraw_hdf5操作を追加します。小さい値のDATAも維持します。
返されたSQLを実行すると_CONTENTチャンクを取得できます。
発行されたexample_sqlとquery_argsを使うと、選択パスとsource/schema/mapping guardを保てます。
操作一覧はmode=inspect、view=ref_operationsでも確認できます。
参照の発行は任意のHDF5 object referenceの逆参照ではありません。
object/region reference dtypeはメタデータだけを提供し、自動でたどりません。

### 複数ファイルとSQLの組み合わせ

同じ内部選択パスを複数ファイルに適用します。位置引数のファイルはオプションより先に並べます。
sources=a.h5,b.h5も使え、明示source順を維持します。globは準備されたファイル一覧を使います。
結果順を固定するにはSQLのORDER BYを指定してください。
globは単一sourceのパターン展開です。複数の位置引数やsourcesの各項目は実パスで、
`READ('a*.h5', 'b*.h5')` のように一覧内の複数パターンをそれぞれ展開する指定はできません。

union_by_name=trueが既定です。同名で互換性のある列を結合し、ファイルにない列はそのファイルの行でNULLです。
falseなら列数・順序・型が一致する必要があります。同名でも異なるdtypeを任意に変換しません。
互換性のあるendianやenumの混在も元の情報をファイルごとに保持します。
詳細_META.typesのtype_idをcatalog definitionsと対応させると、現在行の元の定義を調べられます。
2番目のファイルだけ宣言が変わってもschema/mapping guardへ反映します。

filename=trueは実際のパスを持つ仮想列を追加します。同名の元フィールドとの衝突はnamesで解消してください。
仮想filenameの返却型はVARCHAR/TEXTだけです。
READはWHERE、集計、GROUP BY、JOIN、CTE、UNION ALLと組み合わせられます。

### エラー処理、権限、上限

on_error=errorが既定です。skipは完全な元行の回復可能なnative変換エラーだけに適用します。
SQL関数・式や別のprojection出力変換のエラーを一括で無視する設定ではありません。
権限、ファイルI/O、圧縮、破損、リソース、キャンセルのエラーは飛ばしません。
回復可能な元変換エラーはrejectsで確認できます。ROWはSQLで二重引用符で囲んでください。

通常の利用者にはdirectory READ権限が必要です。管理者は既存構文で付与・回収します。
WindowsではE:/dataのようなドライブを含むローカルNTFSパスを使います。
ドライブルート自体のgrant、UNC/device、reparse point、junction、symlink、SUBST、ADS、
大文字・小文字を区別するディレクトリーなど、安全に許可できないパスは拒否します。
例の/dataは実際のサーバーパスに置き換え、Windowsの/dataをUnix絶対パスと見なさないでください。

上限以内でも作業・メタデータ予算によって早く拒否される場合があります。
SQL、VLEN、作業バッファーは予算に含めますが、公式HDF5内部heap全体の厳密な文単位hard limitは保証しません。
Attribute VLENの内部一時割り当てには公開DXPL callbackを使えず、コピー後すぐ解放する制限があります。

外部links、VDS、external raw storage、family/multi driver、任意の動的プラグイン、
動作中のSWMRへの依存はサポートしません。
内部hard/soft linkは循環と深さを制限して探索します。
未対応オブジェクトは一覧と診断に残し、正常なdatasetを明示して照会できます。
単位・時刻情報の属性をtimestamp型として自動解釈しません。

## 関連項目

- [構造と列の確認](../../inspect/)
- [構造化された値と元データの抽出](../../extract/)
- [権限と運用](../../operations/)

## 数値配列を返す

compoundの数値配列フィールドと、対応する可変長の数値datasetを読みます。
返却型は `type.payload=DOUBLE[65536]` のように指定します。
入れ子配列や宣言上限を超える入力は、[READの数値リスト変換](../../read-options/#typed-numeric-array)を参照してください。

## DFE · COPY

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

[COPY → HDF5](/ja/dbms/dfe/formats/hdf5/) · [13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

## 時刻列の読み込み

{{< dbms_since "v9.0.0" >}}

現地の予約日時は `LOCAL_TIMESTAMP` で読みます。時差付きの測定値には DATETIME を指定します。

[列の型指定](../../read-options/#file90)

### COPY と READ で精度を確認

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

[形式別の保存型](../../../dfe/types/#file90)
