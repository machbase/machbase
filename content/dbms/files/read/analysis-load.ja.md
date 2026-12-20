---
type: dbms
title: ファイルの分析とテーブルへの取り込み
weight: 80
toc: true
description: センサー記録を集計して保存済みの履歴と時刻を合わせ、必要な列や画像だけをテーブルに保存します。
nextstep: ingestion/validate-load
aliases:
  - /dbms/dfq/analysis-load/
  - /dbms-9.0/dfq/analysis-load/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-figure "file" >}}

ファイルから取得した測定値を先に確認し、キー、時刻、件数が合ってから保存します。特に**同じ機器のすべての履歴**と**基準時刻までの最新 1 件**では検索条件が異なります。

| 目的 | 必要な実習資料 |
|---|---|
| センサーの CSV と JSON を ID で結合 | [基本ファイル一式](/assets/dbms/ja/9.0/dfq/samples.zip) |
| ファイルの基準時刻に対応する DB の実測値を検索 | [配列と時系列結合](#read-storage-join) |
| データを検証して取り込む | [保存先の検査](/ja/dbms/ingestion/validate-load/)と[取り込み実習](#store-selected) |
| ラインごとに直前の測定値との差を計算 | [トピック別の CSV](#topic-files) |
| カメラ画像を保存 | [実画像を含む MCAP](#camera-binary) |

## 必要な範囲だけをファイルから取得する {#read-analysis}

DB サーバーに `sensor.csv` と `sensor.json` を用意し、`/srv/dfq` に置いてください。この 2 つのクエリではテーブルを作成しません。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG') WHERE id>=3;
SELECT A.id,A.v,B.label FROM READ('/srv/dfq/sensor.csv') A
 JOIN READ('/srv/dfq/sensor.json') B ON A.id=B.id ORDER BY A.id;
```

最初の集計では id 3、4、5 の値 30、40、50 を合計するので `N=3`、`TOTAL=120` です。JOIN では id で一致した 5 行が返ります。
大きな 2 ファイルの結合にはメモリが必要です。先に範囲を絞り、実行計画と利用可能なリソースを確認してください。

## ファイルの観測データを保存済みのテーブルと結合する {#read-storage-join}

機器の履歴が複数件あると、`LEFT JOIN` は同じキーの候補をすべて結合します。`ASOF JOIN` はファイルの観測時刻以前で最新の 1 行を選びます。
ここでは機器ごとの履歴が 1 件なので、結果は一致します。[実習ファイル一式](/assets/dbms/ja/9.0/array-read/samples.zip)をダウンロードし、専用 DB を使って、[anchors.csv](/assets/dbms-9.0/array-read/anchors.csv) と [payload.jsonl](/assets/dbms-9.0/array-read/payload.jsonl) をサーバー上の `/srv/dfq/array-read/` に置きます。
サーバーの実行アカウントに読み取り権限が必要です。別の場所に置いた場合は SQL のパスも変更してください。

<figure class="dbms-figure">
<figcaption>ファイルの観測時点から同じロボットの直前の波形を探す</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="1 秒に記録した機器 A、B の波形を 2 秒のファイル観測と結合します。機器 C にはそれ以前の記録がありません。" viewBox="0 0 760 232" xmlns="http://www.w3.org/2000/svg">
<title>ロボット 3 台のファイル時刻と DB 実測時刻</title>
<text x="219" y="29" class="flow-label">DB 記録 · 00:00:01</text>
<text x="485" y="29" class="flow-label">ファイル · 00:00:02</text>
<text x="655" y="29" class="flow-label">結果</text>
<g stroke="var(--chart)" stroke-width="2" stroke-dasharray="4 5" fill="none"><path d="M219 43 V211 M485 43 V211"/></g>
<g fill="var(--wash)"><rect x="99" y="51" width="240" height="37" rx="6"/><rect x="99" y="108" width="240" height="37" rx="6"/><rect x="99" y="165" width="240" height="37" rx="6"/></g>
<g stroke="var(--a)" fill="none" stroke-width="2"><path d="M485 70 H341 m7 -6 -7 6 7 6 M485 127 H341 m7 -6 -7 6 7 6"/></g>
<path d="M485 184 H341" stroke="var(--dim)" fill="none" stroke-width="2" stroke-dasharray="5 5"/>
<g fill="var(--b)"><circle cx="485" cy="70" r="6"/><circle cx="485" cy="127" r="6"/><circle cx="485" cy="184" r="6"/></g>
<text x="53" y="76">robot-a</text><text x="53" y="133">robot-b</text><text x="53" y="190">robot-c</text>
<text x="219" y="76">ID 1 · [10, NULL, 30]</text><text x="219" y="133">ID 2 · []</text><text x="219" y="190" class="flow-detail">記録なし</text>
<text x="655" y="76">要素 3 個</text><text x="655" y="133">空配列 · 長さ 0</text><text x="655" y="190">該当なし · NULL</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>robot-a</strong><br>直前の波形 [10, NULL, 30] · 長さ 3</div>
<div><strong>robot-b</strong><br>直前の波形 [] · 長さ 0</div>
<div><strong>robot-c</strong><br>履歴なし · NULL</div>
</div>
<p>2024 年 1 月 1 日の UTC 時刻です。基準時刻からさかのぼって同じキーの実測値を選びます。空配列と履歴なしでは結果が異なります。</p>
</figure>

[全 SQL](/assets/dbms-9.0/array-read/read-join.sql)を`machsql -f read-join.sql`で実行します。

```sql
CREATE LOG TABLE M89_READ_HISTORY(ID LONG, DEVICE VARCHAR(32), TM DATETIME, A DOUBLE[65536]);
INSERT INTO M89_READ_HISTORY VALUES(1,'robot-a',FROM_TIMESTAMP(1704067201000000000),[10.0,NULL,30.0]);
INSERT INTO M89_READ_HISTORY VALUES(2,'robot-b',FROM_TIMESTAMP(1704067201000000000),[]);
EXEC TABLE_FLUSH(M89_READ_HISTORY);
SELECT L.ID, R.ID AS HISTORY_ID, ARRAY_LENGTH(R.A) AS N
FROM READ('/srv/dfq/array-read/anchors.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tm=DATETIME','timezone=UTC') L
LEFT JOIN M89_READ_HISTORY R ON L.DEVICE=R.DEVICE
ORDER BY L.ID;
SELECT L.ID, R.ID AS HISTORY_ID, ARRAY_LENGTH(R.A) AS N
FROM READ('/srv/dfq/array-read/anchors.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tm=DATETIME','timezone=UTC','source.consistency=strong') L TIMESTAMP(TM)
ASOF JOIN M89_READ_HISTORY R TIMESTAMP(TM)
ON L.DEVICE=R.DEVICE TIE LAST BY R.ID
WITH PROVENANCE AS P ORDER BY L.ID;
SELECT ID, ARRAY_LENGTH(PAYLOAD) AS N, ARRAY_VALID_MASK(PAYLOAD) AS MASK
FROM READ('/srv/dfq/array-read/payload.jsonl','format=jsonl','project.id=id','type.id=LONG',
          'project.payload=payload','type.payload=DOUBLE[65536]') ORDER BY ID;
DROP TABLE M89_READ_HISTORY;
```

| ファイル内の観測 ID | 保存された行の ID | 長さ N |
|---|---|---|
| 1 | 1 | 3 |
| 2 | 2 | 0 |
| 3 | NULL | NULL |

LEFT と ASOF はともに上の 3 行を返します。2 行目で一致した値は空配列、3 行目には一致する機器がありません。ASOF は同じ機器の基準時刻以前の最新行を選び、同時刻の候補は `TIE LAST BY R.ID` で決めます。
JSONL のクエリで得られる長さは 3、0、SQL NULL で、先頭のマスクは 16 進数の `05` です。[エラー確認用 SQL](/assets/dbms-9.0/array-read/array-errors.sql) と[不正な要素を含む JSONL](/assets/dbms-9.0/array-read/bad-payload.jsonl) で、リストの上限と変換エラーを確認してください。

相対ティックを読むときは CSV の `type.tick=LONG` で整数値を保持します。VIEW で `FROM_TIMESTAMP(1699999999999999997 + tick * 4) AS TM` として原点と 4 ns 単位を適用し、JOIN 入力に `TIMESTAMP(TM)` を指定します。
別の実行のデータが混ざらないよう、機器とセッションの両方を結合条件に含めます。READ 同士を結合するときも READ と LOG または TAG を結合するときも同じ方法で時間軸を指定します。
選択規則は[時系列 JOIN](/ja/dbms/query/joins/)を確認してください。

### 相対ティックを TAG の時間軸に合わせる {#align-relative-ticks-with-the-tag-time-axis}

[ticks.csv](/assets/dbms-9.0/array-read/ticks.csv)を同じサーバーパスに保存し、 [全 SQL](/assets/dbms-9.0/array-read/relative-join.sql)を実行します。

```sql
CREATE TAG TABLE M89_READ_TAG(DEVICE VARCHAR(32) PRIMARY KEY, TM DATETIME BASETIME,
                             ID LONG, SESSION_ID VARCHAR(32));
INSERT INTO M89_READ_TAG VALUES('robot-a',FROM_TIMESTAMP(1699999999999999997),101,'run1');
EXEC TABLE_FLUSH(M89_READ_TAG);
CREATE VIEW M89_READ_TICKS AS
SELECT ID,DEVICE,SESSION_ID,FROM_TIMESTAMP(1699999999999999997+TICK*4) AS TM
FROM READ('/srv/dfq/array-read/ticks.csv','format=csv','auto_detect=false',
          'type.id=LONG','type.tick=LONG');
SELECT L.ID, TO_TIMESTAMP(L.TM) AS TARGET_NS, R.ID AS HISTORY_ID
FROM M89_READ_TICKS L TIMESTAMP(TM)
ASOF JOIN M89_READ_TAG R ON L.DEVICE=R.DEVICE AND L.SESSION_ID=R.SESSION_ID
TOLERANCE 4ns ORDER BY L.ID;
DROP VIEW M89_READ_TICKS;
DROP TABLE M89_READ_TAG;
```

ファイルの 2 行の TARGET_NS はどちらも 1700000000000000001 です。1 行目はちょうど 4 ns 差の保存済み ID 101 を選びます。
2 行目はセッションが異なるため HISTORY_ID が NULL です。TAG の BASETIME がデフォルトの時間軸になります。

<a id="store-selected"></a>

## 必要なデータだけを保存する {#store-only-the-data-you-need}

4 列のうち `id` と `v` だけを選んで TRANSACTION テーブルに取り込み、件数と合計を確認した後で実習テーブルを削除します。同じ名前が未使用の実習用 DB で実行してください。
外部から受け取ったファイルはあらかじめ[取り込み前の検証](/ja/dbms/sql/syntax/validate/)を実施します。

```sql
CREATE TRANSACTION TABLE DFQ_SENSOR(ID LONG PRIMARY KEY,V LONG);
INSERT INTO DFQ_SENSOR SELECT id,v FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG');
SELECT COUNT(*),SUM(v) FROM DFQ_SENSOR;
DROP TABLE DFQ_SENSOR;
```

件数は 5、合計は 150 です。ファイルの読み込みと対象 DB へのコミットは別の処理で、保存先の型、キー、DML、トランザクションの規則が適用されます。
既存の業務テーブルへの再取り込みは事前に検証し、[拒否された行](/ja/dbms/files/read/troubleshooting/#load-errors)は同じ DB 接続で調べてください。

## 長い TEXT 値を分析する {#analyze-long-text-values}

```sql
SELECT id,LENGTH(label),SUBSTR(label,1,6),UPPER(label)
FROM READ('/srv/dfq/sensor.csv','type.label=TEXT') ORDER BY id;
```

TEXT は LENGTH、LOWER/UPPER、SUBSTR、SUBSTRING_INDEX、INSTR、TRIM/LTRIM/RTRIM、REPLACE、LPAD/RPAD、文字列の連結に対応します。
TEXT 全体の並べ替え、グループ化、DISTINCT を使えますが、すべての関数や Cluster Edition への対応を意味するものではありません。
バイト位置と NULL の規則は従来どおりです。実際に空の TEXT と SQL NULL は COUNT や LENGTH でも区別します。TEXT の結果は最大 64 MiB で、CSV のレコード全体の上限は別に適用されます。

TEXT Top-N は LIMIT+OFFSET 件の候補を保持しますが、全入力の比較コストは残ります。メモリの上限によっては一時ディスクを使います。
小さな LIMIT でも、ファイルの読み込み、スキーマ推定、全体の並べ替えのコストがすべてなくなるわけではありません。

## ファイルから読んだ TEXT で行を分ける {#topic-files}

[実習ファイル一式](/assets/dbms/ja/9.0/time-series-sql/text-partition/samples.zip) · [07-dfq.sql](/assets/dbms-9.0/time-series-sql/text-partition/07-dfq.sql)

DB サーバーの空の `/srv/dfq/text-partition` に展開します。CSV と JSON には同じ測定値があります。長い共通パスの末尾が `left` と `right` に分かれます。`type.topic=TEXT` で読み、値全体をキーにします。

```sql
SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;

SELECT id, reading,
       LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS prev_value
FROM READ('/srv/dfq/text-partition/topics.json',
          'format=json', 'type.topic=TEXT')
ORDER BY id;
```

| id | reading | prev_value |
|---:|---:|---:|
| 1 | 25 | NULL |
| 2 | 80 | NULL |
| 3 | 27 | 25 |
| 4 | 85 | 80 |

パスごとの行番号には `ROW_NUMBER` を使います。両方とも 1 から始まり、ID 順では 1、1、2、2 になります。

```sql
SELECT id, ROW_NUMBER() OVER (PARTITION BY path ORDER BY id) AS rn
FROM READ('/srv/dfq/text-partition/paths.csv',
          'format=csv', 'header=true', 'type.path=TEXT')
ORDER BY id;
```

[MCAP トピック別のメッセージ間隔](/ja/dbms/files/read/formats/mcap/#topic-gap) · [TEXT の比較規則](/ja/dbms/sql/syntax/window-function-over-syntax/#text-partition)

### ファイルからトピック別の変化量を求める {#file-lag-delta}

[11-files.sql](/assets/dbms-9.0/time-series-sql/window-expression/11-files.sql)

上の `topics.csv` で同じトピックの直前の値を直接引きます。ID 順の `diff` は NULL、NULL、2、5 です。

```sql
SELECT id, reading,
       reading - LAG(reading, 1) OVER (PARTITION BY topic ORDER BY id) AS diff
FROM READ('/srv/dfq/text-partition/topics.csv',
          'format=csv', 'header=true', 'type.topic=TEXT')
ORDER BY id;
```

[ウィンドウ式と旧バージョンの例](/ja/dbms/sql/syntax/window-function-over-syntax/#window-expressions)

## MCAP でトピック別のメッセージ数を求める {#mcap-topic-counts}

[集計実習](/ja/dbms/files/read/formats/mcap/#count-messages)の `topics.mcap` には 2 台のモーターのメッセージが混在します。`target=messages` でメッセージ行を選び、`topic` でグループ化します。

```sql
SELECT topic, COUNT(*) AS n
FROM READ(
    '/srv/dfq/mcap-count/topics.mcap', 'format=mcap', 'target=messages'
)
GROUP BY topic
ORDER BY topic;
```

| topic | n |
|---|---:|
| /motor/left | 2 |
| /motor/right | 2 |

`target=topics` はチャンネル一覧を返します。件数は上のようにメッセージ行で集計します。同じファイルで[トピック別の記録間隔](/ja/dbms/files/read/formats/mcap/#topic-gap)も計算できます。

[05-topic.sql](/assets/dbms-9.0/dfq/mcap-count/05-topic.sql)

## カメラ画像を BINARY 列に保存する {#camera-binary}

[実習用 MCAP](/ja/dbms/files/read/formats/mcap/#mcap-images) のカメラトピックの画像 2 枚を LOG テーブルに 1 枚ずつ保存します。
実習用 DB の未使用のテーブル名を選んでください。

```sql
CREATE LOG TABLE DOC_CAMERA (image BINARY);

INSERT INTO DOC_CAMERA
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
);

SELECT COUNT(*) AS cnt, MIN(LENGTH(image)) AS smallest,
       MAX(LENGTH(image)) AS largest
FROM DOC_CAMERA;
```

| cnt | smallest | largest |
|---:|---:|---:|
| 2 | 2672 | 10016 |

[SDK](/ja/dbms/files/read/clients/#save-images) から `SELECT image FROM DOC_CAMERA` で各行を取得し、元の SHA-256 と比較します。
確認後は実習で作成したテーブルだけを削除します。

```sql
DROP TABLE DOC_CAMERA;
```

## DFE · COPY {#dfe--copy}

SELECT の結果を 1 つのローカルファイルや S3 オブジェクトに保存する場合、または 1 回の HTTPS アップロードで送る場合は COPY を使います。

[DFQ と DFE によるファイル変換](/ja/dbms/files/export/conversion/)

## ロード方法を選ぶ {#load-method}

そのまま取り込むなら [COPY FROM FILE](/ja/dbms/sql/syntax/copy-syntax/#copy-from)、変換・結合・集計には [INSERT SELECT](/ja/dbms/sql/syntax/dml-syntax/#insert-select) を使います。
どちらも[検証と再処理](/ja/dbms/ingestion/validate-load/)に対応します。
