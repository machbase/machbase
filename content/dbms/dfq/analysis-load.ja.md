---
type: docs
title: '12.8 分析とテーブルへの取り込み'
weight: 80
toc: true
aliases:
  - /dbms-9.0/dfq/analysis-load/
---

{{< dbms_since "v9.0.0" >}}

READ結果にWHERE、集約、JOIN、ソートを適用できます。内容を確認し、必要になった時点で
テーブルに保存します。ファイルの照会自体ではDBテーブルは作られません。

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG') WHERE id>=3;
SELECT A.id,A.v,B.label FROM READ('/srv/dfq/sensor.csv') A
 JOIN READ('/srv/dfq/sensor.json') B ON A.id=B.id ORDER BY A.id;
```

最初の集計はN=3、TOTAL=120です。JOINはidで一致する5行です。大きな2ファイルのJOINが
メモリを使わず全データを処理するわけではありません。範囲を絞り、計画とリソースを確認します。

## ファイルの観測と保存テーブルを結合する {#read-storage-join}

ファイルの観測時刻を基準に、装置ごとの直前の保存値を取得します。
[実習資料一式](/assets/dbms-9.0/array-read/samples.zip)をダウンロードしてください。
専用実習DBを使い、[anchors.csv](/assets/dbms-9.0/array-read/anchors.csv)と
[payload.jsonl](/assets/dbms-9.0/array-read/payload.jsonl)をサーバーの
`/srv/dfq/array-read/`に保存します。実行アカウントにこのパスの読み取り権限が必要です。
別のパスに置いた場合はSQLのパスも変更します。

[全SQL](/assets/dbms-9.0/array-read/read-join.sql)を`machsql -f read-join.sql`で実行します。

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

| ファイル観測ID | 保存行ID | 長さN |
|---|---|---|
| 1 | 1 | 3 |
| 2 | 2 | 0 |
| 3 | NULL | NULL |

LEFTとASOFは、ともにこの3行を返します。2行目は一致した保存値が空配列で、3行目には
一致する装置がありません。ASOFは同じ装置でファイルの基準時刻以下の最新保存行を
選びます。同時刻の候補は`TIE LAST BY R.ID`で選択します。
JSONLの長さは3、0、SQL NULLで、最初のマスクは16進数`05`です。
[意図的なエラーSQL](/assets/dbms-9.0/array-read/array-errors.sql)と
[不正要素のJSONL](/assets/dbms-9.0/array-read/bad-payload.jsonl)でリスト上限と
変換診断を確認できます。

相対tickを読むときはCSVの`type.tick=LONG`で整数を保持します。VIEWで
`FROM_TIMESTAMP(1699999999999999997 + tick * 4) AS TM`とし、原点と4ns単位を適用してから
JOIN入力に`TIMESTAMP(TM)`を指定します。別の実行のデータを混ぜないよう、装置とセッションを
ONに含めます。READ同士、READとLOG/TAGで同じ時間軸指定を使います。
選択規則は[時系列JOIN](../../time-series-sql/joins/)を参照してください。

### 相対tickをTAGの時間軸に合わせる

[ticks.csv](/assets/dbms-9.0/array-read/ticks.csv)を同じサーバーパスに保存し、
[全SQL](/assets/dbms-9.0/array-read/relative-join.sql)を実行します。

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

2行のTARGET_NSは1700000000000000001です。1行目は差がちょうど4nsの保存ID 101を選択します。
2行目はセッションが違うためHISTORY_IDがNULLです。TAGのBASETIMEが既定時間軸です。

## 必要なデータだけを保存する

同名オブジェクトがない専用実習DBで実行します。

```sql
CREATE TRANSACTION TABLE DFQ_SENSOR(ID LONG PRIMARY KEY,V LONG);
INSERT INTO DFQ_SENSOR SELECT id,v FROM READ('/srv/dfq/sensor.csv',
 'type.id=LONG','type.v=LONG');
