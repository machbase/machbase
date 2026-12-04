---
type: docs
title: '12.4.5 PARQUET'
weight: 50
toc: true
---

宣言された列の型と入れ子のSTRUCT/LISTを保って照会します。実習データはid、v、label、day、pose、itemsの6フィールド、5行です。

## 実習の準備

[実習ファイル一式](/assets/dbms-8.9/dfq/samples.zip)を**DBサーバー**の `/srv/dfq` に展開します。
別の場所を使う場合は、SQLの `/srv/dfq` を実際のサーバーパスに置き換えてください。
接続と権限は[はじめに](../../getting-started/)を参照してください。
各SQLは同じ入力を使い、個別の準備コマンドは不要です。
センサー例はid=1〜5、v=id×10なので、COUNT=5、SUM(id)=15、SUM(v)=150です。
LeRobotの例は、このセンサーファイルとは別のデータです。

## 目的から例を探す

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| 元の宣言型で集計する | `format`, `parallel` | [例1](#example-1) |
| 入れ子のスカラーを投影する | `format`, `project.key`, `project.x`, `project.first` | [例2](#example-2) |
| 出所ファイルと数値の返却型を指定する | `format`, `filename`, `type.id` | [例3](#example-3) |
| 同じスキーマの複数ファイルを読む | `format`, `sources`, `parallel` | [例4](#example-4) |
| 親のNULLと入れ子構造を保つ | `format`, `columns`, `target`, `row`, `field` | [例5](#example-5) |
| 実際の返却列と型を確認する | `format`, `mode`, `view` | [例6](#example-6) |
| 配列要素を展開する | `format`, `mode`, `target`, `row`, `field` | [例7](#example-7) |

## フォーマットの全オプション

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `sources` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 順序付きのファイル一覧。位置引数やsourceと併用できません。 |
| `names` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,BINARY,VARBINARY | 列ごとのSQL型。*には対象の列名を指定します。 |
| `filename` | false | true / false | 出所のファイル名列を追加します。 |
| `parallel` | auto | auto,false | 実行方針。有効な組み合わせを確認してください。 |
| `on_error` | error | error | errorのみ対応。エラー行のスキップはできません。 |
| `union_by_name` | false | falseのみ対応 | 複数入力の列の結合方針。リーダーごとの制約を参照してください。 |

mode、columns、target、row、field、project、column、source、rawには
[READ共通オプション](../../read-options/)も適用します。
上の表の値一覧は入力形式です。以下の制約で制限される値は、そのリーダーでは実行できません。
特にparallelの値が登録されていても、実際の並列実行を保証するわけではありません。
viewごとの詳細はinspectのoptions/capabilitiesも確認してください。

## 優先順位と有効な組み合わせ

- parallelはautoとfalseだけを受け付け、どちらも同期実行します。
- union_by_name=trueとon_error=skipはサポートしません。
- 複数ファイルは列名、順序、論理型、nullable、意味に関わるメタデータがすべて一致する必要があります。
- 存在しない入れ子フィールドはエラーです。親がNULLの場合、宣言済みの子はSQL NULLです。

## オプションを組み合わせた例

<a id="example-1"></a>

### 1. 元の宣言型で集計する

ファイルの宣言スキーマと内部圧縮を使います。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'parallel=false') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQLをダウンロード](/assets/dbms-8.9/dfq/parquet/01.sql)

<a id="example-2"></a>

### 2. 入れ子のスカラーを投影する

宣言されたSTRUCTとLISTからフィールドを選びます。

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]') ORDER BY key LIMIT 3;
```

返却列： `key`, `x`, `first`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

[SQLをダウンロード](/assets/dbms-8.9/dfq/parquet/02.sql)

<a id="example-3"></a>

### 3. 出所ファイルと数値の返却型を指定する

仮想filename列と元の列の名前が衝突しないようにしてください。

```sql
SELECT id,v,filename
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'filename=true',
 'type.id=LONG') LIMIT 3;
```

返却列： `id`, `v`, `filename`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| id | v | filename |
| --- | --- | --- |
| 1 | 10 | /srv/dfq/sensor.parquet |
| 2 | 20 | /srv/dfq/sensor.parquet |
| 3 | 30 | /srv/dfq/sensor.parquet |

[SQLをダウンロード](/assets/dbms-8.9/dfq/parquet/03.sql)

<a id="example-4"></a>

### 4. 同じスキーマの複数ファイルを読む

列名、順序、型、nullable、意味に関わるメタデータが一致している必要があります。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=parquet', 'sources=/srv/dfq/part-1.parquet,/srv/dfq/part-2.parquet',
 'parallel=false') ;
```

返却列： `N`, `TOTAL`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N | TOTAL |
| --- | --- |
| 10 | 300 |

[SQLをダウンロード](/assets/dbms-8.9/dfq/parquet/04.sql)

<a id="example-5"></a>

### 5. 親のNULLと入れ子構造を保つ

選択したオブジェクト構造をDATAとして読みます。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

返却列： `DATA`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| DATA |
| --- |
| {"x":0.5} |

[SQLをダウンロード](/assets/dbms-8.9/dfq/parquet/05.sql)

<a id="example-6"></a>

### 6. 実際の返却列と型を確認する

外側SELECTの式ではなく、READ自体の結果スキーマを確認します。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

返却列： `COLUMN_NAME`, `SQL_TYPE`. 返却行数： 6.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |
| label | TEXT |

[SQLをダウンロード](/assets/dbms-8.9/dfq/parquet/06.sql)

<a id="example-7"></a>

### 7. 配列要素を展開する

選択した親行の配列を展開します。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

返却列： `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. 返却行数： 2.

[SQLをダウンロード](/assets/dbms-8.9/dfq/parquet/07.sql)

## エラーと対処

### 未対応のオプションを指定した場合

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet',
 'format=parquet',
 'unknown_option=true');
```

想定するエラー： `INVALID_OPTION`. 未登録のオプションは無視せず、INVALID_OPTIONで拒否します。オプション表の名前を使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-8.9/dfq/parquet/08.sql)

### 形式や選択条件に誤りがある場合

```sql
SELECT *
FROM READ('/srv/dfq/bad.parquet',
 'format=parquet');
```

想定するエラー： `CORRUPT_DATA`. 破損したファイルは正常な空結果とは扱いません。元の形式とファイル内容を確認してください。

[エラー例のSQLをダウンロード](/assets/dbms-8.9/dfq/parquet/09.sql)


## 型・構造・表現の詳細規則

### 元の型とSQL返却型

| Parquet/Arrowの保存型 | 既定のnative SQL返却型 | envelopeの正規値 |
|---|---|---|
| BOOLEAN | INTEGER 0/1 | JSON boolean |
| 符号付き8/16、32、64ビット整数 | SHORT、INTEGER、LONG | 正確な10進文字列 |
| 符号なし8/16、32、64ビット整数 | USHORT、UINTEGER、ULONG | 正確な10進文字列 |
| FLOAT16/FLOAT32、FLOAT64 | FLOAT、DOUBLE | 有限値はJSON数値。非有限値はNaN、Infinity、-Infinityの文字列 |
| STRING | VARCHAR | UTF-8文字列 |
| BINARY、FIXED_LEN_BYTE_ARRAY | BINARY | base64文字列 |
| DECIMAL | 対応精度範囲のDECIMAL | scaleを保つ正確な10進文字列 |
| DATE | DATETIME | 元の単位の正確なtick文字列 |
| TIMESTAMP、INT96 | DATETIME | 元の単位の正確なtick文字列 |
| TIME | 午前0時からのナノ秒LONG | 元の単位の正確なtick文字列 |
| STRUCT | JSON | オブジェクト |
| LIST | JSON | 配列 |
| MAP | JSON | `[{"key":...,"value":...},...]` のentry配列 |

SQLテーブル関数READ()でサーバーのParquetファイルを照会します。
既定の論理対象はrows、データの既定の返却形式はnative SQL列です。

format=parquetで明示するほか、ファイル内容からの自動判別もできます。拡張子が異なっても内容を調べます。
自動判別は先頭のPAR1やPAREだけでなくfooter magicと長さも検査します。
そのため、偶然同じ文字列で始まる正常なCSVをParquetとして扱いません。

ローカルパスはサーバー上で解決され、SYS以外の利用者にはディレクトリの読み取り権限が必要です。Parquetの書き込み、暗号化Parquet、Arrow IPC、Feather入力はサポートしていません。

list、schema、inspectはREAD共通の結果スキーマと診断形式を使います。
parquet.standard@1プロファイルを明示することもできます。
元の型、nullable、precision、scale、時間単位、timezoneは型定義とメタデータに保持します。

- dictionaryは保存された値の型で読みます。
- 未知の拡張型は、対応できるstorage typeで読み、元のextension metadataを保持します。
- そのstorage typeも安全に表現できなければエラーです。

構造は元のまま保ちます。

- MAPをオブジェクトに変えず、キーの元の型、entry順、重複キーを維持します。
- 入れ子フィールドを自動で平坦化せず、元の名前と大文字・小文字を保ちます。

SQL名が長すぎる場合や、大文字・小文字を無視した比較で名前が衝突する場合は、native照会を拒否します。
names=で名前を変更するか、envelopeを使ってください。
SQL NULLは、空文字列、空BINARY、空LIST、空MAPと区別します。

native FLOAT/DOUBLEはNaN、無限大、負の0を保持します。
ただし、DBのNULL予約ビットパターンや範囲外の値は拒否します。
整数のNULL予約値も正常値として暗黙に返しません。

native DATE/TIMESTAMPは他のREADと同じ時刻方針です。
0以上でSQLのナノ秒範囲内である必要があります。
負のepochや単位変換のオーバーフローはNATIVE_VALUE_UNREPRESENTABLEです。
元のtickが必要ならenvelopeを使ってください。
TIMEは0〜86,399,999,999,999ナノ秒のLONGです。元のtime型と単位は別途保持します。

DECIMALがエンジンの上限を超えると、既定のnative prepareでエラーになります。
precisionは最大65、scaleは0〜30です。
上限を超える値はenvelope、またはtype.amount=TEXTやtype.amount=JSONを明示して、正確な10進表現で取得します。
元のDECIMALメタデータと、明示したSQL返却型のprecision/scaleは別々に保持します。

入れ子のnative JSONにはSQL JSONセルのサイズ上限が適用されます。
より大きな入れ子値をnativeで受け取るには、該当する最上位列を `type.列=TEXT` にしてください。
envelope、探索、canonical rawも、文の作業メモリとREADの深さ・値サイズの上限に従います。

ファイルの順序は指定方法に従います。明示一覧は引数順、globは共通READが用意した整列順です。
列名、順序、論理型、nullable、意味に関わるメタデータのいずれかが異なるとSCHEMA_MISMATCHです。
自動的な列の並べ替え、型の昇格、不足列のNULL補完は行いません。
ファイル数は最大4,096、source.consistency=strongの複数ファイルは最大256です。

入れ子値の選択には共通のstrict pathを使います。
引用が必要なフィールド名はREADのパス引用規則に従ってください。
対象を指定しないstored rawは、元ファイル全体のバイトです。
論理セルは圧縮pageや複数のcolumn chunkに分散しているため、連続したstoredバイト範囲では提供できません。
論理値のrawにはcanonical JSONを使います。論理配列のindexと物理ファイルのoffsetを混同しないでください。

静的パッケージは非圧縮、Snappy、Gzip、Brotli、Zstd、LZ4系を含みます。

- LZOと暗号化ファイルはUNSUPPORTED_FORMATです。
- 破損したfooterやpageはCORRUPT_DATAです。
- I/O、権限、キャンセル、メモリ予算のエラーは元の診断を保持します。

strong実行は、JOINの再走査が終わるまでprivate snapshotを保持します。
best_effort実行は、Arrowバッチキャッシュに値が残っていても、行の出力前後にsource変更とキャンセルを確認します。

## リモートParquetの部分読み取り {#remote-parquet}

S3とHTTP(S)では、有効なRange応答と強いETagが得られる場合、フッターと必要なデータ範囲を読み取ります。リクエスト間にオブジェクトが変更されると `SOURCE_CHANGED` が返ります。Rangeが無視される場合、強いETagがない場合、またはSHA-256検証が必要な場合はファイル全体をダウンロードします。

複数のS3オブジェクトについては、[S3オブジェクト一覧とHiveパーティション](../../remote-read/s3/#s3-parquet-objects)を参照してください。原本のバイト列をそのまま返すRAW照会では、全体をダウンロードします。

既定の `validate_columns=all` は、読み取った行のすべてのネイティブ列を検証します。リモートParquetのネイティブ列で `validate_columns=projected` を指定すると、出力・絞り込み・結合に必要な列だけを読み取り、検証します。省略した列の値エラーは報告されません。対応する時刻の範囲条件に合わないことが統計から分かる行グループは読み飛ばし、時刻統計のないグループは読み取って条件を評価します。

```sql
EXPLAIN FULL
SELECT VendorID
FROM READ('s3://athena-examples-us-east-1/notebooks/yellow_tripdata_2016-01.parquet',
          'format=parquet', 'source.s3.region=us-east-1',
          'source.s3.auth=anonymous', 'validate_columns=projected')
LIMIT 5;
```

`EXPLAIN FULL` の `PARQUET_IO` で、一覧取得のリクエスト数（`list_requests`）、選択ファイル数（`selected_files`）、読み取った行グループ数（`row_groups`）、転送バイト数（`transferred_bytes`）を確認できます。

## 関連項目

- [構造と列の確認](../../inspect/)
- [構造化された値と元データの抽出](../../extract/)
- [権限と運用](../../operations/)

## 数値配列を返す

Parquetの1次元数値LISTを投影すると、実際の長さと要素のNULLを保ちます。
返却型は `type.payload=DOUBLE[65536]` のように指定します。
入れ子配列や宣言上限を超える入力は、[READの数値リスト変換](../../read-options/#typed-numeric-array)を参照してください。
