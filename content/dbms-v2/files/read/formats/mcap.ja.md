---
type: dbms-v2
title: MCAP を読み込む
weight: 80
toc: true
original: /ja/dbms/dfq/formats/mcap/
description: トピックから測定値を取得し、メッセージ全体のバイト列、画像フィールド、添付ファイルを区別します。
nextstep: files/read/clients
---

{{< dbms_since "v9.0.0" >}}

ロボットの記録ファイルには複数のトピックのメッセージや添付ファイルが含まれることがあります。最初に集計する単位を**チャネル**、**個々のメッセージ**、**フィールドのバイト列**から選びます。

| 目的 | ファイルと設定 |
|---|---|
| 測定値の合計と記録時刻 | [`sensor.mcap`, `topic=/sensor`](#example-1) |
| トピックごとのメッセージ数 | [`topics.mcap`, `target=messages`](/ja/dbms-v2/files/read/analysis-load/#mcap-topic-counts) |
| 同じモーターのメッセージ間隔 | [`topics.mcap` でトピックごとに比較](#topic-gap) |
| バイト配列とメッセージ本体の違い | [`frame.mcap` の最初のメッセージ](#byte-sequence) |
| 実際に開ける画像 2 枚 | [`robot.mcap` の添付ファイルとカメラトピック](#mcap-images) |

`target=topics` はチャネル情報を表示します。測定件数を数えるには `target=messages` を指定するか、必要な `topic` を選びます。

リモートストレージから 1 つのトピックを読み込むときは、[`remote_range` の既定値とインデックスの役割](/ja/dbms-v2/files/read/remote-read/ranges/#conditions)を確認してください。

## 実習の準備 {#prepare-the-exercise}

[実習ファイル一式](/assets/dbms-v2/ja/9.0/dfq/samples.zip)を **DB サーバー**上の空の `/srv/dfq` に展開します。
ディレクトリを変えた場合は SQL の `/srv/dfq` も変更します。[接続と権限を確認](/ja/dbms-v2/files/read/getting-started/)してから SQL を 1 文ずつ実行します。

基本ファイルの `/sensor` には JSON メッセージが 5 件あります。[メッセージ数とデコード](#count-messages)、[ROS 2 配列](#byte-sequence)、[カメラ画像](#mcap-images)は、それぞれの節で指定されたファイルを使ってください。`frame.mcap` という同じファイル名でも、実習ごとにサーバー上の**展開先パス**が異なります。

| ファイル一式 | 実習用パス | 確認項目 |
|---|---|---|
| [センサーサンプル](/assets/dbms-v2/ja/9.0/dfq/samples.zip) | `/srv/dfq/sensor.mcap` | `/sensor` の JSON メッセージ 5 件 |
| [配列サンプル](/assets/dbms-9.0/dfq/frame.zip) | `/tmp/frame.mcap` | 先頭の `data` フィールドは 4 バイト |
| [メッセージ数の実習](#count-messages) | `/srv/dfq/mcap-count/` | `/frame` のメッセージ 201 件 |
| [画像抽出実習](/ja/dbms-v2/files/read/#binary-lab) | `/srv/dfq/binary/robot.mcap` | 添付ファイルとカメラトピックの画像 2 枚 |

<a id="example-1"></a>

### 1. トピックを選んで数値フィールドを読む {#1-select-a-topic-and-read-numeric-fields}

選択した JSON メッセージのペイロードを native の列として解析します。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/01.sql)

## 目的から例を探す {#find-an-example-by-task}

| 目的 | 組み合わせる設定 | 例 |
|---|---|---|
| トピックを選んで数値フィールドを読む | `format`, `topic` | [例 1](#example-1) |
| ペイロードと記録時刻を一緒に照会 | `format`, `topic`, `column.time_ns`, `column.seq` | [例 2](#example-2) |
| メッセージのフィールドを選んで投影する | `format`, `topic`, `project.key`, `project.reading`, `type.reading` | [例 3](#example-3) |
| メッセージを envelope で確認する | `format`, `topic`, `columns`, `target`, `row` | [例 4](#example-4) |
| トピック一覧とスキーマを調べる | `format`, `target`, `mode` | [例 5](#example-5) |
| 列と SQL 型を確認する | `format`, `topic`, `mode`, `view` | [例 6](#example-6) |
| 元のペイロードを小さなチャンクで読む | `format`, `topic`, `target`, `row`, `mode`, `raw.representation`, `raw.chunk_bytes` | [例 7](#example-7) |
| トピックのメッセージ数を調べる | `topic`, `COUNT(*)` | [集計例](#count-messages) |
| バイト配列を 1 つの値として取得 | `project.d=data`, `type.d=BINARY` | [4 バイトの例](#byte-sequence) |
| JPEG と PNG を保存 | `target=attachments` または `topic` | [画像の実習](#mcap-images) |

[全オプション](#all-format-options) · [エラーと対処法](#errors-and-fixes) · [型と構造](#type-structure-and-representation-rules)

長い結果は先頭の行だけを表示します。件数は返された行全体の数です。

## ファイルと照会対象 {#file-and-query-target}

```text
sensor.mcap
 └─ channel: /sensor
     ├─ message 0: sequence=0, log_time=1000000000 → {id:1,v:10}
     ├─ message 1: sequence=1, log_time=1000000001 → {id:2,v:20}
     └─ ... 5 messages

 topic=/sensor                  → native id/v
 target=messages + row=0         → 最初のメッセージ
 raw.representation=message_bytes → 最初のメッセージの元のペイロード
 mode=raw (stored)              → MCAP ファイル自体
```

## オプションを組み合わせた例 {#combine-options}

<a id="example-2"></a>

### 2. ペイロードと記録時刻を一緒に照会する {#2-read-the-payload-with-the-log-time}

記録時刻とペイロード内の時刻は別の情報です。

```sql
SELECT id,v,time_ns,seq
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'column.time_ns=meta.mcap.log_time',
 'column.seq=meta.mcap.sequence') ORDER BY id LIMIT 3;
```

| id | v | time_ns | seq |
| --- | --- | --- | --- |
| 1 | 10 | 1000000000 | 0 |
| 2 | 20 | 1000000001 | 1 |
| 3 | 30 | 1000000002 | 2 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/02.sql)

<a id="example-3"></a>

### 3. メッセージのフィールドを選んで投影する {#3-project-selected-message-fields}

選択トピックの解釈可能なフィールドだけを投影します。

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'project.key=id',
 'project.reading=v',
 'type.reading=DOUBLE') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10.0 |
| 2 | 20.0 |
| 3 | 30.0 |

結果は 3 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/03.sql)

<a id="example-4"></a>

### 4. メッセージを envelope で確認する {#4-inspect-a-message-in-an-envelope}

ペイロードの論理構造を 1 行ずつ確認します。

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'columns=envelope',
 'target=messages',
 'row=0') ;
```

| DATA |
| --- |
| {"id":1,"v":10} |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/04.sql)

<a id="example-5"></a>

### 5. トピック一覧とスキーマを調べる {#5-explore-topics-and-schemas}

メッセージ本文ではなく、ファイルのトピック一覧を読みます。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'target=topics',
 'mode=data') ;
```

| SOURCE | CHANNEL_ID | TOPIC | SCHEMA_ID | SCHEMA_NAME | MESSAGE_ENCODING |
| --- | --- | --- | --- | --- | --- |
| /srv/dfq/sensor.mcap | 1 | /sensor | 1 | Sensor | json |

結果は 1 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/05.sql)

<a id="example-6"></a>

### 6. 列と SQL 型を確認する {#6-check-columns-and-sql-types}

トピックの選択に応じた返却列を確認します。

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/06.sql)

<a id="example-7"></a>

### 7. 元のペイロードを小さなチャンクで読む {#7-read-the-raw-payload-in-small-chunks}

JSON 表現に変換する前のメッセージの元のペイロードです。_OFFSET 順にバイト列を連結します。

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap', 'format=mcap', 'topic=/sensor',
 'target=messages',
 'row=0',
 'mode=raw',
 'raw.representation=message_bytes',
 'raw.chunk_bytes=16') ;
```

結果は 2 行で、列は `_SOURCE`、`_TARGET`、`_ROW`、`_FIELD`、`_OFFSET`、`_LENGTH`、`_TOTAL_SIZE`、`_LAST`、`_CONTENT`、`_META` です。

結果は 2 行です。 [SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/07.sql)

## 数値配列を返す {#return-a-numeric-array}

解析したメッセージから対応する固定長または可変長の数値配列フィールドを選択します。戻り値の型は `type.payload=DOUBLE[65536]` のように指定します。
ネストした配列や宣言した上限を超える入力については [READ の数値リスト変換](/ja/dbms-v2/files/read/read-options/#typed-numeric-array)を参照してください。

### ROS 2 のバイト配列を読む {#byte-sequence}

[実習ファイル](/assets/dbms-9.0/dfq/frame.zip)を DB サーバーの `/tmp` に展開します。`/frame` トピックの `data` フィールドは `uint8[]` 型です。
最初のメッセージでは 4 バイト、残りの 200 件ではそれぞれ 4,000 バイトです。別の場所に展開する場合は、すべての例のパスを変更してください。

件数だけが必要な場合は[トピック別の集計](#count-messages)を参照してください。両方の例は同じ `frame.mcap` を使います。

| `type.d` | 最初のメッセージの結果 |
|---|---|
| 省略 | TEXT の JSON 数値リスト `[255,216,255,224]` |
| `BINARY`, `VARBINARY` | 4 バイト。machsql では `FFD8FFE0` と表示 |
| `DOUBLE[16]` | 上限 16、実際の長さ 4 の数値 ARRAY |

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data') LIMIT 1;
```

`project.d=data` はメッセージから `data` フィールドを選択し、`type.d=BINARY` はその値を 1 行に 1 つの BINARY として返します。
先頭の 4 バイトは JPEG の先頭部分を模したテスト値です。実際の画像には[画像抽出の実習](#mcap-images)を使ってください。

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

ROS 2 CDR の `uint8[]`、`byte[]`、固定長配列、スカラー、ネストしたレコードでは、格納時のバイト順が維持されます。フィールド前のアライメント用パディング、外側の長さのプレフィックス、単一文字列の終端 NUL は含みません。
複合値内部のパディングとバイト配列末尾の 0 は保持します。

JSON メッセージは [JSON の規則](/ja/dbms-v2/files/read/formats/json/#field-bytes)に従います。
スキーマと添付の `DATA` は保存された内容です。メッセージ全体は [RAW](/ja/dbms-v2/files/read/extract/#binary-or-raw) で取得します。

### 可変長 ARRAY を受信できない場合 {#array-client}

`LIMIT 1` で先頭だけを確認します。全件を読むには最長の入力に合わせ上限を 4,000 以上にします。

```sql
SELECT d FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

machsql で成功してもドライバーが可変長の結果を扱えない場合は失敗します。先頭の要素だけが必要ならサーバー側で取り出します。結果は 255 です。

```sql
SELECT ARRAY_AT(d, 0) AS first_byte FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

次の変換は対象の配列がすべて 4 要素の場合だけ使います。最初のメッセージから `[255,216,255,224]` が返ります。長さの異なるメッセージが混在するファイル全体には適用しないでください。

```sql
SELECT CAST(d AS DOUBLE[4]) AS four_bytes FROM READ('/tmp/frame.mcap', 'format=mcap', 'topic=/frame',
    'project.d=data', 'type.d=DOUBLE[16]') LIMIT 1;
```

[クライアントの確認](/ja/dbms-v2/files/read/clients/#variable-array) · [読み取り統計](/ja/dbms-v2/files/read/operations/#source-bytes)

## トピックのメッセージ数を調べる {#count-messages}

Machbase 9.0 Standard Edition でトピックのメッセージ数だけを調べるには、`decode` を省略して `COUNT(*)` を使います。

[MCAP 集計用サンプル](/assets/dbms-v2/ja/9.0/dfq/mcap-count/samples.zip) · [01-count.sql](/assets/dbms-9.0/dfq/mcap-count/01-count.sql) · [02-decode.sql](/assets/dbms-9.0/dfq/mcap-count/02-decode.sql) · [03-filter.sql](/assets/dbms-9.0/dfq/mcap-count/03-filter.sql)

DB サーバーの空の `/srv/dfq/mcap-count` に展開します。[バイト配列の例](#byte-sequence)と同じ `frame.mcap` を使います。
すでに `/tmp` に展開した場合はこのファイルのパスだけを `/tmp/frame.mcap` に変更します。

```sql
SELECT COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/frame.mcap', 'format=mcap', 'topic=/frame'
);
```

結果は **201** です。`/frame` の最初のメッセージには 4 バイト、残りの 200 件にはそれぞれ 4,000 バイトの ROS 2 `uint8[]` 配列が入っています。

上のように 1 トピックの行数だけを集計する場合、Machbase は CDR 配列の長さと範囲を検査した後、使わない配列の TEXT 変換を省略できます。
変換結果が TEXT のサイズ上限内に収まるか判断できない場合は、実際に変換して確認します。

### 全行と値のある行を数え分ける {#count-rows-or-non-null-values}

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

`COUNT(data)` は `data` が NULL の行を除きます。`frame.mcap` は全行に値があるので、結果は 201 です。`nullable.mcap` の `reading` は順に 10、NULL、30 です。

| messages | non_null |
|---:|---:|
| 3 | 2 |

### メッセージのフィールド長で絞り込む {#filter-by-message-field-length}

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

`COUNT(data)` やペイロードに条件があるクエリは、フィールドの値を確認する必要があります。`WHERE`、`JOIN`、`GROUP BY`、または並べ替えを追加すると、単独の `COUNT(*)` と同じ最適化は期待できません。
BINARY の非 NULL 値を数えるには `COUNT(LENGTH(payload))` を使います。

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
| 省略 | トピックのメッセージ数を集計、または解析可能なペイロードのフィールドを照会 | 201 |
| `decode=auto` | 共通メッセージ列とデコード状態の確認 | 201 |
| `decode=none` | ペイロードをデコードせずに共通メッセージ情報を照会 | 201 |

設定によって返す列と検出するエラーが変わります。[破損した本文の例](/ja/dbms-v2/files/read/troubleshooting/#mcap-decode-errors) · [読み取り統計](/ja/dbms-v2/files/read/operations/#source-bytes) · [複数トピックの集計](/ja/dbms-v2/files/read/analysis-load/#mcap-topic-counts)

## MCAP から JPEG と PNG を取り出す {#mcap-images}

[バイナリ実習](/ja/dbms-v2/files/read/#binary-lab)の `robot.mcap` は同じ JPEG と PNG を添付とカメラトピックの両方に格納しています。まず画像の保存場所を確認します。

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

実習用の元ファイル · [front.jpg](/assets/dbms-9.0/dfq/binary/samples/front.jpg) · [rear.png](/assets/dbms-9.0/dfq/binary/samples/rear.png)

| 前方カメラの例 · JPEG | 後方カメラの例 · PNG |
|---|---|
| ![左側が白と黄色で始まる 320×240 の前方カメラ用テストパターン](/assets/dbms-9.0/dfq/binary/samples/front.jpg) | ![左側が紺色と青で始まる 320×240 の後方カメラ用テストパターン](/assets/dbms-9.0/dfq/binary/samples/rear.png) |
| `front.jpg` · 10,016 バイト | `rear.png` · 2,672 バイト |

上の 2 枚はファイルから抽出するテスト用の元画像です。色の帯の順序が異なるので、結果が入れ替わっていれば目で確認できます。内容を厳密に比較するには [Python による検証](/ja/dbms-v2/files/read/clients/#save-images)を使います。
同じ画像が 2 か所にあるため、添付ファイル数とトピックのメッセージ数を足すと各画像を二重に数えてしまいます。

### 添付ファイルを名前で探す {#find-an-attachment-by-name}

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

`SIZE` はバイト数です。`LOG_TIME` は記録時刻、`CREATE_TIME` は作成時刻で単位はナノ秒です。同名の場合は `WHERE` に `AND LOG_TIME = 1700000000000000000` など記録時刻を追加します。

```sql
SELECT DATA
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap', 'target=attachments',
    'type.DATA=BINARY'
)
WHERE NAME = 'front.jpg'
LIMIT 1;
```

### カメラのトピックから画像を 1 枚読み込む {#read-one-image-from-a-camera-topic}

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

最初のメッセージの `data` は JPEG の 10,016 バイトです。CDR ヘッダーと配列長は含みません。2 件目は PNG の 2,672 バイトです。
[Python でファイルを保存する](/ja/dbms-v2/files/read/clients/#save-images) · [BINARY 列に格納する](/ja/dbms-v2/files/read/analysis-load/#camera-binary)

## トピック別にメッセージ間隔を求める {#topic-gap}

[TEXT の実習](/ja/dbms-v2/files/read/analysis-load/#topic-files)の `topics.mcap` は `/motor/left` と `/motor/right` を交互に記録しています。`TOPIC` を TEXT とし、トピックごとに直前の記録時刻を求めます。
例のナノ秒時刻は LONG の範囲内で、トピック内で重複しません。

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

## エラーと対処法 {#errors-and-fixes}

### 未対応のオプション {#unsupported-option}

```sql
SELECT *
FROM READ('/srv/dfq/sensor.mcap',
 'format=mcap',
 'unknown_option=true');
```

`INVALID_OPTION` が発生する例です。`unknown_option` を削除し、[オプション表](#all-format-options)で名前と大文字・小文字を確認します。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/08.sql)

### 形式または選択条件のエラー {#format-or-selection-error}

```sql
SELECT *
FROM READ('/srv/dfq/bad.mcap',
 'format=mcap');
```

`CORRUPT_DATA` エラーが発生します。`bad.mcap` は意図的に破損させたサンプルです。元のファイルを再取得するか、正常な実習ファイルに切り替えて再実行してください。

[エラー例の SQL をダウンロード](/assets/dbms-9.0/dfq/mcap/09.sql)

## 形式別の全オプション {#all-format-options}

| オプション | 既定値 | 許可する値・範囲 | 役割 |
|---|---|---|---|
| `topic` | 未指定 | 形式別の規則を参照 | 大文字・小文字を区別する正確な MCAP トピック名。 |
| `remote_range` | false | true, false | [単一リモートファイルのトピックを範囲指定で読む](/ja/dbms-v2/files/read/remote-read/ranges/#binary)。強い一貫性を選ぶ場合はファイル全体のコピーを使用 |
| `decode` | 未指定 | none,auto | メッセージのデコード方法を明示。省略時の自動 native クエリとは異なります。[省略時と指定時の違い](#count-decode) |
| `sensor` | 未指定 | points,pixels,joints | 解釈済みの points/pixels/joints 配列を選びます。 |
| `names` | 未指定 | CSV の引用規則を使うカンマ区切りのリスト | 元の順序に従って出力列名を指定します。 |
| `type.*` | 未指定 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY | 列ごとの SQL 型。`*` に列名を指定。[バイト配列の読み込み](#byte-sequence) |
| `filename` | false | true / false | 元のファイル名の列を追加 |
| `union_by_name` | true | true / false | 複数入力の列の対応付け。形式ごとの制約を確認 |
| `on_error` | error | error | 完全な行の変換エラーの扱い。MCAP が受け付けるのは error だけで、破損行をスキップできません。 |
| `max_uncompressed_bytes` | 1073741824 | 1–9223372036854775807 | 選択した圧縮チャンク・メンバーを展開するバイト数の上限。 |
| `max_spool_bytes` | 4294967296 | 1–9223372036854775807 | 実行ごとのスプール容量上限（バイト） |
| `parallel` | auto | auto / false（順次実行） | 指定できる組み合わせは下記を参照 |
| `threads` | 未指定 | 1–32 | ワーカー数の上限。形式によっては逐次実行 |
| `sources` | 未指定 | カンマ区切りのリスト。必要に応じて二重引用符を使用 | 順序付きのファイルリスト。位置引数のパスや `source` との併用不可 |

[READ の共通オプション](/ja/dbms-v2/files/read/read-options/)で `mode`、`columns`、`target`、`row`、`field`、`project.*`、`column.*`、`source`、`raw` を確認します。`parallel` があっても実際に並列処理されるかどうかは形式と入力によります。
このファイルで使える操作は [`view=capabilities`](/ja/dbms-v2/files/read/inspect/#inspect-by-task) で確認してください。

## 優先順位と有効な組み合わせ {#precedence-and-allowed-combinations}

- トピック名は大文字と小文字も含めて正確に指定します。
- トピックを選択して `decode` を省略すると、解析できるペイロードが通常の列で返ります。`decode=auto` を明示したときとは[行の構造が異なります](#count-decode)。
- `message_bytes` はシリアライズしたメッセージを、`payload_bytes` はスキーマまたは添付ファイルの元データを返します。
- `parallel=true` には対応していません。

[複数ファイル](/ja/dbms-v2/files/read/multiple-files/#format-rules)を読む場合は同じスキームの URI を列挙します。
glob は通常パスでのみ使用できます。同じトピックのメッセージを列に展開する場合は、ファイル間のフィールド型の互換性を確認します。

## 型、構造、表現の詳細な規則 {#type-structure-and-representation-rules}

MCAP は複数のトピックのメッセージを格納する記録ファイルです。ファイルを開き、トピック一覧で名前を確認してそのトピックを指定すると、メッセージのフィールドを SQL の列として読み込めます。

上のファイル構造と例 1～7 は付属の sensor.mcap を使用しています。別のファイルでは実際のトピック名と列名に置き換えてください。既定の一覧取得ではペイロードを解析しません。
topic だけを指定した場合は、対応するペイロードをフィールドごとの列に展開します。

### まずファイル内のメッセージを確認する {#check-messages-in-the-file-first}

オプションを省略すると、**1 メッセージが 1 行**になります。ペイロードを解析せず、トピック、時刻、型、元データへの参照を返します。複数のトピックが混在したり、一部の型にデコーダーがなかったりしてもファイルを調べられます。
形式はファイルの内容から自動検出します。必要なら `'format=mcap'` で固定できます。`profile=mcap.standard@1` も形式だけを固定し、トピックやメッセージのスキーマは固定しません。

出力はファイルに記録された順です。`LOG_TIME` が増加するとは限りません。時刻順に並べるには SQL の `ORDER BY LOG_TIME` を使います。
複数のファイルも指定したソースの順に読み込まれ、時刻順に自動でマージされることはありません。

実習用の sensor.mcap には /sensor トピックの JSON メッセージが 5 件入っています。メッセージをシリアライズしたペイロードと MCAP ファイル全体の元のバイト列は異なります。
提供する SQL の実行結果は各例の結果表で確認できます。

既定のクエリでは `DATA` が NULL、状態が `NOT_DECODED` になります。元のメッセージの値が NULL という意味ではありません。`_REFS` を使うと元のペイロードを取得できます。

### トピックを選択してフィールドを列として取得する {#select-a-topic-to-read-its-fields-as-columns}

まずトピックの一覧を確認します。

`topic=` だけを指定すると、対応するメッセージの最上位フィールドが SQL の列として返ります。

この実習の JSON メッセージには id=1～5 と v=10～50 が入っており、どちらの列も LONG です。文字列は TEXT、ネストしたオブジェクトと配列は正規 JSON を格納した TEXT 列で返ります。
SQL 型は文の準備時に決まります。先頭行が小さいからといって、初めは JSON で返し、途中から TEXT に切り替えることはありません。TEXT の上限は UTF-8 で 64 MiB です。

トピック名は大文字と小文字を区別して完全一致で指定します。`/joint_states` と `joint_states` は別の名前です。公開サンプルには `io_teleop/joint_states` のように先頭に `/` がないトピックもあります。

すべての列に別名を付けるには `names=` を使います。元の列順で、列数と同じ数の別名を指定してください。

同じトピックに互換性のないスキーマが混在すると、native クエリは `SCHEMA_CHANGED` を返します。フィールド名が同じでも配列長やネストしたフィールドの型が異なると互換性がない場合があります。
コメント、既定値、型の別名だけが違う場合は実際の型構造を比較します。

### 大きな画像の小さなフィールドだけを読み込む {#read-only-small-fields-from-a-large-image}

大きなバイト配列も既定では TEXT に正規 JSON で表現されます。JSON の数値配列は元のバイト配列より大きくなることがあります。`project` で必要なフィールドだけを指定すれば、出力サイズと作業メモリを抑えられます。
64 MiB を超える値は元データまたは canonical 形式のチャンクで取得します。

文字列の列が TEXT として記述されることがあります。MIN など VARCHAR 引数が必要な SQL 関数では、実際の値が収まる十分な長さを指定して先に変換してください。
たとえば format が jpeg なら 4 文字を保持できる長さを指定します。

`CompressedImage` の `format` と圧縮済みの画像バイト列は取得できます。JPEG や PNG を画素にデコードする機能はありません。

### 全体の一覧で解析結果も確認する {#include-decoded-values-in-the-full-list}

`decode=auto` は既定の共通列を維持しながら、対応するメッセージの内容を解析します。`topic=/sensor` と組み合わせると、そのトピックだけを共通列で返します。

メッセージが未対応の型だったり、ペイロードが不正だったりしても、既定の一覧と元のバイト列は取得できます。`decode=auto` はメッセージごとに状態と理由を返します。
native のフィールド取得や明示的に指定したセンサーの解釈に失敗した場合はエラーになります。コンテナ構造、CRC、I/O、メモリ、キャンセルのエラーはメッセージの状態に置き換えず、エラーとして返します。

共通列での状態のパスは `_META.mcap` です。`columns=envelope` で READ の共通 envelope を要求した場合、同じ MCAP 拡張情報は `_META.extensions.mcap` にあります。

### DATA とネイティブ列の SQL 型 {#sql-types-for-data-and-native-columns}

TEXT で返しても元の論理 kind、ソースの型、配列の shape は保持されます。たとえば配列を TEXT で読み込んでも、`_META.types` で元の配列型が文字列型に変わることはありません。

SQL の JSON 型が必要な場合は、type.フィールド名=JSON を明示します。次の例ではオブジェクトのフィールド名を obj とします。

`type.フィールド=...` は自動選択より優先されます。project で改名した列は `project.payload=obj`、`type.payload=JSON` のように別名で指定します。
論理 DATA に明示できる型は TEXT と JSON です。上限は JSON が 32,768 バイト、TEXT が 67,108,864 バイトです。
実際の SQL 型と列サイズは `mode=inspect, view=columns` で確認できます。

### TEXT 内の JSON フィールドを取り出す {#extract-a-json-field-from-text}

MCAP の TEXT 形式のオブジェクトと配列には JSON_EXTRACT、JSON_EXTRACT_STRING、JSON_EXTRACT_TEXT、JSON_EXTRACT_INTEGER、JSON_EXTRACT_DOUBLE を使えます。

たとえば配列を選択すると [1,2,true] のようにシリアライズした TEXT が返ります。`JSON_EXTRACT_TEXT` は JSON 文字列なら引用符を外した内容を、オブジェクトや配列ならシリアライズした JSON を返します。
不正な JSON や存在しないパスはエラーです。`JSON_EXTRACT_STRING` は従来どおり存在しないパスで NULL を返します。文字列を返す関数の出力上限を超えるとエラーになり、自動的に参照には切り替わりません。

既存の 2 つの VARCHAR 関数は、TEXT 入力を受け付ける場合も戻り値の上限が変わりません。INTEGER と DOUBLE も従来の数値変換範囲を維持します。
READ が大きな整数の原文を保持しても、すべての JSON 数値関数でその整数を正確に抽出できるとは限りません。

### NULL、空の値、内部の NUL を区別する {#distinguish-null-an-empty-value-and-an-embedded-nul}

nodes はオブジェクトや配列の DATA を省略し、子ノードを別々に返します。native クエリのオブジェクトと配列の表現規則は nodes のコンテナ行にはそのまま適用しません。

明示的に JSON を指定した場合の NULL の扱いは従来どおりです。共通列の messages の DATA にある JSON の null は SQL NULL です。
envelope、elements、nodes のスカラーの JSON null は `null` の JSON バイト列として表現します。

新しい `JSON_EXTRACT_TEXT` は JSON 文字列内の NUL も保持し、長さに含めます。a、NUL、b の順に並んだ文字列なら長さは 3 バイトです。`JSON_EXTRACT` と `JSON_EXTRACT_STRING` の文字列処理は従来どおりで、この例では NUL の前の 1 バイトを返します。
MCAP 文字列を直接 native の TEXT で読み込む場合、内部に NUL があれば従来どおりエラーになります。

CLI や JDBC などのクライアントで NUL を含む値を読み込むときも、返された長さを使います。TEXT 入力に対応するのは上の 5 関数で、ほかの JSON 関数まで対象が広がるわけではありません。
文字列から数値への変換も従来の規則に従います。たとえば `JSON_EXTRACT_DOUBLE` は文字列 `bad` を 0.0 に変換しますが、指数が範囲外なら NULL を返す場合があります。
数値文字列の妥当性の検証には使わないでください。

### スキーマ、添付ファイル、メタデータを確認する {#inspect-schemas-attachments-and-metadata}

- `topics` はチャネルごとに 1 行、`schemas` はスキーマ ID ごとに 1 行を返します。Summary に繰り返し現れる同じ定義は 1 回だけ出力します。
- スキーマの `DATA` は、表現できる場合に元の UTF-8 テキストを JSON 文字列として返します。バイナリスキーマや大きな定義は参照を使って取得します。
- 添付ファイルは説明とサイズを返します。実際の内容は元のペイロードとして取得します。
- Metadata は元のレコードのキーと値の組ごとに 1 行を返します。

ファイルに対する `DESC` は、オプションなしの既定のクエリが返す共通列を表示します。

特定のトピックのフィールド型は次のように確認します。

`mode=schema` の `DETAILS` は READ が生成する固定の JSON 列です。`type.details=json` はこの列の型を指定するものではなく、元の MCAP データで details という列を探します。
該当する列がなければ `MCAP type.* names an absent output column` エラーになります。DETAILS を取得するときは type オプションを省略してください。

トピックを省略すると既定の共通メッセージ列のスキーマを表示します。フィールド定義が SQL の JSON セル上限を超えると、DETAILS の type.locator に定義全体を取得するための参照が返ります。
ロケーターの raw_canonical の再取得用 SQL で全体を読み込めます。フィールドごとの列名と SQL 型だけが必要なら、上の inspect/columns が便利です。

### ネストしたフィールドとセンサー配列にアクセスする {#access-nested-fields-and-sensor-arrays}

`row=` は選択したターゲットとトピックの結果内での **0 から始まるメッセージの通し番号**です。MCAP の `SEQUENCE` の値やタイムスタンプとは区別してください。
複数のファイルでは選択結果全体での通し番号です。`field=` には READ の SQL 形式のパスを使います。

行を指定して dimensions で選択した配列のサイズを確認します。空の配列は extent が 0 の軸を返し、スカラーは軸を返しません。

envelope の `_META.types` には元のフィールドパスを使います。SQL の列に別名を付けても元のパスは変わりません。フィールド数の多いオブジェクトで個別の注釈が処理上限を超える場合は、オブジェクト全体の注釈を返し、`_META.extensions.mcap.type_coverage` に `root_only_size_limit` と表示します。
明示的に選択した配列の shape は別途取得できます。

センサーの配列を点、画素、関節のオブジェクトとして扱うには `sensor=` を指定します。`decode=auto`、`target=messages` と、明示的な `row=` が必要です。

たとえば PointCloud2 メッセージに `{x:1,y:2,z:3,intensity:0.5}` と `{x:2,y:4,z:6,intensity:0.5}` の 2 点があるとき、保存時のパディングは点の属性に含まれません。
mono8 Image の画素値や、JointState の left/right という名前と position の値 0.5/1.0 も元の宣言に従って解釈します。
velocity や effort が空の場合は次の規則で判別します。

PointCloud2 は元の `fields` の名前、offset、datatype、count と、点および行の間隔を使います。x/y/z があるとは限りません。
Image の画素は行優先で、複数のチャネルは元のエンコーディング順に返されます。JointState でオプションの配列が空の場合、各関節の値は NULL になり、元の配列が空だったことがメタデータに記録されます。

画素の解釈に対応するのは `mono8`、`mono16`、`rgb8`、`bgr8`、`rgba8`、`bgra8`、`16UC1`、`32FC1` です。
ほかのエンコーディングでもメッセージのフィールドと元の data は保持されます。

### 元のバイト列と大きな値をチャンクで読む {#read-raw-bytes-and-large-values-in-chunks}

たとえば 20 バイトのペイロードを 7 バイトのチャンクで読むと、7、7、6 バイトに分かれます。`_OFFSET` はこの**返されたバイト列内の位置**です。
圧縮された MCAP ファイル内の物理オフセットと混同しないでください。メッセージをデコードできない場合も元のバイト列は取得できます。`message_bytes` はメッセージ全体を対象とし、任意の下位 `field` をシリアライズしたバイト列を抽出する機能ではありません。

既定の TEXT の上限は 64 MiB、明示した JSON の上限は 32 KiB です。native や project の値が TEXT の上限を超えると `LIMIT_EXCEEDED` エラーになります。
共通列と論理 DATA では従来の参照パスを使います。native や project で明示的に指定した JSON の上限を超えた場合もエラーです。さらに大きな値は上記のチャンク取得を使います。
NaN と Infinity は JSON の数値で表せないので、canonical 変換では明示的にエラーが返ります。この場合はメッセージの元のバイト列を取得できます。
元のパディングと IEEE のビット列はそのまま保持されます。

### 同じ原データの再取得と strong スナップショット {#read-the-same-source-again-with-a-strong-snapshot}

READ_SQL はそのまま実行できるクエリです。READ_TOKEN が発行されたら、[READ 共通の再取得手順](/ja/dbms-v2/files/read/inspect/)に従って実際に発行されたトークンで実行します。

`_REFS` にもクエリの引数と SQL 例があります。操作名はメッセージの原文が `raw_message`、スキーマと添付ファイルの原文が `raw_payload`、正規 JSON が `raw_canonical` です。
参照にはソース集合、topic、target、row、field、表現、明示した型、マッピングとソースの整合性チェックが保持されます。

自動 TEXT 選択の規則はマッピングのフィンガープリントに含まれます。以前の JSON を既定とする規則で発行したトークンや `source.expected_mapping` が新しい規則と異なる場合、`MAPPING_CHANGED` エラーになります。
古いマッピングのまま出力型だけが変わることはありません。現在の環境で参照を再発行し、JSON 型が必要なら `type.フィールド=JSON` を明示してください。

`source.consistency=strong` は選択したソース集合のスナップショットを使います。

- 実行中の残りの行と、同じ実行内での再スキャンは、固定されたスナップショットから読み込みます。
- 次の実行時や発行済みの参照による再取得時には、最初に選択したファイルの変更や削除を確認します。
- 後から glob に一致したファイルを、既存のプリペアドステートメントや参照のソース集合に混ぜないでください。独立して新たに実行する READ には追加ファイルを含められます。

### 対応範囲と制限 {#supported-features-and-limits}

64 MiB は結果の 1 セルに対する表現の上限で、クエリのメモリ予算とは別です。結果セルに加え、入力、解析した DOM、シリアライズ用バッファ、ほかの列も `MAX_QPX_MEM` を消費するため、64 MiB 以下の値でも予算が不足すると失敗することがあります。
予算、I/O、キャンセルのエラーは参照行に置き換えず、そのまま返します。

大きな値を読み込むときは、セッションの実行メモリ上限を指定できます。たとえば 512 MiB に設定しても、ファイルやクエリによっては不足することがあります。

ROS 2 の整数はネイティブ型で SQL NULL 用に予約した値と競合することがあります。たとえば INT64 の最小値 `-9223372036854775808` は LONG で、UINT64 の最大値 `18446744073709551615` は ULONG で NULL の予約値です。
元の数値を暗黙に NULL に変換せず、エラーで通知します。これらの値も読み込むには明示的に型を変更します。

通常の int64 と uint64 のフィールドはそれぞれ LONG と ULONG で読み込みます。予約値を含む整数の全範囲が必要なら `type.列=DECIMAL(20,0)` を使います。
時刻のメタデータは初めから DECIMAL(20,0) で返すため、uint64 の全範囲を保持できます。文字列内の NUL、大きな JSON、非有限の浮動小数点値など、native 表現に制約がある場合は元データや envelope から取得します。

## 関連項目 {#related-pages}

- [構造と列の確認](/ja/dbms-v2/files/read/inspect/)
- [構造化された値と元データの抽出](/ja/dbms-v2/files/read/extract/)
- [権限と運用](/ja/dbms-v2/files/read/operations/)