SELECT COUNT(*),SUM(v) FROM DFQ_SENSOR;
DROP TABLE DFQ_SENSOR;
```

集計は5と150です。対象テーブルの型、キー、DML、トランザクション規則に従います。
ファイル読み取りと対象DBへのコミットは別の処理です。既存業務テーブルへは、
検証せずに繰り返し取り込まないでください。

## 長いTEXTを分析する

```sql
SELECT id,LENGTH(label),SUBSTR(label,1,6),UPPER(label)
FROM READ('/srv/dfq/sensor.csv','type.label=TEXT') ORDER BY id;
```

TEXTの文字列操作はLENGTH、LOWER/UPPER、SUBSTR、SUBSTRING_INDEX、INSTR、
TRIM/LTRIM/RTRIM、REPLACE、LPAD/RPAD、連結に対応します。TEXT全体のソート、グループ、
DISTINCTに対応しますが、全関数やClusterへの対応を意味しません。従来のバイト位置と
NULL規則を維持します。実際の空TEXTとSQL NULLはCOUNTやLENGTHでも区別します。
TEXT結果の上限は64 MiBで、CSVのレコード全体の予算は別途適用します。

TEXT Top-NはLIMIT+OFFSET件の候補を保持しますが、全入力の比較コストは残ります。
メモリ予算によって一時ディスクを使います。小さなLIMITでも、ファイル読み取り、
スキーマ推論、全体ソートのコストがすべてなくなるわけではありません。

## ファイルから読んだ TEXT で行を分ける {#topic-files}

[実習ファイル一式](/assets/dbms-9.0/time-series-sql/text-partition/samples.zip) ·
[07-dfq.sql](/assets/dbms-9.0/time-series-sql/text-partition/07-dfq.sql)

DB サーバーの空の `/srv/dfq/text-partition` に展開します。CSV と JSON には同じ測定値があります。長い共通パスの末尾が `left` と `right`
に分かれます。`type.topic=TEXT` で読み、値全体をキーにします。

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

[MCAP トピック別のメッセージ間隔](../formats/mcap/#topic-gap) ·
[TEXT の比較規則](../../reference/sql/syntax/window-function-over-syntax/#text-partition)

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

[ウィンドウ式と旧バージョンの例](../../reference/sql/syntax/window-function-over-syntax/#window-expressions)

## MCAP でトピック別のメッセージ数を求める {#mcap-topic-counts}

[集計の実習](../formats/mcap/#count-messages)の `topics.mcap` には2つのモーターのメッセージが混在しています。`target=messages`
でメッセージ行を選び、`topic` でまとめます。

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

`target=topics`
はチャンネル一覧を返します。件数は上のようにメッセージ行で集計します。同じファイルで[トピック別の記録間隔](../formats/mcap/#topic-gap)も計算できます。

[05-topic.sql](/assets/dbms-9.0/dfq/mcap-count/05-topic.sql)

## カメラ画像を BINARY 列に保存する {#camera-binary}

[実習用カメラトピック](../formats/mcap/#mcap-images)から画像2枚を1行ずつ LOG テーブルに格納します。実習 DB で未使用のテーブル名を選んでください。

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

[SDK](../clients/#save-images) から `SELECT image FROM DOC_CAMERA` で各行を取得し、元の SHA-256
と比較します。確認後は実習で作成したテーブルだけを削除します。

```sql
DROP TABLE DOC_CAMERA;
```

## DFE · COPY

SELECTの結果をローカルファイル、S3オブジェクト、HTTPSアップロードのいずれか1つに保存するにはCOPYを使います。

[13.8 DFQとDFEによるファイル変換](/ja/dbms/dfe/conversion/)

## ロード方法を選ぶ {#load-method}

そのまま取り込むなら [COPY FROM FILE](../../reference/sql/syntax/copy-syntax/#copy-from)、変換・結合・集計には [INSERT SELECT](../../reference/sql/syntax/dml-syntax/#insert-select) を使います。
どちらも[検証と再処理](../validate-load/)に対応します。
