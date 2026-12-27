---
type: dbms
title: Custom ROLLUP の結果を再集計する
weight: 60
toc: true
description: ユーザーが作成した TAG に保存した部分集計から有効件数で平均を求め、1 分の OHLCV を 10 分単位にまとめます。
nextstep: tables/rollup/ingestion-control-rollup
aliases:
  - /dbms/tag-rollup-usage/custom-rollup/
  - /dbms-9.0/tag-rollup-usage/custom-rollup/
---

{{< dbms_since "v8.5.0" >}}

<span class="badge-since">Standard Edition 専用</span>

同じ 1 分の間に最初に 2 件、その後 9 件が届きました。後のグループには NULL が 1 件あります。各グループの平均 10 と 20 をもう一度平均すると 15 ですが、実際の 10 個の値の平均は **18** です。

| 入力グループ | 全行 | 有効な値 | 合計 | 平均 |
|---|---:|---:|---:|---:|
| 10 が 2 件 | 2 | 2 | 20 | 10 |
| 20 が 8 件、NULL が 1 件 | 9 | 8 | 160 | 20 |
| 同じ 1 分間の全体 | 11 | 10 | 180 | 18 |

[合計と有効件数の実習](#example-with-sums-and-counts-of-valid-values-ref)では分母に使う件数を別の列に保存します。始値や終値のように順序が重要な統計は[複合キーを保持する再集計](#composite-key-ohlc)を参照してください。

<a id="original-85-rollup-custom"></a>
<a id="custom-rollup"></a>

## カスタム ROLLUP と通常の ROLLUP {#custom-and-regular-rollups}

Custom ROLLUP は、SELECT の増分集計結果を事前作成した出力先 TAG に追加します。通常の ROLLUP の内部統計を`rollup()`で読む方式とは異なり、出力先 TAG を直接検索して部分集計を再結合する必要があります。
Cluster Edition では作成できません。

```text
CREATE ROLLUP [IF NOT EXISTS] name
  INTO (destination_tag)
  AS (SELECT ... FROM source_tag [WHERE ...] GROUP BY ...)
  INTERVAL n (SEC|MIN|HOUR)
  [WAKEUP INTERVAL m (SEC|MIN|HOUR)];
```

ソースは時間軸の TAG テーブル 1 つで、JOIN と FROM のサブクエリは使えません。格納先は SELECT の列順と型に互換性がある TAG テーブルを事前に作成します。
SELECT 内に WHERE を指定できますが、BASETIME を直接条件にすることはできません。通常の ROLLUP のように INTERVAL の後に外側の WHERE を付けないでください。

作成時の間隔を SELECT で計算する時間バケットに合わせてください。ジョブは新しい入力だけを処理するため、同じバケットに複数の結果行が保存される場合があります。行数をバケット数と解釈しないでください。

`CREATE ROLLUP ... INTO` と `EXEC ROLLUP_REBUILD` では、集計が成功しても格納先の整数範囲を超えると、その値だけが NULL になります。
サーバーログの `out-of-range integer value(s) are stored as NULL` と件数を確認します。`NOT NULL` 列や集計式自体のエラーにはこの処理は適用されません。

<a id="example-with-sums-and-counts-of-valid-values-ref"></a>

## 合計と有効件数の例 {#example-with-sums-and-counts-of-valid-values}

```sql
CREATE TAG TABLE ch6_custom_src (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE ch6_custom_dst (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME,
    sum_value DOUBLE, valid_count LONG, total_count LONG
);
CREATE ROLLUP ch6_custom_ru INTO (ch6_custom_dst)
AS (
    SELECT name, DATE_TRUNC('minute', time) AS time,
           SUM(value), COUNT(value), COUNT(*)
      FROM ch6_custom_src
     GROUP BY name, time
) INTERVAL 1 MIN;
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS'), 10);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:05', 'YYYY-MM-DD HH24:MI:SS'), 10);
EXEC TABLE_FLUSH(ch6_custom_src);
ALTER ROLLUP ch6_custom_ru FORCE;
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:10', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:15', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:20', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:25', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:30', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:35', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:40', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:45', 'YYYY-MM-DD HH24:MI:SS'), 20);
INSERT INTO ch6_custom_src VALUES ('S1', TO_DATE('2026-01-01 00:00:55', 'YYYY-MM-DD HH24:MI:SS'), NULL);
EXEC TABLE_FLUSH(ch6_custom_src);
ALTER ROLLUP ch6_custom_ru FORCE;

SELECT name, DATE_TRUNC('minute', time) AS bucket,
       SUM(value), COUNT(value), COUNT(*), AVG(value)
  FROM ch6_custom_src
 GROUP BY name, bucket ORDER BY name, bucket;

SELECT name, time, SUM(sum_value) AS sum_value,
       SUM(valid_count) AS valid_count, SUM(total_count) AS total_count,
       CASE WHEN SUM(valid_count) = 0 THEN NULL
            ELSE SUM(sum_value) / SUM(valid_count) END AS avg_value
  FROM ch6_custom_dst
 GROUP BY name, time ORDER BY name, time;
```

1 バケットの合計は 180、有効値は 10 個、全体は 11 行、平均は 18 です。部分平均 10 と 20 を単純に平均した 15 とは異なります。
平均の分母に NULL を含めないよう COUNT(value) を使い、NULL を含む行数は COUNT(*) で別に保存します。全値が NULL のバケットも扱う場合は、有効件数 0 で割らずに済むように結果の扱いを決めてください。

### サンプル比率と時間稼働率 {#sample-ratio-and-time-based-availability}

条件を満たすサンプル数を全サンプル数で割った値は、サンプル比率です。時間稼働率として解釈するには、観測間隔・欠損処理・状態の継続時間を反映する必要があります。比率も部分比率を平均せず、分子と分母をそれぞれ合算します。

## OHLCV と 1 分から 10 分への Custom 階層 {#ohlcv-and-a-custom-hierarchy-from-1-to-10-minutes}

独立した例です。FIRST/LAST の再集計のため、元の最初・最後の観測時刻も保存します。

```sql
CREATE TAG TABLE ch6_ticks (
    code VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME,
    price DOUBLE, volume DOUBLE
);
CREATE TAG TABLE ch6_candle_min (
    code VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME,
    open_price DOUBLE, high_price DOUBLE, low_price DOUBLE, close_price DOUBLE,
    volume DOUBLE, cnt LONG, firsttime DATETIME, lasttime DATETIME
);
CREATE TAG TABLE ch6_candle_10m (
    code VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME,
    open_price DOUBLE, high_price DOUBLE, low_price DOUBLE, close_price DOUBLE,
    volume DOUBLE, cnt LONG, firsttime DATETIME, lasttime DATETIME
);
CREATE ROLLUP ch6_candle_ru_min INTO (ch6_candle_min)
AS (
    SELECT code, DATE_TRUNC('minute', time) AS time,
           FIRST(time, price), MAX(price), MIN(price), LAST(time, price),
           SUM(volume), COUNT(*), MIN(time), MAX(time)
      FROM ch6_ticks
     GROUP BY code, time
) INTERVAL 1 MIN;

CREATE ROLLUP ch6_candle_ru_10m INTO (ch6_candle_10m)
AS (
    SELECT code, DATE_BIN('min', 10, time, TO_DATE('2000-01-01 00:00:00')) AS time,
           FIRST(firsttime, open_price), MAX(high_price),
           MIN(low_price), LAST(lasttime, close_price),
           SUM(volume), SUM(cnt), MIN(firsttime), MAX(lasttime)
      FROM ch6_candle_min
     GROUP BY code, time
) INTERVAL 10 MIN;

INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:00:00'), 100, 2);
INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:00:30'), 105, 3);
INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:01:00'), 103, 1);
INSERT INTO ch6_ticks VALUES ('AAPL', TO_DATE('2026-01-01 09:01:30'), 99, 4);
EXEC TABLE_FLUSH(ch6_ticks);
ALTER ROLLUP ch6_candle_ru_min FORCE;
EXEC TABLE_FLUSH(ch6_candle_min);
ALTER ROLLUP ch6_candle_ru_10m FORCE;

SELECT code, time,
       FIRST(firsttime, open_price), MAX(high_price),
       MIN(low_price), LAST(lasttime, close_price), SUM(volume), SUM(cnt)
  FROM ch6_candle_10m
 GROUP BY code, time ORDER BY code, time;
```

09:00 の 10 分バケットは、Open=100、High=105、Low=99、Close=99、volume=10、cnt=4 です。価格や取引量が NULL の場合は、どの行の時刻と値を使用するか、別途規則とテストが必要です。
同時刻の複数の取引にも業務上の順序がある場合は、追加の識別基準を設計してください。

この 10 分 Custom は作成・検索の例です。現在の REBUILD の Custom 時間範囲処理でサポートする間隔と同じだと考えないでください。 [REBUILD の制限](/ja/dbms/tables/rollup/rollup-rebuild/)を確認してください。

## 状態とクリーンアップ {#status-and-cleanup}

作成後は自動的に開始するため、直後に START を繰り返さないでください。STOP/START と FORCE はジョブの状態に応じて呼び出します。ジョブが存在する出力先 TAG の DROP は拒否されます。

```sql
SELECT DISTINCT ROLLUP_NAME, ROLLUP_TABLE, ROOT_TABLE, EXT_TYPE,
       INTERVAL_TIME, WAKEUP_INTERVAL
  FROM V$ROLLUP WHERE ROLLUP_NAME = 'CH6_CUSTOM_RU';

DROP ROLLUP ch6_candle_ru_10m;
DROP ROLLUP ch6_candle_ru_min;
DROP TABLE ch6_candle_10m;
DROP TABLE ch6_candle_min;
DROP TABLE ch6_ticks;
DROP ROLLUP ch6_custom_ru;
DROP TABLE ch6_custom_dst;
DROP TABLE ch6_custom_src;
```

EXT_TYPE=2 は Custom を表し、PREDICATE には SELECT 本文が記録されます。クリーンアップでは、実行した例のオブジェクトだけを対象にしてください。
元データの補正と上位の再集計の再試行・完了確認は、[制御と状態](/ja/dbms/tables/rollup/ingestion-control-rollup/)および REBUILD の手順に従ってください。

<a id="composite-key-ohlc"></a>

## 複合キーを保持した OHLC 再集計 {#ohlc-reaggregation-with-preserved-composite-keys}

> {{< dbms_since "v8.5.13" >}} {{< dbms_since "v8.7.3" >}} 複合キーの FIRST/LAST とソート付き EXTENSION ROLLUP は、8.5 系では 8.5.13 から、8.7 系では 8.7.3 から対応します。以下のエディション別制約を確認してください。

この例の Custom 作成は Standard 専用です。通常の TAG に保存済みの要約行を再集計する SELECT は別の操作であり、Cluster でも対応します。
マージ時も元の時刻と補助キーの列を同じ基準で使用してください。

Standard Custom ROLLUP の SELECT でも複合キー FIRST/LAST を使用できます。Custom 定義には EXTENSION ORDER BY を付けません。
選択価格と同じ行の元時刻・DOUBLE キーを一緒に保存し、部分集計のマージでも順序を維持します。以下は別のオブジェクトを使用する例です。

### 元テーブルと格納先のスキーマ {#source-and-destination-schemas}

```sql
CREATE TAG TABLE custom_ticks (
    code  VARCHAR(16) PRIMARY KEY,
    time  DATETIME BASETIME,
    price INTEGER,
    gvol  DOUBLE
);

CREATE TAG TABLE custom_ticks_1s (
    code        VARCHAR(16) PRIMARY KEY,
    time        DATETIME BASETIME,
    open_price  INTEGER,
    open_time   DATETIME,
    open_gvol   DOUBLE,
    close_price INTEGER,
    close_time  DATETIME,
    close_gvol  DOUBLE,
    high_price  INTEGER,
    low_price   INTEGER
);
```

### 1 秒単位の集計を定義する {#define-a-one-second-summary}

出力列順を格納先スキーマと一致させます。例では入力前に STOP して自動処理を止め、FORCE で明示的に処理します。

```sql
CREATE ROLLUP custom_ticks_rollup_1s
INTO (custom_ticks_1s) AS (
    SELECT code,
           DATE_TRUNC('second', time) AS time,
           FIRST((time, gvol), price) AS open_price,
           FIRST((time, gvol), time)  AS open_time,
           FIRST((time, gvol), gvol)  AS open_gvol,
           LAST((time, gvol), price)  AS close_price,
           LAST((time, gvol), time)   AS close_time,
           LAST((time, gvol), gvol)   AS close_gvol,
           MAX(price) AS high_price,
           MIN(price) AS low_price
      FROM custom_ticks
     GROUP BY code, time
) INTERVAL 1 SEC;

STOP ROLLUP custom_ticks_rollup_1s;
```

### 入力と集計 {#ingestion-and-aggregation}

同じ時刻に 3 件ずつ入力し、gvol は通常の DOUBLE 型の業務キーとして使います。09:01:29.999 と 09:01:30 の gvol は時刻が優先されることを確認するための境界値です。
実運用で値が単調に増加することを前提にはしていません。

```sql
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:00', 201, 2.5);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:00', 200, 1.25);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:00', 202, 3.75);

INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:50', 205, 5.5);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:50', 198, 4.25);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:50', 206, 6.75);

INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:29.999', 204, 0.25);
INSERT INTO custom_ticks VALUES ('AAPL', '2026-10-19 09:01:30', 203, 999.5);

EXEC TABLE_FLUSH(custom_ticks);
EXEC ROLLUP_FORCE(custom_ticks_rollup_1s);
```

### 保存する元のキー {#stored-original-keys}

```sql
SELECT code, time, open_price, open_time, open_gvol,
       close_price, close_time, close_gvol, high_price, low_price
  FROM custom_ticks_1s
 ORDER BY code, time, open_time, close_time;
```

格納先の time は 1 秒バケットの時刻で、open_time と close_time は選ばれた元の時刻です。元の時刻が 09:01:29.999 ならバケットの time は 09:01:29 ですが、候補の時刻は 09:01:29.999 のままです。
同じバケットに複数の部分結果が保存されることがあるので、行数をバケット数と解釈しないでください。

### 30 秒単位で再集計する {#combine-results-in-30-second-intervals}

バケット計算には格納先 time を使い、候補選択には(open_time, open_gvol)と (close_time, close_gvol)を使います。
この通常の DATETIME キーは BASETIME である必要はありません。

```sql
SELECT code,
       DATE_BIN('sec', 30, time) AS bucket,
       FIRST((open_time, open_gvol), open_price) AS open_price,
       LAST((close_time, close_gvol), close_price) AS close_price,
       MAX(high_price) AS high_price,
       MIN(low_price) AS low_price
  FROM custom_ticks_1s
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

| code | bucket | open_price | close_price | high_price | low_price |
|---|---|---:|---:|---:|---:|
| AAPL | 2026-10-19 09:01:00 | 200 | 204 | 204 | 200 |
| AAPL | 2026-10-19 09:01:30 | 203 | 206 | 206 | 198 |

### 元データ集計との比較 {#comparison-with-source-aggregation}

```sql
SELECT code,
       DATE_BIN('sec', 30, time) AS bucket,
       FIRST((time, gvol), price) AS open_price,
       LAST((time, gvol), price) AS close_price,
       MAX(price) AS high_price,
       MIN(price) AS low_price
  FROM custom_ticks
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

```sql
SELECT FIRST((time, gvol), price) AS open_price,
       LAST((time, gvol), price) AS close_price
  FROM custom_ticks;
```

元データの直接集計と保存した結果の再集計は一致する必要があります。1 分全体の open は 200、close は 206 です。

### 上位集計へのキーの引き継ぎ {#keys-for-further-aggregation}

別の期間に再集計する結果を保存する場合も、同じ FIRST/LAST 基準で選んだ元のキーを一緒に引き継ぎます。

```sql
SELECT code,
       DATE_BIN('sec', 30, time) AS bucket,
       FIRST((open_time, open_gvol), open_price) AS open_price,
       FIRST((open_time, open_gvol), open_time) AS open_time,
       FIRST((open_time, open_gvol), open_gvol) AS open_gvol,
       LAST((close_time, close_gvol), close_price) AS close_price,
       LAST((close_time, close_gvol), close_time) AS close_time,
       LAST((close_time, close_gvol), close_gvol) AS close_gvol,
       MAX(high_price) AS high_price,
       MIN(low_price) AS low_price
  FROM custom_ticks_1s
 GROUP BY code, bucket
 ORDER BY code, bucket;
```

FIRST(time, open_price) をバケット時刻だけで計算すると、部分集計の元の順序を復元できないことがあります。従来の文字列を連結したキーによる集計を数値キーの集計に自動変換することはありません。
新しい格納先テーブルとジョブで検算し、過去の期間を移行するときは元データの保存期間と再集計できるかを確認します。Cluster Edition での Custom ROLLUP の作成は従来どおり ERR-02837 で拒否されます。

### サンプルオブジェクトの削除 {#delete-example-objects}

自動処理の再開には START ROLLUP custom_ticks_rollup_1s を使用します。サンプルオブジェクトは次の順で削除します。

```sql
DROP ROLLUP custom_ticks_rollup_1s;
DROP TABLE custom_ticks_1s;
DROP TABLE custom_ticks;
```
