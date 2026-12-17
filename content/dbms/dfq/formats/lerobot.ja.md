---
type: docs
title: '12.4.10 LeRobot'
weight: 100
toc: true
aliases:
  - /dbms-9.0/dfq/formats/lerobot/
---

{{< dbms_since "v9.0.0" >}}

サーバーに用意したLeRobot v2.1/v3.0ディレクトリーを1つのデータセットとして読みます。
同梱の学習用サンプルは200 step、2 episodeです。
状態・動作の値は合成データで、映像フレームと物理的に同期した測定ではありません。
メディア参照の取得とメディアのデコードは別の処理です。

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
SELECT TO_HEX(frame_index)
FROM READ(
    '/srv/dfq/binary/samples/lerobot/v21', 'format=lerobot',
    'type.frame_index=BINARY'
)
LIMIT 2;
```

steps の保存列は [Parquet の規則](../parquet/#field-bytes)に従います。最初の frame_index は 0 と 1 で、`0000000000000000`
と `0100000000000000` です。メディアは保存されたパスまたは埋め込みバイトを返します。外部動画は開きません。

## 目的から例を探す

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| v3データセットのstep数を数える | `format`, `target`, `parallel` | [例1](#example-1) |
| 特定episodeのstepを読む | `format`, `target`, `parallel` | [例2](#example-2) |
| episodeの長さと出所を確認する | `format`, `target`, `columns` | [例3](#example-3) |
| taskのテキストを読む | `format`, `target`, `columns` | [例4](#example-4) |
| メディア資産の一覧を確認する | `format`, `target`, `columns` | [例5](#example-5) |
| 出力列と型を確認する | `format`, `target`, `mode`, `view` | [例6](#example-6) |
| v2.1データセットのstepを読む | `format`, `target`, `parallel` | [例7](#example-7) |
| 選択したメディアの元バイトを取得する | target、row、modeとmedia_id、raw表現 | [例8](#example-8) |
| stepの動作配列を要素に展開する | target、row、modeとfield | [例9](#example-9) |

## ファイルと照会対象

```text
dataset root
 ├─ meta/info.json              → 版、feature、data/mediaパスの宣言
 ├─ metaのepisode/task情報     → target=episodes / tasks
 ├─ dataのParquet step情報     → target=steps
 └─ メディアパス/内蔵資産の参照    → target=media

 v2.1: episode別ファイル
 v3.0: 共有shardとepisodeの行範囲

 media一覧/参照 ≠ 動画・音声・画像のデコード
```

## フォーマットの全オプション

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `names` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | 後述の文字列・型の規則を参照 | 列ごとのSQL型。*には対象の列名を指定します。 |
| `parallel` | auto | auto,false | 実行方針。有効な組み合わせを確認してください。 |
| `on_error` | error | error | errorのみ対応。エラー行のスキップはできません。 |
| `union_by_name` | false | falseのみ対応 | 複数入力の列の結合方針。リーダーごとの制約を参照してください。 |
| `media_id` | 未指定 | 後述の文字列・型の規則を参照 | 安定したメディア資産の識別子を選びます。 |
| `filename` | false | falseのみ対応 | データセット行へのファイル名列の追加は未対応です。 |
| `sources` | 未指定 | CSVの引用規則を使うカンマ区切りの一覧 | 順序付きのファイル一覧。位置引数やsourceと併用できません。 |

mode、columns、target、row、field、project、column、source、rawには
[READ共通オプション](../../read-options/)も適用します。
上の表の値一覧は入力形式です。以下の制約で制限される値は、そのリーダーでは実行できません。
特にparallelの値が登録されていても、実際の並列実行を保証するわけではありません。
viewごとの詳細はinspectのoptions/capabilitiesも確認してください。

## 優先順位と有効な組み合わせ

入力はデータセットrootを1つだけ指定します。sourcesによる複数root、filename=true、parallel=trueは未対応です。task、episode、stepは別targetで、episode IDとrowは異なります。外部ファイルはroot配下の許可された相対パスを使います。動画・音声・画像の再生、再エンコード、フレームのデコードはクライアントで行ってください。

## オプションを組み合わせた例

<a id="example-1"></a>

### 1. v3データセットのstep数を数える

データセット全体のstepを読みます。

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

返却列： `N`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N |
| --- |
| 200 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/01.sql)

<a id="example-2"></a>

### 2. 特定episodeのstepを読む

row番号とepisode IDは異なります。episodeはSQL条件で選びます。

```sql
SELECT episode_index,frame_index,"index"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') WHERE episode_index=42 ORDER BY "index" LIMIT 3;
```

返却列： `episode_index`, `frame_index`, `index`. 返却行数： 3.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| episode_index | frame_index | index |
| --- | --- | --- |
| 42 | 0 | 100 |
| 42 | 1 | 101 |
| 42 | 2 | 102 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/02.sql)

<a id="example-3"></a>

### 3. episodeの長さと出所を確認する

episode単位のメタデータを取得します。

```sql
SELECT episode_index,"length"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=episodes',
 'columns=native') ORDER BY episode_index;
