---
type: docs
title: '12.4.8 MCAP'
weight: 80
toc: true
aliases:
  - /dbms-9.0/dfq/formats/mcap/
---

{{< dbms_since "v9.0.0" >}}

ファイル内のメッセージ、トピック、スキーマ、添付、メタデータを選びます。実習データは/sensorのJSONメッセージ5件で、本文にidとvがあります。

[複数ファイル](../../multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。glob は通常パスでのみ使用できます。
同じトピックのメッセージを列に展開する場合は、ファイル間のフィールド型の互換性を確認します。

## 実習の準備

[実習ファイル一式](/assets/dbms-9.0/dfq/samples.zip)を**DBサーバー**の `/srv/dfq` に展開します。
別の場所を使う場合は、SQLの `/srv/dfq` を実際のサーバーパスに置き換えてください。
接続と権限は[はじめに](../../getting-started/)を参照してください。
各SQLは同じ入力を使い、個別の準備コマンドは不要です。
センサー例はid=1〜5、v=id×10なので、COUNT=5、SUM(id)=15、SUM(v)=150です。
LeRobotの例は、このセンサーファイルとは別のデータです。

## 目的から例を探す

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| トピックを選んで数値フィールドを読む | `format`, `topic` | [例1](#example-1) |
| 本文と記録時刻を取得する | `format`, `topic`, `column.time_ns`, `column.seq` | [例2](#example-2) |
| メッセージのフィールドを選んで投影する | `format`, `topic`, `project.key`, `project.reading`, `type.reading` | [例3](#example-3) |
| メッセージをenvelopeで確認する | `format`, `topic`, `columns`, `target`, `row` | [例4](#example-4) |
| トピック一覧とスキーマを調べる | `format`, `target`, `mode` | [例5](#example-5) |
| 列とSQL型を確認する | `format`, `topic`, `mode`, `view` | [例6](#example-6) |
| 元のpayloadを小さなチャンクで読む | `format`, `topic`, `target`, `row`, `mode`, `raw.representation`, `raw.chunk_bytes` | [例7](#example-7) |
| トピックのメッセージ数を調べる | `topic`, `COUNT(*)` | [集計例](#count-messages) |
| バイト配列を1値で読む | `project.d=data`, `type.d=BINARY` | [4バイトの例](#byte-sequence) |
| JPEG と PNG を保存 | `target=attachments` または `topic` | [画像の実習](#mcap-images) |

## ファイルと照会対象

```text
sensor.mcap
 └─ channel: /sensor
     ├─ message 0: sequence=0, log_time=1000000000 → {id:1,v:10}
     ├─ message 1: sequence=1, log_time=1000000001 → {id:2,v:20}
     └─ ... 5 messages

 topic=/sensor                  → native id/v
 target=messages + row=0         → 先頭メッセージ
 raw.representation=message_bytes → 先頭メッセージの元payload
 mode=raw (stored)              → MCAPファイル自体
```

## フォーマットの全オプション

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `topic` | 未指定 | 後述の文字列・型の規則を参照 | 大文字・小文字を区別する正確なMCAPトピック名。 |
| `decode` | 未指定 | none,auto | 明示的なメッセージ解釈方針。省略時の自動native照会とは異なります。  · [省略と指定の違い](#count-decode) |
| `sensor` | 未指定 | points,pixels,joints | 解釈済みのpoints/pixels/joints配列を選びます。 |
| `names` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY | 列ごとのSQL型。*には対象の列名を指定します。  [バイト配列を読む](#byte-sequence) |
| `filename` | false | true / false | 出所のファイル名列を追加します。 |
| `union_by_name` | true | true / false | 複数入力の列の結合方針。リーダーごとの制約を参照してください。 |
| `on_error` | error | error | errorのみ対応。エラーを無視して続行する指定はできません。 |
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

トピック名は大文字・小文字を区別して完全一致させます。topicを選びdecodeを省略すると、解釈可能な本文をnativeフィールドで返します。decode=autoを明示する場合は、共通メッセージ行の形式になります。message_bytesはメッセージのpayload、payload_bytesはスキーマと添付の元データです。parallel=trueはサポートしません。

## オプションを組み合わせた例

<a id="example-1"></a>

### 1. トピックを選んで数値フィールドを読む

選択したJSONメッセージの本文をnative列として解釈します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/mcap/01.sql)

<a id="example-2"></a>

### 2. 本文と記録時刻を取得する

記録時刻と本文内の時刻は別の情報です。

```sql
SELECT id,v,time_ns,seq
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'column.time_ns=meta.mcap.log_time',
 'column.seq=meta.mcap.sequence') ORDER BY id LIMIT 3;
```

返却列： `id`, `v`, `time_ns`, `seq`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | v | time_ns | seq |
| --- | --- | --- | --- |
| 1 | 10 | 1000000000 | 0 |
| 2 | 20 | 1000000001 | 1 |
| 3 | 30 | 1000000002 | 2 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/mcap/02.sql)

<a id="example-3"></a>

### 3. メッセージのフィールドを選んで投影する

選択トピックの解釈可能なフィールドだけを投影します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'project.key=id',
 'project.reading=v',
 'type.reading=DOUBLE') ORDER BY key LIMIT 3;
```

返却列： `key`, `reading`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | reading |
| --- | --- |
| 1 | 10.0 |
| 2 | 20.0 |
| 3 | 30.0 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/mcap/03.sql)

<a id="example-4"></a>

### 4. メッセージをenvelopeで確認する

本文の論理構造を1行ずつ確認します。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'columns=envelope',
 'target=messages',
 'row=0') ;
```

返却列： `DATA`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| DATA |
| --- |
| {"id":1,"v":10} |

[SQLをダウンロード](/assets/dbms-9.0/dfq/mcap/04.sql)

<a id="example-5"></a>

### 5. トピック一覧とスキーマを調べる

メッセージ本文ではなく、ファイルのトピック一覧を読みます。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'target=topics',
 'mode=data') ;
```

返却列： `SOURCE`, `CHANNEL_ID`, `TOPIC`, `SCHEMA_ID`, `SCHEMA_NAME`, `MESSAGE_ENCODING`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| SOURCE | CHANNEL_ID | TOPIC | SCHEMA_ID | SCHEMA_NAME | MESSAGE_ENCODING |
| --- | --- | --- | --- | --- | --- |
| /srv/dfq/sensor.mcap | 1 | /sensor | 1 | Sensor | json |

[SQLをダウンロード](/assets/dbms-9.0/dfq/mcap/05.sql)

<a id="example-6"></a>

### 6. 列とSQL型を確認する

トピックの選択に応じた返却列を確認します。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

返却列： `COLUMN_NAME`, `SQL_TYPE`. 返却行数： 2.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

[SQLをダウンロード](/assets/dbms-9.0/dfq/mcap/06.sql)

<a id="example-7"></a>

### 7. 元のpayloadを小さなチャンクで読む

JSON表現ではなく、元のメッセージpayloadのバイトです。_OFFSET順に結合します。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'target=messages',
 'row=0',
 'mode=raw',
 'raw.representation=message_bytes',
 'raw.chunk_bytes=16') ;
```

返却列： `_SOURCE`, `_TARGET`, `_ROW`, `_FIELD`, `_OFFSET`, `_LENGTH`, `_TOTAL_SIZE`, `_LAST`, `_CONTENT`, `_META`. 返却行数： 2.

[SQLをダウンロード](/assets/dbms-9.0/dfq/mcap/07.sql)

## エラーと対処

### 未対応のオプションを指定した場合

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap',
 'format=mcap',
 'unknown_option=true');
```

想定するエラー： `INVALID_OPTION`. 未登録のオプションは無視せず、INVALID_OPTIONで拒否します。オプション表の名前を使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/mcap/08.sql)

### 形式や選択条件に誤りがある場合

```sql
SELECT *
FROM READ('/srv/dfq/bad.mcap',
 'format=mcap');
```

想定するエラー： `CORRUPT_DATA`. 破損したファイルは正常な空結果とは扱いません。元の形式とファイル内容を確認してください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/mcap/09.sql)


## 型・構造・表現の詳細規則

MCAPは複数トピックのメッセージを格納する記録ファイルです。
最初に基本一覧で内容を調べ、トピック名を確認してから対象を選ぶと、フィールドをSQL列として取得できます。
基本一覧は本文を解釈せず、topic=だけの照会は対応する本文をフィールド列へ展開します。
トピック名と列名は実際のファイルに合わせて指定してください。

### まずファイル内のメッセージを確認する

オプションなしでは**メッセージ1件が1行**です。
本文を解釈せず、トピック、時刻、型、元データの取得参照を返します。
複数トピックやデコーダーのない型が混在してもファイルを探索できます。
形式は内容から判別し、必要ならformat=mcapで固定します。
profile=mcap.standard@1も形式だけを固定し、トピックやメッセージスキーマは固定しません。

出力は記録順です。LOG_TIMEが増加順とは限りません。
時刻順が必要ならORDER BY LOG_TIMEを指定してください。
複数ファイルも要求source順で読み、自動で時刻順にマージしません。

基本照会のDATAはNULLで、状態はNOT_DECODEDです。
これは元のメッセージ値がNULLという意味ではありません。_REFSから元payloadを取得できます。
メッセージの直列化payloadと、MCAPファイル全体の元バイトも区別してください。

### トピックを選び、フィールドを列で読む

先にtopicsで名前を確認します。topic=だけを指定すると、対応するメッセージの最上位フィールドがSQL列になります。
元のスキーマに応じて、例えばint32のidはINTEGER、int64のvalueはLONGです。
文字列はTEXT、入れ子のオブジェクトと配列は正規JSONを格納したTEXTになります。
SQL型はprepare時に固定し、最初の行が小さいからJSONにして後からTEXTへ変えることはありません。
TEXTの上限はUTF-8で64 MiBです。

トピック名は完全一致です。/joint_statesとjoint_statesは別名で、
io_teleop/joint_statesのように先頭に/がない公開データもあります。
names=で全列の別名を付ける場合は、元の列順で同じ個数を指定します。

同じトピックに非互換のスキーマが混在すると、native照会はSCHEMA_CHANGEDです。
同名フィールドでも配列長や入れ子型が違えば、非互換になることがあります。
コメント、既定値、型名の別名だけの違いは、実際の型構造で比較します。

### 大きな画像から小さいフィールドだけを読む

大きなバイト配列も既定のTEXTでは正規JSONで表しますが、数値配列にすると元バイトより大きくなります。
projectで必要なフィールドだけを選ぶと、出力と作業メモリを減らせます。
64 MiBを超える値は元バイトまたはcanonicalのチャンクで取得してください。

文字列列がTEXTの場合、MINなどVARCHARを要求する既存関数には、実値に十分な長さのVARCHARへ変換して渡します。
例えばformatが常にjpegなら、その4文字を保持できる長さを指定します。
CompressedImageのformatと圧縮画像バイトは取得できますが、JPEG/PNGの画素デコードはサポートしません。

### 共通一覧に解釈結果を含める

decode=autoは対応メッセージを解釈しつつ、基本の共通列を維持します。
topic=/sensorと併用すれば、そのトピックだけを共通列で返します。
未対応メッセージや不正な本文も、基本一覧と元バイトの取得を妨げません。
decode=autoはメッセージごとの状態と理由を返します。
一方、nativeフィールド照会や明示したセンサー解釈が失敗した場合はエラーです。
コンテナー構造、CRC、I/O、メモリ、キャンセルのエラーはメッセージ状態に隠しません。

共通列のMCAP情報は_META.mcapです。
columns=envelopeの共通READ形式では、同じ拡張情報が_META.extensions.mcapにあります。

### DATAとnative列のSQL型

TEXTで返しても、元の論理kind、source type、配列shapeは保ちます。
配列をTEXTで取得したために_META.typesの型が文字列へ変わることはありません。
SQL JSON型が必要ならtype.フィールド=JSONを明示してください。
projectで別名を付けた列は、project.payload=obj、type.payload=JSONのように別名へ指定します。
type.*は自動選択より優先します。
論理DATAの明示型はTEXTまたはJSONで、上限はJSONが32,768、TEXTが67,108,864バイトです。
実際の型と列サイズはmode=inspect、view=columnsで確認できます。

### TEXT内のJSONを取り出す

TEXTのオブジェクトと配列には、JSON_EXTRACT、JSON_EXTRACT_STRING、JSON_EXTRACT_TEXT、
JSON_EXTRACT_INTEGER、JSON_EXTRACT_DOUBLEを使えます。
JSON_EXTRACT_TEXTはJSON文字列から引用符を除いた内容、オブジェクトと配列からは直列化JSONを返します。
例えば配列なら `[1,2,true]` をTEXTで取得します。
不正JSONと存在しないパスはエラーです。JSON_EXTRACT_STRINGは従来どおり、存在しないパスではNULLです。
文字列関数の出力上限超過はエラーで、自動参照には切り替わりません。

既存の2つのVARCHAR返却関数の上限は、TEXT入力でも増えません。
INTEGER/DOUBLEも既存の数値変換範囲を使い、READが保持した大整数をすべてのJSON数値関数で
正確に抽出できるように範囲を拡張するものではありません。

### NULL、空値、内部NULを区別する

nodesはオブジェクトと配列のDATAを省略し、子ノードを別に返します。
他のmodeでのオブジェクト・配列表現を、nodesのコンテナー行へそのまま当てはめないでください。
明示JSONの既存NULL規則は維持します。
共通messages DATAのJSON nullはSQL NULL、envelope/elements/nodesのスカラーJSON nullはnullのJSONバイトです。

JSON_EXTRACT_TEXTはJSON文字列内のNULも長さに含めて保持します。
例えばa、NUL、bは3バイトです。既存JSON_EXTRACTとJSON_EXTRACT_STRINGの文字列処理では、
同じ値からNUL前の1バイトを返します。
MCAP文字列を直接native TEXTとして読む場合の内部NULエラー規則は変わりません。
CLI/JDBCなどでもNULを含む値は返却長を使って扱ってください。
TEXT入力対応は上の5関数で、他のJSON関数すべてへの拡張ではありません。

文字列の数値変換も既存規則です。例えばJSON_EXTRACT_DOUBLEはbadを0.0に変換し、
指数範囲エラーでNULLになる場合もあるため、数値文字列の妥当性検査には使わないでください。

### スキーマ、添付、メタデータを調べる

- topicsはチャネルごと、schemasはschema IDごとに1行です。Summaryに同じ定義があっても重複出力しません。
- スキーマDATAは表せるUTF-8原文をJSON文字列で返します。バイナリや大きな原文は参照で取得します。
- 添付は説明とサイズを返し、内容は元のpayloadで取得します。
- Metadataは元レコードのkey/valueごとに行を返します。

ファイルのDESCはオプションなしの共通列を説明します。
特定トピックの型はtopic選択とinspect/columnsで確認してください。
mode=schemaのDETAILSはREADが作る固定JSON列です。
type.details=jsonはその列の型指定ではなく元データのdetails列を探すため、存在しなければ
`MCAP type.* names an absent output column` エラーです。DETAILS照会にtypeは付けないでください。

topic省略時は共通メッセージ列のスキーマです。
フィールド定義がSQL JSONセル上限を超えると、DETAILSのtype.locatorに全定義の取得参照を返します。
locatorのraw_canonical再照会SQLで読めます。列名とSQL型だけならinspect/columnsが簡単です。

### 入れ子のフィールドとセンサー配列

row=は選択したtarget/topic結果内の**0基点のメッセージ番号**です。
MCAPのSEQUENCEやタイムスタンプとは異なり、複数ファイルでは選択結果全体の番号です。
field=にはREAD共通のSQL形式のパスを指定します。
配列の大きさはrowを指定してdimensionsで調べます。空配列はextent=0の軸、スカラーは軸なしです。

_META.typesは元のフィールドパスを使い、SQL別名を付けても変えません。
幅広いオブジェクトのフィールド注釈が作業上限を超える場合は、全体の注釈にまとめ、
_META.extensions.mcap.type_coverageへroot_only_size_limitを記録します。
明示的に選択した配列のshapeは、この省略とは別に提供します。

格納配列を点、画素、関節のオブジェクトに解釈するにはsensor=を指定します。
decode=auto、target=messages、明示row=が必要です。
PointCloud2は元のfieldsの名前、offset、datatype、countとpoint/rowの間隔を使い、
x/y/zが必ず存在するとは仮定しません。保存パディングを点の属性として読みません。
Imageは行優先で、複数チャネルは元のencoding順です。
JointStateの空の選択配列は関節ごとの値でNULLとなり、メタデータに元の配列が空だった情報を残します。
例えばleft/rightにposition=0.5/1.0がありvelocity/effortが空なら、この区別を確認できます。

画素解釈はmono8、mono16、rgb8、bgr8、rgba8、bgra8、16UC1、32FC1に対応します。
それ以外のencodingでもメッセージのフィールドと元dataは保持します。

### 元バイトと大きな値をチャンクで読む

例えば20バイトのpayloadを7バイト単位で読むと、7、7、6に分かれます。
_OFFSETは**返すバイト列内**の位置で、圧縮MCAP内の物理位置ではありません。
本文を解釈できなくても元バイトは取得できます。
message_bytesはメッセージ全体のpayloadであり、任意の子fieldの直列化バイトを抽出する指定ではありません。

既定TEXTの上限は64 MiB、明示JSONは32 KiBです。
native/projectがTEXT上限を超えるとLIMIT_EXCEEDED、明示JSONの上限超過もエラーです。
共通・論理DATAは既存の参照経路を使います。さらに大きい値はチャンク取得を使ってください。
NaN/InfinityはJSON数値にできないため、canonical変換はエラーとなり、元メッセージバイトが代替になります。
元バイトのパディングとIEEEビットは維持します。

### 同じ元データを再照会し、strongで固定する

READ_SQLはそのまま実行できるSQLです。READ_TOKENが発行された場合は、返された実際のトークンで再照会します。
_REFSにも引数とexample SQLがあります。
元メッセージはraw_message、スキーマ・添付の原文はraw_payload、canonical JSONはraw_canonicalです。
参照はsource集合、topic、target、row、field、表現、明示型、mapping/source guardを保ちます。

自動TEXT方針もmapping fingerprintに含めます。
以前のJSON既定方針のトークンやsource.expected_mappingと現在の方針が異なるとMAPPING_CHANGEDです。
古いmappingを受け入れて出力型だけを暗黙に変えません。
現在の環境で参照を再発行し、JSONが必要ならtype.フィールド=JSONを明示してください。

source.consistency=strongは選択source集合のスナップショットを使います。
開いている実行の残りの行と同じ実行内の再走査は、固定済みのスナップショットを読みます。
次回実行と発行済み参照の再照会は、元の選択ファイルの変更・削除を検査します。
globへ後から増えたファイルを既存prepared/refの集合に混ぜません。新規の独立READなら含められます。

### 対応範囲と上限

64 MiBは1セルの表現上限で、問い合わせメモリ予算とは別です。
入力、解析DOM、直列化バッファー、他の列もMAX_QPX_MEMを使うため、上限以内でも予算不足になる場合があります。
予算、I/O、キャンセルのエラーを参照行として隠しません。
大きな値にはセッション予算を明示できますが、例えば512 MiBを指定しても、すべてのファイル・問い合わせで十分とは限りません。

ROS2整数はnative型のNULL予約値に当たる場合があります。
INT64最小値−9223372036854775808はLONG、UINT64最大値18446744073709551615はULONGのNULL予約値です。
元の値を黙ってNULLにせずエラーにします。
通常のint64/uint64はLONG/ULONG、予約値も含む全範囲が必要なら `type.列=DECIMAL(20,0)` を指定してください。
時刻メタデータは最初からDECIMAL(20,0)で返し、uint64全範囲を保持します。
内部NUL、大きなJSON、非有限実数などnativeに制約がある値は、元データとenvelope経路を使ってください。

## 数値配列を返す

解釈したメッセージから、対応する固定長・可変長の数値配列フィールドを選びます。
返却型は `type.payload=DOUBLE[65536]` のように指定します。
入れ子配列や宣言上限を超える入力は、[READの数値リスト変換](../../read-options/#typed-numeric-array)を参照してください。


### ROS 2 のバイト配列を読む {#byte-sequence}

[実習ファイル](/assets/dbms-9.0/dfq/frame.zip)を DB サーバーの `/tmp` に展開します。トピック `/frame` の `data` は `uint8[]` です。先頭のメッセージは4バイト、残り200件は各4,000バイトです。配置先に応じてパスを変更します。

件数だけが必要な場合は[トピック別の集計](#count-messages)を参照してください。両方の例は同じ `frame.mcap` を使います。

| `type.d` | 先頭の結果 |
|---|---|
| 省略 | TEXT の JSON 数値リスト `[255,216,255,224]` |
| `BINARY`、`VARBINARY` | 4 バイト。machsql の表示は `FFD8FFE0` |
| `DOUBLE[16]` | 上限16、実長4の数値 ARRAY |

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data') LIMIT 1;
```

`project.d=data` で `data` を選び、`type.d=BINARY` で行ごとに1つの BINARY 値を返します。先頭の4バイトは JPEG
の先頭を模したテスト値です。完全な画像は[画像の実習](#mcap-images)を使います。

```sql
SELECT d
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=BINARY'
)
LIMIT 1;

SELECT LENGTH(d) AS bytes, TO_HEX(d) AS hex_value
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=VARBINARY'
)
LIMIT 1;

SELECT COUNT(*) AS cnt, MIN(LENGTH(d)) AS min_bytes,
       MAX(LENGTH(d)) AS max_bytes, SUM(LENGTH(d)) AS total_bytes
FROM READ(
    '/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=BINARY'
);
```

`LENGTH` は 4、`TO_HEX` は `FFD8FFE0` を返します。全メッセージの集計結果は次のとおりです。

| cnt | min_bytes | max_bytes | total_bytes |
|---:|---:|---:|---:|
| 201 | 4 | 4000 | 800004 |

ROS 2 CDR の `uint8[]`、`byte[]`、固定配列、スカラー、入れ子レコードは元のバイト順を保ちます。フィールド直前のアラインメント、外側の長さ接頭辞、単一文字列の終端 NUL
は除きます。複合値内部のパディングとバイト配列末尾の 0 は保持します。

JSON メッセージは [JSON の規則](../json/#field-bytes)に従います。スキーマと添付の `DATA` は保存された内容です。メッセージ全体は
[RAW](../../extract/#binary-or-raw) で取得します。

### 可変長 ARRAY を受信できない場合 {#array-client}

`LIMIT 1` で先頭だけを確認します。全件を読むには最長の入力に合わせ上限を4,000以上にします。

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

machsql で成功してもドライバーが可変長の結果を扱えない場合は失敗します。先頭の要素だけが必要ならサーバー側で取り出します。結果は 255 です。

```sql
SELECT ARRAY_AT(d, 0) AS first_byte FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

対象の全行が4要素のときだけ次の変換を使います。先頭は `[255,216,255,224]` です。長さが異なるファイル全体には適用しないでください。

```sql
SELECT CAST(d AS DOUBLE[4]) AS four_bytes FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

[クライアントの確認](../../clients/#variable-array) · [読み取り統計](../../operations/#source-bytes)

## トピックのメッセージ数を調べる {#count-messages}

Machbase 9.0 Standard Edition でトピックのメッセージ数だけを調べるには、`decode` を省略して `COUNT(*)` を使います。

[MCAP 集計用サンプル](/assets/dbms-9.0/dfq/mcap-count/samples.zip) ·
[01-count.sql](/assets/dbms-9.0/dfq/mcap-count/01-count.sql) ·
[02-decode.sql](/assets/dbms-9.0/dfq/mcap-count/02-decode.sql) ·
[03-filter.sql](/assets/dbms-9.0/dfq/mcap-count/03-filter.sql)

DB サーバーの空の `/srv/dfq/mcap-count` に展開します。[バイト配列の例](#byte-sequence)と同じ `frame.mcap` を使います。すでに `/tmp`
に展開した場合はこのファイルのパスだけを `/tmp/frame.mcap` に変更します。

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);
```

結果は **201** です。`/frame` の最初のメッセージには4バイト、残りの200件には各4,000バイトの ROS 2 `uint8[]` 配列があります。

このように1トピックの件数だけを集計する場合、CDR 配列の長さと範囲を確認し、使用しない配列の TEXT 変換を省略できます。TEXT の上限内に収まると判断できない場合は実際に変換して確認します。

### 全行と値のある行を数え分ける

```sql
SELECT COUNT(data) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);

SELECT COUNT(*) AS messages, COUNT(reading) AS non_null
FROM READ(
    '/srv/dfq/mcap-count/nullable.mcap', 'format=mcap', 'topic=/sensor'
);
```

`COUNT(data)` は `data` が NULL の行を除きます。`frame.mcap` は全行に値があるため結果は 201 です。`nullable.mcap` の `reading`
は順に 10、NULL、30 です。

| messages | non_null |
|---:|---:|
| 3 | 2 |

### メッセージのフィールド長で絞り込む

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
)
WHERE LENGTH(data) > 100;

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.payload=data', 'type.payload=BINARY'
)
WHERE LENGTH(payload) > 100;
```

どちらも 200 件です。最初の文は JSON 数値リストを表す TEXT の長さ、次の文は `data` 配列の実際のバイト数を調べます。入力によっては件数が異なります。

`COUNT(data)` や本文の条件には値の確認が必要です。`WHERE`、`JOIN`、`GROUP BY`、ソートを含む場合は単独の `COUNT(*)` と同じ最適化の対象外です。NULL
以外の BINARY 値を数えるには `COUNT(LENGTH(payload))` を使います。

### デコード方法を選ぶ {#count-decode}

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=auto'
);

SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame',
    'decode=none'
);
```

| 設定 | 用途 | 件数 |
|---|---|---:|
| 省略 | 件数の確認、対応する本文のフィールド照会 | 201 |
| `decode=auto` | 共通メッセージ列とデコード状態の確認 | 201 |
| `decode=none` | 本文をデコードせず共通情報を照会 | 201 |

設定によって返す列と検出するエラーが変わります。[破損した本文の例](../../troubleshooting/#mcap-decode-errors) ·
[読み取り統計](../../operations/#source-bytes) · [複数トピックの集計](../../analysis-load/#mcap-topic-counts)

## MCAP から JPEG と PNG を取り出す {#mcap-images}

[バイナリ実習](../../#binary-lab)の `robot.mcap` は同じ JPEG と PNG を添付とカメラトピックの両方に格納しています。まず画像の保存場所を確認します。

```text
robot.mcap
├── attachments
│   ├── front.jpg
│   └── rear.png
└── /camera/image/compressed
    └── sensor_msgs/msg/CompressedImage
        ├── header
        ├── format
        └── data  →  project.image=data, type.image=BINARY
```

実習用の元ファイル · [front.jpg](/assets/dbms-9.0/dfq/binary/samples/front.jpg) ·
[rear.png](/assets/dbms-9.0/dfq/binary/samples/rear.png)

### 添付ファイルを名前で探す

```sql
SELECT NAME, MEDIA_TYPE, SIZE, LOG_TIME, CREATE_TIME
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments'
)
ORDER BY LOG_TIME;
```

| NAME | MEDIA_TYPE | SIZE |
|---|---|---:|
| front.jpg | image/jpeg | 10016 |
| rear.png | image/png | 2672 |

`SIZE` はバイト数です。`LOG_TIME` は記録時刻、`CREATE_TIME` は作成時刻で単位はナノ秒です。同名の場合は `WHERE` に
`AND LOG_TIME = 1700000000000000000` など記録時刻を追加します。

```sql
SELECT DATA
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments',
    'type.DATA=BINARY'
)
WHERE NAME = 'front.jpg'
LIMIT 1;
```

### カメラトピックから1枚読む

添付がなくてもトピックに画像がある場合があります。`SCHEMA_NAME` が `sensor_msgs/msg/CompressedImage` の行で `TOPIC` を確認します。

```sql
SELECT TOPIC, SCHEMA_NAME, MESSAGE_ENCODING
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=topics'
);

SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

先頭の `data` は CDR ヘッダーと配列長を除く JPEG 10,016 バイト、2番目は PNG 2,672
バイトです。[Python で保存](../../clients/#save-images) · [BINARY 列に格納](../../analysis-load/#camera-binary)

## トピック別にメッセージ間隔を求める {#topic-gap}

[TEXT の実習](../../analysis-load/#topic-files)の `topics.mcap` は `/motor/left` と `/motor/right`
を交互に記録しています。`TOPIC` を TEXT とし、トピックごとに直前の記録時刻を求めます。例のナノ秒時刻は LONG の範囲内で、トピック内で重複しません。

Machbase 9.0 Standard Edition では同じトピックの直前の時刻を直接引けます。両方の時刻を LONG に変換しナノ秒で計算します。

```sql
SELECT topic, CAST(log_time AS LONG) AS ts,
       CAST(log_time AS LONG) - LAG(CAST(log_time AS LONG), 1) OVER (
           PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
       ) AS gap_ns
FROM READ('/srv/dfq/text-partition/topics.mcap',
          'format=mcap', 'target=messages')
ORDER BY ts;
```

[11-files.sql](/assets/dbms-9.0/time-series-sql/window-expression/11-files.sql)

次のサブクエリーでも同じ結果になります。結果表は両方に共通です。

```sql
SELECT topic, ts, ts - prev_ts AS gap_ns
FROM (
    SELECT topic, CAST(log_time AS LONG) AS ts,
           LAG(CAST(log_time AS LONG), 1) OVER (
               PARTITION BY CAST(topic AS TEXT) ORDER BY CAST(log_time AS LONG)
           ) AS prev_ts
    FROM READ('/srv/dfq/text-partition/topics.mcap',
              'format=mcap', 'target=messages')
) Q
ORDER BY ts;
```

| topic | ts | gap_ns |
|---|---:|---:|
| /motor/left | 1700000000000000000 | NULL |
| /motor/right | 1700000000001000000 | NULL |
| /motor/left | 1700000000005000000 | 5000000 |
| /motor/right | 1700000000009000000 | 8000000 |

左モーターは 5 ミリ秒間隔、右は 8 ミリ秒間隔です。各トピックの先頭には直前のメッセージがありません。

[07-dfq.sql](/assets/dbms-9.0/time-series-sql/text-partition/07-dfq.sql)

## 関連項目

- [構造と列の確認](../../inspect/)
- [構造化された値と元データの抽出](../../extract/)
- [権限と運用](../../operations/)
