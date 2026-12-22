---
type: dbms
title: LeRobot データセットを読み込む
weight: 100
toc: true
description: タスク、エピソード、フレームの違いを確認し、エピソード内の観測値とアクションの配列をクエリします。
nextstep: files/read/extract
aliases:
  - /dbms/dfq/formats/lerobot/
  - /dbms-9.0/dfq/formats/lerobot/
---

{{< dbms_since "v9.0.0" >}}

末尾が `/` のステージパスは既定で[フォルダー一覧](/ja/dbms/files/stage/listing/#contents)を返します。データセットを読むには `READ('@SYS.MYSTAGE/robot/', 'format=lerobot')` と指定します。

学習データセットの 1 つのタスクが複数のエピソードにまたがり、各エピソードには複数のステップがあります。全体のステップ数とエピソード内での順番を区別してください。`READ` には個々の Parquet ファイルではなく、[準備したデータセットのルート](#prepare-the-exercise)を 1 つ指定します。

| 確認したい内容 | 選択対象 | 例 |
|---|---|---|
| ステップごとの状態と行動 | [`target=steps`](#example-2) | エピソード 42 の先頭フレームは `frame_index=0`、全体では `index=100` |
| エピソードの長さ | [`target=episodes`](#example-3) | エピソードごとの件数を確認 |
| 作業指示 | [`target=tasks`](#example-4) | タスク一覧のテキスト |
| 動画パス・メディア参照 | [`target=media`](#example-5) | アプリケーションが再生するファイルを特定 |

状態と動作は学習用の合成データです。メディアへの参照があっても、そのフレームと計測時刻が実際に同期しているとは限りません。

## 実習の準備 {#prepare-the-exercise}

[実習ファイル一式](/assets/dbms/ja/9.0/dfq/samples.zip)を **DB サーバー**上の空の `/srv/dfq` に展開します。
ディレクトリを変えた場合は SQL の `/srv/dfq` も変更します。[接続と権限を確認](/ja/dbms/files/read/getting-started/)してから SQL を 1 文ずつ実行します。

`lerobot/v21` と `lerobot/v30` のディレクトリ構成を維持してください。サンプルはそれぞれ 2 エピソード、計 200 ステップです。
v3.0 から始めて [v2.1 の件数](#example-7)とも比較します。

<a id="example-1"></a>

### 1. v3 データセットのステップを数える {#1-count-steps-in-a-v3-dataset}

データセット全体のステップを読み込みます。

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

| N |
| --- |
| 200 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/01.sql)

## 目的から例を探す {#find-an-example-by-task}

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| v3 データセットのステップ数を確認 | `format`, `target`, `parallel` | [例 1](#example-1) |
| 特定エピソードのステップを照会 | `format`, `target`, `parallel` | [例 2](#example-2) |
| エピソードの長さと元データを確認 | `format`, `target`, `columns` | [例 3](#example-3) |
| タスクのテキストを照会 | `format`, `target`, `columns` | [例 4](#example-4) |
| メディアアセットの一覧を確認 | `format`, `target`, `columns` | [例 5](#example-5) |
| 出力列と型を確認する | `format`, `target`, `mode`, `view` | [例 6](#example-6) |
| v2.1 データセットのステップを照会 | `format`, `target`, `parallel` | [例 7](#example-7) |
| 選択したメディアの元のバイト列を抽出 | target、row、mode、media_id と raw 表現 | [例 8](#example-8) |
| ステップの動作配列を要素ごとに照会 | target、row、mode、field | [例 9](#example-9) |

[全オプション](#all-format-options) · [エラーと対処法](#errors-and-fixes) · [型と構造](#type-structure-and-representation-rules) · [バイト列の抽出](#field-bytes)

長い結果は先頭の行だけを表示します。件数は返された行全体の数です。

## ファイルと照会対象 {#file-and-query-target}

```text
dataset root
 ├─ meta/info.json              → バージョン、特徴量、データとメディアのパス
 ├─ meta 内のエピソードとタスク   → target=episodes / tasks
 ├─ data 内の Parquet ステップ   → target=steps
 └─ メディアのパスと内蔵データ   → target=media

 v2.1 ではエピソードごとにファイルを保存
 v3.0 ではシャードを共有し、エピソードごとに行範囲を保持

 メディアの一覧と参照情報の取得では、動画・音声・画像はデコードしない
```

## オプションを組み合わせた例 {#combine-options}

<a id="example-2"></a>

### 2. 特定エピソードのステップを照会する {#2-query-steps-for-one-episode}

行番号とエピソード ID は異なるので、エピソードは SQL の条件で選択します。

```sql
SELECT episode_index,frame_index,"index"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'parallel=false') WHERE episode_index=42 ORDER BY "index" LIMIT 3;
```

| episode_index | frame_index | index |
| --- | --- | --- |
| 42 | 0 | 100 |
| 42 | 1 | 101 |
| 42 | 2 | 102 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/02.sql)

<a id="example-3"></a>

### 3. エピソードの長さと元データを確認する {#3-episode-length-and-source-information}

エピソード別のメタデータを取得します。

```sql
SELECT episode_index,"length"
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=episodes',
 'columns=native') ORDER BY episode_index;
```

| episode_index | length |
| --- | --- |
| 10 | 100 |
| 42 | 100 |

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/03.sql)

<a id="example-4"></a>

### 4. タスクのテキストを取得する {#4-query-task-text}

タスクとステップを区別します。

```sql
SELECT task_index,task
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=tasks',
 'columns=native') ORDER BY task_index;
```

| task_index | task |
| --- | --- |
| 0 | 赤いブロックを取る |
| 1 | 青いブロックを置く |

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/04.sql)

<a id="example-5"></a>

### 5. メディアアセット一覧を確認する {#5-list-media-assets}

共有ビューから [ステージ](/ja/dbms/files/stage/#path)のメディア参照を再利用するときは、`locator.source`、`query_args`、`example_sql` の所有者を残します。再照会する利用者にも元のステージへの READ が必要です。

メディア参照があることと、実際にデコードできることは別です。

```sql
SELECT media_id,path,kind
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=media',
 'columns=native') LIMIT 3;
```

| media_id | path | kind |
| --- | --- | --- |
| videos/observation.images.front/chunk-000/file-000.mp4 | videos/observation.images.front/chunk-000/file-000.mp4 | video |
| videos/observation.images.wrist/chunk-000/file-000.mp4 | videos/observation.images.wrist/chunk-000/file-000.mp4 | video |

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/05.sql)

<a id="example-6"></a>

### 6. 出力列と型を確認する {#6-inspect-output-columns-and-types}

ドットを含む元の列名は SQL では二重引用符で囲みます。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/lerobot/v30', 'format=lerobot', 'target=steps',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

結果 9 行のうち先頭の 3 行です。

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| episode_index | LONG |
| frame_index | LONG |
| index | LONG |

結果は 9 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/06.sql)

<a id="example-7"></a>

### 7. v2.1 データセットのステップを照会する {#7-query-steps-in-a-v2-1-dataset}

同じ SQL インターフェースで v2.1 のエピソードごとのファイルを読み込みます。

```sql
SELECT COUNT(*) AS N
FROM READ('/srv/dfq/lerobot/v21', 'format=lerobot', 'target=steps',
 'parallel=false') ;
```

| N |
| --- |
| 200 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/07.sql)

<a id="example-8"></a>

### 8. 選択したメディアの元のバイト列を抽出する {#8-extract-original-bytes-from-a-media-asset}

media 一覧の media_id で対象のアセットを選択してから row=0 を指定します。MP4 コンテナ全体の元のバイト列を返し、エピソード区間の切り出しやフレームのデコードは行いません。

```sql
SELECT _OFFSET,_LENGTH,_LAST,_CONTENT FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=media','media_id=videos/observation.images.front/chunk-000/file-000.mp4','row=0','mode=raw','raw.representation=payload_bytes','raw.chunk_bytes=65536') ORDER BY _OFFSET;
```

結果は 1 行で、列は `_OFFSET`、`_LENGTH`、`_LAST`、`_CONTENT` です。

バイト列は _OFFSET 順に連結します。_LENGTH の合計が提供された元のメディアファイルのサイズと一致することを確認してください。_CONTENT の画面上の 16 進表示と実際の BINARY のバイト列は区別します。

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/08.sql)

<a id="example-9"></a>

### 9. ステップの動作配列を要素ごとに照会する {#9-read-a-steps-action-array-element-by-element}

元の先頭ステップの action 配列を展開します。row=0 はエピソード ID ではなく、全ステップの最初の論理行です。

```sql
SELECT * FROM READ('/srv/dfq/lerobot/v30','format=lerobot','target=steps','row=0','mode=elements','field=action');
```

結果は 2 行で、列は順に `_SOURCE`、`_TARGET`、`_ROW`、`_TIME_NS`、`_CLOCK`、`DATA`、`_META`、`_REFS`、`_ELEMENT`、`_INDEX` です。

サンプルの action は 2 つの成分を順番に返します。

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/09.sql)

## 数値配列を返す {#return-a-numeric-array}

LeRobot v3.0 では `project.payload="observation.state"` でドットを含む列名を指定します。戻り値の型は `type.payload=DOUBLE[65536]` のように指定します。
ネストした配列や宣言した上限を超える入力については [READ の数値リスト変換](/ja/dbms/files/read/read-options/#typed-numeric-array)を参照してください。

## フィールドのバイトを BINARY で読む {#field-bytes}

[バイナリ実習](/ja/dbms/files/read/#binary-lab)の専用ファイルを用意し、`TO_HEX` でバイト列を確認します。

```sql
SELECT TO_HEX(frame_index)
FROM READ(
    '/srv/dfq/binary/samples/lerobot/v21', 'format=lerobot',
    'type.frame_index=BINARY'
)
LIMIT 2;
```

steps の保存列は [Parquet の規則](/ja/dbms/files/read/formats/parquet/#field-bytes)に従います。
最初の frame_index は 0 と 1 で、`0000000000000000` と `0100000000000000` です。メディアは保存されたパスまたは埋め込みバイトを返します。外部動画は開きません。

## エラーと対処法 {#errors-and-fixes}

### 未対応のオプション {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'unknown_option=true');
```

`INVALID_OPTION` が発生する例です。`unknown_option` を削除し、[オプション表](#all-format-options)で名前と大文字・小文字を確認します。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/10.sql)

### 形式または選択条件のエラー {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/lerobot/v30',
 'format=lerobot',
 'parallel=true');
```

`INVALID_OPTION` が想定されます。LeRobot リーダーは同期的に実行します。parallel=auto または parallel=false を使用してください。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/lerobot/11.sql)

## 形式別の全オプション {#all-format-options}

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `names` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | 形式別の規則を参照 | 列ごとの SQL 型。`*` に列名を指定 |
| `parallel` | auto | auto,false | 指定できる組み合わせは下記を参照 |
| `on_error` | error | error | error だけに対応。エラー行のスキップは不可 |
| `union_by_name` | false | false のみ対応 | 複数入力の列の対応付け。形式ごとの制約を確認 |
| `media_id` | 未指定 | 形式別の規則を参照 | 安定したメディアアセットの識別子を選択 |
| `filename` | false | false のみ対応 | データセット行へのファイル名列の追加は未対応です。 |
| `sources` | 未指定 | 複数のルートの結合には非対応 | LeRobot のデータセットルートを 1 つだけ選択 |

[READ の共通オプション](/ja/dbms/files/read/read-options/)で `mode`、`columns`、`target`、`row`、`field`、`project.*`、`column.*`、`source`、`raw` を確認します。`parallel` があっても実際に並列処理されるかどうかは形式と入力によります。
このファイルで使える操作は [`view=capabilities`](/ja/dbms/files/read/inspect/#inspect-by-task) で確認してください。

## 優先順位と有効な組み合わせ {#precedence-and-allowed-combinations}

- 一度に指定できるデータセットのルートは 1 つです。複数のルート、`filename=true`、`parallel=true` には対応していません。
- タスク、エピソード、ステップはそれぞれ別の `target` です。エピソード ID を `row` の値に使わないでください。
- 外部ファイルはルート配下の許可された相対パスで参照します。再生、再エンコード、フレームのデコードはクライアントで行います。

## 型、構造、表現の詳細な規則 {#type-structure-and-representation-rules}

### ターゲットごとの既定の結果列 {#default-result-columns-by-target}

| Target | 既定の native 結果 |
|---|---|
| steps | 元の Parquet のステップ列とメディア記述子 |
| episodes | episode_index LONG, length LONG, tasks JSON, data JSON, media JSON, details JSON |
| tasks | task_index LONG, task TEXT |
| media | media_id TEXT, path TEXT, kind VARCHAR, feature TEXT, size LONG, details JSON |

`READ()` でサーバー上の LeRobot v2.1/v3.0 のローカルディレクトリを **1 つの論理ソース**として読み込みます。同じディレクトリの JSON や Parquet を個別に読み込む場合の扱いは変わりません。

データセットはあらかじめサーバーにダウンロードしておきます。Hub での認証とダウンロードはクライアントまたは JSH で行います。

`"observation.state"` はドットを含む **1 つの**元の列名です。ネストしたパスではないため、SQL で選択するときは二重引用符で囲みます。

値は元のまま返されます。

- `timestamp` は元の相対時刻を秒単位で保持します。任意の Unix エポックを基準にした DATETIME には変換しません。
- 配列の順序と構造は維持されます。dtype、shape、関節名はメタデータで確認できます。

v3 のタスクの説明が pandas の無名の文字列インデックス `__index_level_0__` に格納されていても、`task` に統一して返します。
元のインデックス行はエピソードの `details` に保持されます。

範囲の基準は項目によって異なります。

- `data.slices` はファイルごとの行範囲です。`from_row` を含み、`to_row` は含みません。
- `media` の時間範囲は元のコンテナ内での範囲です。
- 論理行を指定する `row` オプションには、エピソード ID は使えません。

### メディアのバイト列を取得する {#retrieve-media-bytes}

既定の `target=steps` では、動画ファイルや埋め込み画像、音声のバイト列を**行ごとには送信しません**。代わりに記述子と再取得用のパスを返します。

`target=media` でアセットの一覧を取得します。動画、画像、音声の識別方法は保存場所によって異なります。

- 共有動画と外部ファイルはパスを基準に重複を除きます。
- 埋め込みアセットは元の Parquet の場所、行、フィーチャーで識別します。

`_CONTENT` の SQL 型は BINARY です。チャンクサイズの既定値は 64 KiB で、1 バイトから 1 MiB まで指定できます。

`_OFFSET` は**選択した元のアセットのバイト列内**の位置です。Parquet の物理的な圧縮位置や動画の時刻とは異なります。`_OFFSET` 順にチャンクを連結すれば元のアセットをそのまま復元できます。

MP4 は複数のエピソードを含んでいても、**元のコンテナ全体**を返します。特定のエピソードを探して切り出したりデコードしたりするには、クライアントでその時間範囲を指定してください。

- コンテナ内の音声トラックも元のコンテナの一部です。個別には抽出しません。
- 埋め込まれた PNG や WAV などは、Parquet のセルに格納されたバイト列をそのまま返します。
- コーデックや拡張子が既知でも、サーバーは再生できるかどうかを確認しません。

埋め込みアセットの `size` は元のバイト長です。外部メディアの一覧を作成する際は内容を開かないので、`size` が NULL の場合があります。
元のメディアがなくなっても参照一覧に残り、実際のファイルを要求した時点でエラーになることがあります。

再取得には記述子または `_REFS` の `locator.operations.raw_payload.example_sql` を使うと便利です。
生成された SQL には安定した `media_id` と適切に引用符で囲まれたパスが含まれています。

自分で記述する場合は `target=media`、`media_id=<返された値>`、`row=0` を組み合わせます。`media_id` でアセットを 1 つ選んだ結果の先頭の論理行なので `row=0` になります。

### READ の共通インターフェースとオプション {#common-read-interface-and-options}

ほかの形式と同じインターフェースを使います。`name=value` 引数、native と envelope、list、schema、inspect、elements、nodes、canonical JSON、column/project の追加指定、参照先の再取得が使えます。

利用できるターゲットは `mode=inspect, view=targets` で確認します。

LeRobot リーダーが受け付けるオプションは `names`、`type.*`、`parallel`、`on_error`、`union_by_name`、`media_id` の 6 つです。それぞれ指定できる値が限られます。

- `parallel` に指定できるのは `auto` と `false` だけです。どちらも同期的に読み込みます。
- `on_error` に指定できるのは `error` だけです。破損行はスキップできません。
- `union_by_name` に指定できるのは `false` だけです。すべてのステップが同じスキーマであることを前提としています。
- 入力はデータセットのルート 1 つです。`sources` で複数のルートをまとめたり、`filename=true` を使ったりすることはできません。

ほかの形式に固有のデコーダーオプションと `time`、`axis` オプションには対応していません。

スキーマと型の定義および facts には、メタデータの `info` の原文が保持されます。`stats.json` と `episodes_stats.jsonl` があれば、その原文も保持されます。

- 任意のファイルが NULL になるのは**ファイルが存在しない場合（ENOENT）だけ**です。ファイルが存在しても破損している場合、権限が拒否された場合、リンクの場合には無視せずエラーを返します。
- 数値トークン（lexeme）の精度を保持し、配列の順番と文字列型を区別します。
- 説明が大きい場合も、ほかの READ と同じカタログとロケーターのサイズ制限や規則が適用されます。

### 整合性、権限、リソースの制約 {#consistency-privileges-and-resource-limits}

SQL を準備した時点のデータセットのメタデータでスキーマが決まります。その後メタデータが変わって実行時に `SCHEMA_CHANGED` が発生したら、該当するプリペアドステートメントを閉じ、同じ SQL を再度準備してください。
同じ接続にほかのプリペアドステートメントが残っていても、新たに準備した文は新しいスキーマを使います。別のエラーなら先に原因を確認してください。

`source.consistency` には 2 段階の整合性レベルがあります。

- `best_effort` はメタデータと、開いているデータファイルおよびそのパスが現在指しているファイルの識別情報を確認します。クエリの実行中にファイルが変更されたり、同名のファイルに置き換わったりしたことを検出します。
- `strong` はそのデータセットの読み込み中、取得したメタデータとデータを保持します。

どちらの方式でも、まだ読み込んでいない外部動画などの内容までは固定しません。動画自体が必要なら、元のファイルを保管してください。

構造の上限は以下のとおりです。

| 項目 | 上限 |
|---|---:|
| メタデータインデックスの行数 | 1,048,576 |
| フィーチャー数 | 4,096 |
| shape rank | 64 |
| 同時に開く依存ファイル数 | 4,096 |

これらの上限に達する前に、SQL、Arrow、JSON 構造の処理に必要なメモリや一時ディスクが上限に達することもあります。一覧の取得では埋め込みメディア全体を Base64 文字列に複製せず、バイト列またはパスと長さを調べます。
元のアセットを抽出すると `BINARY` のチャンクが返ります。

スキーマの解釈に使うメモリも文の処理量に含まれます。深くネストした構造を読み込む際のピーク使用量まで事前に確保するわけではありません。大きなファイルでは必要なタスク、エピソード、列から選んで確認してください。

行のないデータセットでは、Parquet のフッターの有無で動作が変わります。

- 0 行の Parquet ファイルにフッターがあれば、その native スキーマを使い、`COUNT` は 0 を返します。
- エピソードが 0 件で Parquet ファイル自体がない場合も metadata と list は利用できます。shape だけを基に SQL のステップ用スキーマを生成することはありません。native の steps クエリと既定の DESC は `SCHEMA_UNAVAILABLE` を返します。

`COUNT(*)` だけを要求すると、不要なメディア参照の生成を減らせます。`COUNT(media_column)` は実際の値と NULL を区別します。
選択していない列の型エラー、元データの変更、読み取り権限もチェックされます。

`READ_COMPOSITE` には、処理した行数、logical と native の値の数、メディア参照数、ソースのチェック回数、行内の重複排除回数、準備済みプランの再利用回数が表示されます。

- `plan_admitted` は準備済みプランを保存したかどうかを示します。
- `plan_reuses` はプランを実際に再利用した回数です。1 回の実行内で再スキャンしても重複して加算されません。

準備済み実行プランの再利用時は、ソース、アクセス権、ファイル一覧、内容の識別情報を照合します。プランの保存や追加のハッシュ計算が上限を超える場合はキャッシュを使わず、元データを再度解析します。
この上限は通常のファイル読み込みのサイズ制限とは別です。`source.consistency=strong` はすでに取得したスナップショットの SHA-256 値を再利用します。

## 関連項目 {#related-pages}

- [構造と列の確認](/ja/dbms/files/read/inspect/)
- [構造化された値と元データの抽出](/ja/dbms/files/read/extract/)
- [権限と運用](/ja/dbms/files/read/operations/)