```

返却列： `episode_index`, `length`. 返却行数： 2.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| episode_index | length |
| --- | --- |
| 10 | 100 |
| 42 | 100 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/03.sql)

<a id="example-4"></a>

### 4. taskのテキストを読む

taskとstepを区別して取得します。

```sql
SELECT task_index,task
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=tasks',
 'columns=native') ORDER BY task_index;
```

返却列： `task_index`, `task`. 返却行数： 2.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| task_index | task |
| --- | --- |
| 0 | pick red block |
| 1 | place blue block 한글 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/04.sql)

<a id="example-5"></a>

### 5. メディア資産の一覧を確認する

メディア参照があることと、実際にデコードできることは別です。

```sql
SELECT media_id,path,kind
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=media',
 'columns=native') LIMIT 3;
```

返却列： `media_id`, `path`, `kind`. 返却行数： 2.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| media_id | path | kind |
| --- | --- | --- |
| videos/observation.images.front/chunk-000/file-000.mp4 | videos/observation.images.front/chunk-000/file-000.mp4 | video |
| videos/observation.images.wrist/chunk-000/file-000.mp4 | videos/observation.images.wrist/chunk-000/file-000.mp4 | video |

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/05.sql)

<a id="example-6"></a>

### 6. 出力列と型を確認する

点を含む元の列名は、SQLでは二重引用符で囲みます。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

返却列： `COLUMN_NAME`, `SQL_TYPE`. 返却行数： 9.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| episode_index | LONG |
| frame_index | LONG |
| index | LONG |

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/06.sql)

<a id="example-7"></a>

### 7. v2.1データセットのstepを読む

同じSQLインターフェースでv2.1のepisode別ファイルを読みます。

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v21', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

返却列： `N`. 返却行数： 1.

先頭の最大3行を示します。長い値はプレビューとして短縮しています。

| N |
| --- |
| 200 |

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/07.sql)

<a id="example-8"></a>

### 8. 選択したメディアの元バイトを取得する

media一覧のmedia_idで資産を選び、row=0を指定します。MP4コンテナー全体の元バイトを返し、episode区間の切り出しやフレームのデコードは行いません。

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=media','media_id=videos/observation.images.front/chunk-000/file-000.mp4','row=0','mode=raw','raw.representation=payload_bytes','raw.chunk_bytes=65536') ORDER BY _OFFSET;
```

返却列： `_OFFSET`, `_LENGTH`, `_LAST`, `_CONTENT`. 返却行数： 1.

バイト列は_OFFSET順に結合します。_LENGTHの合計が元メディアファイルのサイズと一致することを確認してください。_CONTENTの画面上のhex表示と実際のBINARYバイトは区別します。

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/08.sql)

<a id="example-9"></a>

### 9. stepの動作配列を要素に展開する

元の先頭stepのaction配列を展開します。row=0はepisode IDではなく、全stepの最初の論理行です。

```sql
SELECT * FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=steps','row=0','mode=elements','field=action');
```

返却列： `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. 返却行数： 2.

サンプルactionの2要素を順に返します。

[SQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/09.sql)

## エラーと対処

### 未対応のオプションを指定した場合

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'unknown_option=true');
```

想定するエラー： `INVALID_OPTION`. 未登録のオプションは無視せず、INVALID_OPTIONで拒否します。オプション表の名前を使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/10.sql)

### 形式や選択条件に誤りがある場合

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'parallel=true');
```

想定するエラー： `INVALID_OPTION`. LeRobotは同期リーダーです。parallel=autoまたはfalseを使ってください。

[エラー例のSQLをダウンロード](/assets/dbms-9.0/dfq/lerobot/11.sql)


## 型・構造・表現の詳細規則

### targetごとの既定の返却列

| Target | 既定のnative結果 |
|---|---|
| steps | 元のParquetのstep列とメディアdescriptor |
| episodes | episode_index LONG、length LONG、tasks JSON、data JSON、media JSON、details JSON |
| tasks | task_index LONG、task TEXT |
| media | media_id TEXT、path TEXT、kind VARCHAR、feature TEXT、size LONG、details JSON |

サーバーのローカルディレクトリーにあるLeRobot v2.1/v3.0を、READ()の**1つの論理source**として読みます。
同じ場所のJSONやParquetを個別に読む場合の意味は変わりません。
データセットは事前にサーバーへ取得してください。Hubの認証・ダウンロードはクライアントやJSHで行います。

`"observation.state"` は点を含む**1つの元列名**であり、入れ子パスではありません。
SQLでは二重引用符で囲みます。
timestampは元の相対秒を保持し、任意のUnix epoch DATETIMEに変換しません。
配列は順序と構造を保ち、dtype、shape、関節名はメタデータで提供します。

v3のtask説明がpandasの無名文字列index `__index_level_0__` にあっても、taskに正規化して返します。
元のindex行はepisodeのdetailsへ保持します。
範囲の基準は次のように異なります。

- data.slicesはファイル内の行範囲で、from_rowを含み、to_rowを含みません。
- mediaの時刻範囲は元のコンテナー内の位置です。
- 論理rowはepisode IDではありません。

### メディアのバイトを取得する

既定のtarget=stepsは、動画ファイルや内蔵画像・音声のバイトを**毎行送りません**。
descriptorと再取得の経路を返します。
target=mediaには動画と、内蔵・外部の画像や音声の資産を列挙します。
共有動画と外部ファイルはパスで重複を除き、内蔵資産は元Parquet位置・行・featureで識別します。

_CONTENTはSQL BINARYで、別のBLOB型は追加しません。
チャンクの既定は64 KiB、範囲は1バイト〜1 MiBです。
_OFFSETは**選択した元資産のバイト列内**の位置で、Parquetの圧縮位置でも映像時刻でもありません。
_OFFSET順に結合すると元の資産を復元できます。

MP4は複数episodeを含む**元コンテナー全体**を返します。
episodeの時刻範囲へのseek、clip、decodeはクライアントで行います。
音声トラックもコンテナーの一部で、別に抽出しません。
内蔵PNG/WAVなどはParquetセルのバイトをそのまま返します。
コーデックや拡張子が分かっても、サーバーは再生可能性を確認しません。

内蔵資産のsizeは元バイトの長さです。
外部動画・画像・音声は一覧で本文を開かないため、sizeがNULLになる場合があります。
欠けたメディアも参照一覧には残し、実payloadを要求した時点でエラーを返します。

再取得にはdescriptorまたは_REFSのlocator.operations.raw_payload.example_sqlを使うと、
安定したmedia_idとパスの引用をそのまま引き継げます。
手書きの場合はtarget=media、media_id=返却値、row=0を組み合わせます。
media_idで1資産に限定した結果の最初の論理行なので、rowは0です。

### READ共通インターフェースとオプション

name=value引数、native/envelope、list、schema、inspect、elements、nodes、canonical JSON、
追加column/project、参照からの再取得は他の形式と共通です。
利用可能なtargetはmode=inspect、view=targetsで確認できます。

LeRobot固有のオプションはnames、type.*、parallel、on_error、union_by_name、media_idで、範囲は限定されています。

- parallelはauto/falseだけで、どちらも同期実行です。
- on_errorはerrorだけで、破損行を飛ばしません。
- union_by_nameはfalseだけです。stepスキーマは一致する必要があります。
- 入力はrootを1つだけ指定します。sourcesによる複数rootやfilename=trueは使えません。

他形式専用のデコーダー設定やtime、axisもサポートしません。
metadataのinfo原文、および存在する場合のstats.jsonとepisodes_stats.jsonl原文を、
schema/type定義とfactsへ保持します。
任意ファイルは**ENOENTの場合だけ**NULLにします。存在するが破損・権限拒否・リンクの場合はエラーです。
数値lexemeは精度を保ち、配列順と文字列型を区別します。
説明が大きい場合はREAD共通のbounded catalog/locator規則に従います。

### 一貫性、権限、リソース

prepareはその時点のデータセットメタデータからスキーマを決めます。
以降にメタデータが変わるとExecuteはSCHEMA_CHANGEDです。
エラーになった準備済み文を破棄して同じSQLを再prepareすると、新しいメタデータで準備します。
既存文のExecuteが自動的に成功するようにはなりません。
この破棄規則はSCHEMA_CHANGEDに限り、すべてのSQLエラーに一律適用するものではありません。
同じSQLのlease/idle handleが複数ありキャッシュ数を制限していても、古いentryが新しいprepareを阻み続けることはありません。

source.consistencyは次の2段階です。

- best_effortはメタデータ、現在のdata sourceの開いたFD、パスが指すファイルidentityを確認し、
  途中の変更とatomic renameを検知します。
- strongは取得したmetadata/dataの同じsourceをDatasetの存続中保持し、リーダーが借用します。

どちらも、未読の外部メディアまでスナップショットに含めたとは表示しません。
同じsnapshotでメディアを再取得できる保証を付け加えないでください。

| 項目 | 上限 |
|---|---|
| メタデータindex行数 | 1,048,576 |
| feature数 | 4,096 |
| shape rank | 64 |
| 開く依存ファイル数 | 4,096 |

上限前にSQL、Arrow、文書の実メモリ予算やスプール上限に達する場合があります。
内蔵メディア一覧はbytesをbase64へ複製せず、Arrowから借りたbytesまたはパスと長さだけを調べます。
rawも元セルをBINARYチャンクとして渡します。

内部ParquetスキーマはDataset所有のscratch arenaへ割り当て、内部リーダー終了ごとに回収します。
Arrow、JSON入力、DOMの予算は元のstatementが所有します。
スキーマ処理の各段階と実行中の使用量も作業予算へ含めますが、
個々のrecursive field clone内の瞬間的なpeakまで新allocatorで事前予約するわけではありません。
成功、エラー、キャンセル、Dataset終了のどの経路でも、Arrow reader → scratch arena → 最終文書の順に解放します。

0行のデータセットは、Parquet footerの有無で異なります。
0行ParquetのfooterがあればnativeスキーマでCOUNT=0を返します。
Parquet自体がない0 episodeデータセットはmetadataとlistを提供しますが、shapeだけからstep用SQLスキーマを作りません。
native stepsと既定DESCはSCHEMA_UNAVAILABLEです。

集計に不要なメディア参照は可能なら生成しません。
COUNT(media_column)は実際のメディア値とNULLを確認し、未選択列の既存型エラー検査も維持します。
行の返却前のsource変更・READ権限の検査を省略する設定はありません。

READ_COMPOSITEは処理行数、logical/native値、メディア参照、source検査、行内重複除去、準備計画の再利用数を示します。
plan_admittedは計画を保存したかという状態、plan_reusesは実際に再利用した回数です。
同じ実行のrescanのたびに重複加算しません。
準備計画は各実行でsource、権限、ファイル一覧、内容fingerprintを検査してから使います。
保存上限やweak fingerprintの追加hash上限を超えると、キャッシュせず元の解釈経路へ戻ります。
これらはキャッシュの上限で、正常なREAD入力のサイズ制限ではありません。
source.consistency=strongは取得済みsnapshotのSHA256を再利用します。

## 関連項目

- [構造と列の確認](../../inspect/)
- [構造化された値と元データの抽出](../../extract/)
- [権限と運用](../../operations/)

## 数値配列を返す

LeRobot v3.0では `project.payload="observation.state"` で点を含む列名を指定します。
返却型は `type.payload=DOUBLE[65536]` のように指定します。
入れ子配列や宣言上限を超える入力は、[READの数値リスト変換](../../read-options/#typed-numeric-array)を参照してください。
