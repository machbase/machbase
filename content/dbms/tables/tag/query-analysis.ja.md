---
type: dbms
title: TAG の時間範囲・距離範囲と統計を調べる
weight: 50
toc: true
description: 期間の境界と小数を含む距離の境界を指定し、BASETIME と BASEDISTANCE の STAT 列を確認します。
nextstep: tables/tag/index-performance
aliases:
  - /neo/sql/tag-stat/
  - /dbms/tag-table-usage/query-analysis/
  - /dbms-9.0/tag-table-usage/query-analysis/
---

{{< dbms_since >}}

1 月に測定したタグと 2 月に測定したタグを照会します。行数が想定より少ない場合は、名前ごとの観測期間と照会の終了時刻を比較してください。

| 確認したい内容 | 例と確認基準 |
|---|---|
| タグ別の時系列 | 下の `TAG` で名前ごとに 10 件、合計 20 件 |
| 同じ期間の 2 タグを照会 | [複数タグ](#tag-multi-time)で 2 月 5 日 0 時以降の記録を除外 |
| 小数の距離と区間別統計 | [距離軸](#tag-query-distance)で区間の始点と終点、500 単位の集計を確認 |
| センサーごとの最小値、最大値と時点 | [統計ビュー](#tag-stat-axis-schema)で代表値と軸の型を確認 |
| 下位設備のセンサーだけを照会 | [建物の例](/ja/dbms/tables/tag/patterns-scenarios/#building-sensors)でメーターの重複を確認 |

<a id="original-85-querying-data"></a>

## TAG データの照会 {#query-tag-data}

###  サンプルスキーマ（時間軸） {#sample-schema-for-a-time-axis}

この例では TAG テーブルに 2 つのタグを登録し、各タグに 10 行ずつ入力します。`TAG_0001` は 2018 年 1 月 1～10 日、`TAG_0002` は同年 2 月 1～10 日のデータを使います。

```sql
create tag table TAG (name varchar(20) primary key, time datetime basetime, value double summarized);

insert into tag metadata values ('TAG_0001');
insert into tag metadata values ('TAG_0002');

insert into tag values('TAG_0001', '2018-01-01 01:00:00 000:000:000', 1);
insert into tag values('TAG_0001', '2018-01-02 02:00:00 000:000:000', 2);
insert into tag values('TAG_0001', '2018-01-03 03:00:00 000:000:000', 3);
insert into tag values('TAG_0001', '2018-01-04 04:00:00 000:000:000', 4);
insert into tag values('TAG_0001', '2018-01-05 05:00:00 000:000:000', 5);
insert into tag values('TAG_0001', '2018-01-06 06:00:00 000:000:000', 6);
insert into tag values('TAG_0001', '2018-01-07 07:00:00 000:000:000', 7);
insert into tag values('TAG_0001', '2018-01-08 08:00:00 000:000:000', 8);
insert into tag values('TAG_0001', '2018-01-09 09:00:00 000:000:000', 9);
insert into tag values('TAG_0001', '2018-01-10 10:00:00 000:000:000', 10);

insert into tag values('TAG_0002', '2018-02-01 01:00:00 000:000:000', 11);
insert into tag values('TAG_0002', '2018-02-02 02:00:00 000:000:000', 12);
insert into tag values('TAG_0002', '2018-02-03 03:00:00 000:000:000', 13);
insert into tag values('TAG_0002', '2018-02-04 04:00:00 000:000:000', 14);
insert into tag values('TAG_0002', '2018-02-05 05:00:00 000:000:000', 15);
insert into tag values('TAG_0002', '2018-02-06 06:00:00 000:000:000', 16);
insert into tag values('TAG_0002', '2018-02-07 07:00:00 000:000:000', 17);
insert into tag values('TAG_0002', '2018-02-08 08:00:00 000:000:000', 18);
insert into tag values('TAG_0002', '2018-02-09 09:00:00 000:000:000', 19);
insert into tag values('TAG_0002', '2018-02-10 10:00:00 000:000:000', 20);

exec table_flush(tag);
```

例の最後の`TABLE_FLUSH`はストレージバッファを明示的に処理する手順です。トランザクションのコミットや検索時の可視性を保証するコマンドとは解釈しません。
詳細は [TABLE_FLUSH](/ja/dbms/sql/syntax/execute-procedure-syntax/#table-flush)を参照してください。

### 全 TAG データの抽出 {#retrieve-all-tag-data}

```sql
select * from tag ORDER BY name, time;
```

```text
NAME TIME VALUE
--------------------------------------------------------------------------------------
TAG_0001 2018-01-01 01:00:00 000:000:000 1
TAG_0001 2018-01-02 02:00:00 000:000:000 2
TAG_0001 2018-01-03 03:00:00 000:000:000 3
TAG_0001 2018-01-04 04:00:00 000:000:000 4
TAG_0001 2018-01-05 05:00:00 000:000:000 5
TAG_0001 2018-01-06 06:00:00 000:000:000 6
TAG_0001 2018-01-07 07:00:00 000:000:000 7
TAG_0001 2018-01-08 08:00:00 000:000:000 8
TAG_0001 2018-01-09 09:00:00 000:000:000 9
TAG_0001 2018-01-10 10:00:00 000:000:000 10
TAG_0002 2018-02-01 01:00:00 000:000:000 11
TAG_0002 2018-02-02 02:00:00 000:000:000 12
TAG_0002 2018-02-03 03:00:00 000:000:000 13
TAG_0002 2018-02-04 04:00:00 000:000:000 14
TAG_0002 2018-02-05 05:00:00 000:000:000 15
TAG_0002 2018-02-06 06:00:00 000:000:000 16
TAG_0002 2018-02-07 07:00:00 000:000:000 17
TAG_0002 2018-02-08 08:00:00 000:000:000 18
TAG_0002 2018-02-09 09:00:00 000:000:000 19
TAG_0002 2018-02-10 10:00:00 000:000:000 20
[20] row(s) selected.
```

上記は例の実行結果です。結果の順序を保証する必要がある場合は`ORDER BY name, time`を明示します。条件のない検索の出力順序は、実行計画とスキャン方向に依存する場合があります。

### 特定のタグ名によるデータの抽出 {#retrieve-data-by-tag-name}

TAG 名が TAG_0002 のデータを検索する例です。

```sql
select * from tag where name='TAG_0002' ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
TAG_0002              2018-02-05 05:00:00 000:000:000 15
TAG_0002              2018-02-06 06:00:00 000:000:000 16
TAG_0002              2018-02-07 07:00:00 000:000:000 17
TAG_0002              2018-02-08 08:00:00 000:000:000 18
TAG_0002              2018-02-09 09:00:00 000:000:000 19
TAG_0002              2018-02-10 10:00:00 000:000:000 20
[10] row(s) selected.
```

### 時間範囲の検索 {#query-a-time-range}

TAG_0002 に時間範囲を指定してデータを検索する例です。

> `BETWEEN`は両方の境界を含み、`>=`と`<=`を組み合わせた条件と同じです。
> 以下の例は境界時刻にデータがないため、`>`・`<`の条件でも同じ結果を返します。
> 連続する区間で境界の行を二重に読み込まないようにするには、`time >= 開始 AND time < 終了`
> を使います。

```sql
select * from tag where name = 'TAG_0002' and time between to_date('2018-02-01') and to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[4] row(s) selected.
```

```sql
select * from tag where name = 'TAG_0002' and time > to_date('2018-02-01') and time < to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[4] row(s) selected.
```

<a id="tag-query-distance"></a>

### 距離軸のサンプルスキーマ {#sample-schema-for-a-distance-axis}

距離軸（`BASE DISTANCE`）の Tag テーブルを使用する例です。

```sql
CREATE TAG TABLE trip_tag (
    name        VARCHAR(20) PRIMARY KEY,
    distance_m  DOUBLE BASE DISTANCE,
    value       DOUBLE,
    quality     INTEGER
);

INSERT INTO trip_tag VALUES('ODO_A', 0, 10.1, 100);
INSERT INTO trip_tag VALUES('ODO_A', 500, 11.2, 101);
INSERT INTO trip_tag VALUES('ODO_A', 1000, 12.3, 102);

INSERT INTO trip_tag VALUES('ODO_B', 1000.1, 21.5, 100);
INSERT INTO trip_tag VALUES('ODO_B', 1500, 22.1, 101);
INSERT INTO trip_tag VALUES('ODO_B', 2000, 22.9, 102);

EXEC TABLE_FLUSH(trip_tag);
```

### 距離区間の検索 {#query-a-distance-range}

```sql
SELECT name, distance_m, value, quality
  FROM trip_tag
 WHERE name = 'ODO_A'
   AND distance_m BETWEEN 0 AND 1000
 ORDER BY distance_m;
```

`BETWEEN` は両端を含むので、`ODO_A` から 0 m、500 m、1,000 m の 3 行が返ります。

### DOUBLE 距離軸の小数境界による検索 {#query-fractional-boundaries-on-a-double-distance-axis}

```sql
SELECT name, distance_m, value, quality
  FROM trip_tag
 WHERE name = 'ODO_B'
   AND distance_m BETWEEN 1000.1 AND 2000
 ORDER BY distance_m;
```

`ODO_B` は **1000.1、1500、2000** の 3 行を返します。1000.1 は下限にちょうど一致します。同じテーブルで距離 1000 は `ODO_A` に属し、上の条件の下限よりも小さい値です。

### 距離軸の実行計画の確認 {#check-execution-plans-for-distance-queries}

大規模な距離軸検索では、`EXPLAIN`で距離条件がキー範囲に含まれることを確認します。

```sql
EXPLAIN
SELECT name, distance_m, value
  FROM trip_tag
 WHERE name = 'ODO_B'
   AND distance_m BETWEEN 1000.1 AND 2000
 ORDER BY distance_m;
```

実行計画の 2 か所を確認してください。

- `KEYVALUE INDEX SCAN`または同様のインデックススキャンが表示されるか
- `KEY RANGE`の下に`distance_m between ...`条件が表示されるか

### 距離バケットの集計 {#aggregate-into-distance-buckets}

下の例では 0 以上の距離を 500 単位の区間に分けます。TRUNC は 0 に向かって切り捨てるので、負の座標にも区間が必要な場合は FLOOR など目的に合う境界規則を選んでください。

```sql
SELECT TRUNC(distance_m / 500, 0) * 500 AS dist_bucket,
       COUNT(*)                         AS sample_count,
       MIN(value)                       AS min_v,
       MAX(value)                       AS max_v,
       AVG(value)                       AS avg_v
  FROM trip_tag
 WHERE name = 'ODO_B'
 GROUP BY TRUNC(distance_m / 500, 0) * 500
 ORDER BY dist_bucket;
```

| 500 m 区間の開始 | この区間内の測定位置 | 計測値 |
|---:|---:|---:|
| 1000 | 1000.1 | 21.5 |
| 1500 | 1500 | 22.1 |
| 2000 | 2000 | 22.9 |

この例では各区間に 1 行しかないため、最小値、最大値、平均がすべて同じです。1750 m で追加測定すると、その値は 1500 m から始まる区間に入ります。

<a id="tag-multi-time"></a>

### 複数タグの時間範囲検索 {#query-a-time-range-across-multiple-tags}

2 つ以上のタグに同じ時間範囲を適用する例です。対象の名前が決まっている場合は `IN` を使います。タグが多い場合はリストの大きさと時間範囲の両方を考慮して性能を測定します。

```sql
select * from tag where name in ('TAG_0002', 'TAG_0001') and time between to_date('2018-01-05') and to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0001              2018-01-05 05:00:00 000:000:000 5
TAG_0001              2018-01-06 06:00:00 000:000:000 6
TAG_0001              2018-01-07 07:00:00 000:000:000 7
TAG_0001              2018-01-08 08:00:00 000:000:000 8
TAG_0001              2018-01-09 09:00:00 000:000:000 9
TAG_0001              2018-01-10 10:00:00 000:000:000 10
TAG_0002              2018-02-01 01:00:00 000:000:000 11
TAG_0002              2018-02-02 02:00:00 000:000:000 12
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[10] row(s) selected.
```

2 つのタグを合わせて **10 件**です。1 月 5～10 日の 6 件と 2 月 1～4 日の 4 件です。`BETWEEN` は両端を含みますが、ここでの終了値は 2 月 5 日の **0 時**です。
5 日 05 時の行は除外されます。丸 1 日を照会するときは当日の 0 時以上、翌日の 0 時未満にすると次の区間と境界が重複しません。

### 値の範囲でデータを絞り込む {#filter-readings-within-a-value-range}

タグ値の条件も指定できます。TAG_0002 の値から、12 より大きく 15 より小さい値を絞り込んだ結果です。

```sql
select * from tag where name = 'TAG_0002' and value > 12 and value < 15 and time between to_date('2018-02-01') and to_date('2018-02-05') ORDER BY name, time;
```

```text
NAME                  TIME                            VALUE
--------------------------------------------------------------------------------------
TAG_0002              2018-02-03 03:00:00 000:000:000 13
TAG_0002              2018-02-04 04:00:00 000:000:000 14
[2] row(s) selected.
```

<a id="tag-stat-axis-schema"></a>

### TAG 別の統計ビュー `V$<TABLE>_STAT` {#per-tag-statistics-in-v-table-stat}

時間軸の TAG テーブル `TAG` を作成すると、センサー名別の統計ビュー `V$TAG_STAT` も作成されます。最も遅い測定時刻と、最後に入力された行の測定時刻は異なることがあります。

タグ名と軸に関する統計と、3 列目の SUMMARIZED 列の値の統計を区別します。STAT はバックグラウンドのインデックスと統計処理の進み具合を反映します。
直近の入力を検証する場合は元データの SELECT も使います。すぐに統計を確認したい実習では、TABLE_FLUSH の後に INDEX_FLUSH を実行して処理を待ちます。

{{< dbms_since "v8.7.0" >}} 距離軸には距離専用の STAT 列を使います。

軸に関する列名と型は TAG テーブルの軸によって異なります。

| TAG の軸 | 最小/最大の軸値 | 最小/最大値が発生した軸値 | 直近に入力した行の軸 | 軸統計の型 |
|--------|--------------|----------------------|------------------|--------------|
| `DATETIME BASE TIME` | `MIN_TIME`, `MAX_TIME` | `MIN_VALUE_TIME`, `MAX_VALUE_TIME` | `RECENT_ROW_TIME` | `DATETIME` |
| `DOUBLE/LONG/ULONG BASE DISTANCE` | `MIN_DISTANCE`, `MAX_DISTANCE` | `MIN_VALUE_DISTANCE`, `MAX_VALUE_DISTANCE` | `RECENT_ROW_DISTANCE` | 元の BASE DISTANCE の型 |

両エディション共通の列は `NAME`、`ROW_COUNT`、`MIN_VALUE`、`MAX_VALUE` です。Cluster Edition ではスキーマの先頭に `HOSTNAME VARCHAR(64)` が追加されます。

#### BASE TIME STAT スキーマ {#base-time-stat-schema}

machsql の `DESC` で時間軸の統計列名を確認します。SDK ではすぐ下の列一覧を参照してください。

```text
DESC v$tag_stat;
```

```text
[ COLUMN ]
----------------------------------------------------------------------------------------------------
NAME                                                        NULL?    TYPE                LENGTH
----------------------------------------------------------------------------------------------------
NAME                                                                 varchar             100
ROW_COUNT                                                            ulong               20
MIN_TIME                                                             datetime            31
MAX_TIME                                                             datetime            31
MIN_VALUE                                                            double              17
MIN_VALUE_TIME                                                       datetime            31
MAX_VALUE                                                            double              17
MAX_VALUE_TIME                                                       datetime            31
RECENT_ROW_TIME                                                      datetime            31
```

3 列目に SUMMARIZED キーワードがなければ、値に関する情報（MIN_VALUE、MAX_VALUE、MIN_VALUE_TIME、MAX_VALUE_TIME）は保存されません。

収集される統計情報は次のとおりです。

|列名|情報|
|--|--|
|NAME|タグ ID に対応する名前|
|ROW_COUNT|行数|
|MIN_TIME|このタグ ID の BASETIME 列の最小値|
|MAX_TIME|このタグ ID の BASETIME 列の最大値|
|MIN_VALUE|このタグ ID の SUMMARIZED 列の最小値|
|MIN_VALUE_TIME|MIN_VALUE と同じ行の BASETIME|
|MAX_VALUE|このタグ ID の SUMMARIZED 列の最大値|
|MAX_VALUE_TIME|MAX_VALUE と同じ行の BASETIME|
|RECENT_ROW_TIME|最後に入力された行の BASETIME|

次の統計実習では先ほどの 20 行の例とは別のテーブルを使います。そのため、以下の 2 タグだけが表示され、先の TAG_0001 と TAG_0002 はこの統計結果に含まれません。

1. SUMMARIZED 列がある場合

```sql
CREATE TAG TABLE ch5_stat_time (name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED);
```

```sql
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-12'), 10);
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-13'), 10);
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-14'), 20);
INSERT INTO ch5_stat_time VALUES('tag-0', TO_DATE('2021-08-11'), 5);
INSERT INTO ch5_stat_time VALUES('tag-1', TO_DATE('2022-08-12'), 100);
INSERT INTO ch5_stat_time VALUES('tag-1', TO_DATE('2022-08-11'), 200);
INSERT INTO ch5_stat_time VALUES('tag-1', TO_DATE('2022-08-10'), 50);
```

```sql
EXEC TABLE_FLUSH(ch5_stat_time);
EXEC INDEX_FLUSH(ch5_stat_time);
SELECT * FROM v$ch5_stat_time_stat ORDER BY name;
```

```text
NAME                                                                              ROW_COUNT            MIN_TIME                        MAX_TIME                        MIN_VALUE
---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
MIN_VALUE_TIME                  MAX_VALUE                   MAX_VALUE_TIME                  RECENT_ROW_TIME
---------------------------------------------------------------------------------------------------------------------------------
tag-0                                                                             4                    2021-08-11 00:00:00 000:000:000 2021-08-14 00:00:00 000:000:000 5
2021-08-11 00:00:00 000:000:000 20                          2021-08-14 00:00:00 000:000:000 2021-08-11 00:00:00 000:000:000
tag-1                                                                             3                    2022-08-10 00:00:00 000:000:000 2022-08-12 00:00:00 000:000:000 50
2022-08-10 00:00:00 000:000:000 200                         2022-08-11 00:00:00 000:000:000 2022-08-10 00:00:00 000:000:000
[2] row(s) selected.
```

`tag-0` で最後に入力したのは **8 月 11 日**に測定した値です。測定時刻が最も遅いのは 8 月 14 日の 20 です。到着順と測定順を区別してください。

| タグ | 測定件数 | 最も遅い測定時刻 `MAX_TIME` | 最後に入力した行の時刻 `RECENT_ROW_TIME` |
|---|---:|---|---|
| `tag-0` | 4 | 2021 年 8 月 14 日 | 2021 年 8 月 11 日 |
| `tag-1` | 3 | 2022 年 8 月 12 日 | 2022 年 8 月 10 日 |

2. SUMMARIZED 列がない場合

```sql
CREATE TAG TABLE other_tag (name VARCHAR(20) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE);
```

```text
Executed successfully.
```

```sql
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-12'), 10);
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-13'), 10);
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-14'), 20);
INSERT INTO other_tag VALUES('tag-0', TO_DATE('2021-08-11'), 5);
INSERT INTO other_tag VALUES('tag-1', TO_DATE('2022-08-12'), 100);
INSERT INTO other_tag VALUES('tag-1', TO_DATE('2022-08-11'), 200);
INSERT INTO other_tag VALUES('tag-1', TO_DATE('2022-08-10'), 50);
```

```sql
EXEC TABLE_FLUSH(other_tag);
EXEC INDEX_FLUSH(other_tag);
SELECT * FROM v$other_tag_stat ORDER BY name;
```

```text
NAME                                                                              ROW_COUNT            MIN_TIME                        MAX_TIME                        MIN_VALUE
---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
MIN_VALUE_TIME                  MAX_VALUE                   MAX_VALUE_TIME                  RECENT_ROW_TIME
---------------------------------------------------------------------------------------------------------------------------------
tag-0                                                                             4                    2021-08-11 00:00:00 000:000:000 2021-08-14 00:00:00 000:000:000 NULL
NULL                            NULL                        NULL                            2021-08-11 00:00:00 000:000:000
tag-1                                                                             3                    2022-08-10 00:00:00 000:000:000 2022-08-12 00:00:00 000:000:000 NULL
NULL                            NULL                        NULL                            2022-08-10 00:00:00 000:000:000
[2] row(s) selected.
```

2 番目のテーブルには `SUMMARIZED` を指定していません。観測件数と時間範囲は最初のテーブルと同じですが、`MIN_VALUE`、`MAX_VALUE` とその値が発生した時刻は NULL です。元の測定値はそのまま照会できます。

#### BASE DISTANCE STAT スキーマ {#base-distance-stat-schema}

距離軸 TAG テーブルの統計ビューは、距離値を数値型で提供します。

```sql
CREATE TAG TABLE distance_sensor (
    name       VARCHAR(32) PRIMARY KEY,
    odometer_m DOUBLE BASE DISTANCE,
    value      DOUBLE SUMMARIZED
);

INSERT INTO distance_sensor VALUES('sensor', 20.5, 8);
INSERT INTO distance_sensor VALUES('sensor', 10.25, 3);
INSERT INTO distance_sensor VALUES('sensor', 30.75, 5);

EXEC TABLE_FLUSH(distance_sensor);
EXEC INDEX_FLUSH(distance_sensor);
```

Standard Edition の`DOUBLE BASE DISTANCE`テーブルのスキーマは次のとおりです。

```text
DESC V$DISTANCE_SENSOR_STAT;
```

```text
[ COLUMN ]
----------------------------------------------------------------------------------------------------
NAME                                                        NULL?    TYPE                LENGTH
----------------------------------------------------------------------------------------------------
NAME                                                                 varchar             100
ROW_COUNT                                                            ulong               20
MIN_DISTANCE                                                         double              17
MAX_DISTANCE                                                         double              17
MIN_VALUE                                                            double              17
MIN_VALUE_DISTANCE                                                   double              17
MAX_VALUE                                                            double              17
MAX_VALUE_DISTANCE                                                   double              17
RECENT_ROW_DISTANCE                                                  double              17
```

距離軸の統計列 5 つの型は、元の BASE DISTANCE 列の型に従います。

| BASE DISTANCE の型 | STAT 列の型 | `DESC`の長さ |
|--------------------|----------------|-------------|
| `DOUBLE` | `double` | 17 |
| `LONG` | `long` | 20 |
| `ULONG` | `ulong` | 20 |

```sql
SELECT name,
       row_count,
       min_distance,
       max_distance,
       min_value,
       min_value_distance,
       max_value,
       max_value_distance,
       recent_row_distance
  FROM V$DISTANCE_SENSOR_STAT
 WHERE name = 'sensor';
```

このセンサーで最も遠い地点は 30.75 ですが、測定値が最大となる地点は 20.5 です。距離と測定値を混同しないように次の結果を照合してください。

| 知りたい値 | 統計ビューで確認する結果 |
|---|---|
| 検査区間 | `MIN_DISTANCE` 10.25, `MAX_DISTANCE` 30.75 |
| 最小測定値と位置 | `MIN_VALUE` 3, `MIN_VALUE_DISTANCE` 10.25 |
| 最大測定値と位置 | `MAX_VALUE` 8, `MAX_VALUE_DISTANCE` 20.5 |
| 最後に入力した行の位置 | `RECENT_ROW_DISTANCE` 30.75 |

- `MIN_DISTANCE` と `MAX_DISTANCE` は該当する統計行の最小距離と最大距離です。
- `MIN_VALUE_DISTANCE` と `MAX_VALUE_DISTANCE` はそれぞれ `SUMMARIZED` 列の最小値と最大値が記録された距離です。
- `RECENT_ROW_DISTANCE` は最後に入力した行の距離です。最も遠い地点とは限りません。
- `SUMMARIZED`列がない場合、`MIN_VALUE_DISTANCE`と`MAX_VALUE_DISTANCE`は`NULL`です。

##### Cluster Edition での検索 {#query-in-cluster-edition}

次の `HOSTNAME` を取得する文は **Cluster Edition 専用**です。Standard Edition にはこの列がないため `ERR-02056` になります。
Standard Edition では以下の 1 文目を省略し、上のセンサー別の結果を確認してください。

Cluster Edition の統計ビューには `HOSTNAME` が追加され、Warehouse ごとの統計行が返る場合があります。まず Warehouse 別の値を確認します。

```sql
SELECT hostname, name, row_count,
       min_distance, max_distance,
       min_value, min_value_distance,
       max_value, max_value_distance,
       recent_row_distance
  FROM V$DISTANCE_SENSOR_STAT
 ORDER BY hostname, name;
```

行数と距離の境界はタグ名でグループ化して集計できます。

```sql
SELECT name,
       SUM(row_count)     AS row_count,
       MIN(min_distance)  AS min_distance,
       MAX(max_distance)  AS max_distance
  FROM V$DISTANCE_SENSOR_STAT
 GROUP BY name;
```

{{< callout type="warning" >}}
最小値とその値が発生した距離は同じ Warehouse の行から一緒に取得してください。最大値とその距離も同様です。2 列を個別に集計すると別々の Warehouse の結果が混ざる可能性があります。`RECENT_ROW_DISTANCE` も Warehouse ごとに最後に入力した距離です。
その最大値からクラスタ全体で最後に入力した行は特定できません。
{{< /callout >}}

##### 8.7.0 との互換性 {#8-7-0-compatibility}

{{< dbms_version_status "changed" "v8.7.0" >}}

BASE DISTANCE 統計ビューの従来の名前はエイリアスとして提供されません。既存テーブルも、8.7.0 サーバーが再起動すると新しいスキーマで構成されます。

| 8.7.0 より前の名前 | 8.7.0 での名前 |
|-----------------|------------|
| `MIN_TIME` | `MIN_DISTANCE` |
| `MAX_TIME` | `MAX_DISTANCE` |
| `MIN_VALUE_TIME` | `MIN_VALUE_DISTANCE` |
| `MAX_VALUE_TIME` | `MAX_VALUE_DISTANCE` |
| `RECENT_ROW_TIME` | `RECENT_ROW_DISTANCE` |

BASE TIME TAG テーブルは従来の`*_TIME DATETIME`スキーマを維持します。

### スキャン方向のヒント {#scan-direction-hints}

軸方向の走査と結果のソートを区別します。軸を逆方向に検索したときの最新値は最大の軸値であり、最後に入力した行を示す STAT の RECENT_ROW 値とは異なる場合があります。
同じ軸値を持つ複数行の順序も区別する必要がある場合は、アプリケーションに追加の基準が必要です。

```sql
SELECT *
  FROM tag
 WHERE name = 'TAG_0001'
 ORDER BY time
 LIMIT 10;

SELECT /*+ SCAN_FORWARD(tag) */ name, time, value
  FROM tag
 WHERE name = 'TAG_0001'
 LIMIT 10;

SELECT /*+ SCAN_BACKWARD(tag) */ name, time, value
  FROM tag
 WHERE name = 'TAG_0001'
 LIMIT 10;
```

ヒントがない場合のデフォルト方向は [TABLE_SCAN_DIRECTION](/ja/dbms/reference/configuration/configuration/)を参照してください。

## 階層別のセンサー照会 {#query-sensors-by-hierarchy}

Machbase 9.0 Standard Edition では再帰 CTE で下位設備を探し、測定値を取得できます。センサーを共有する場合、建物全体には `IN`、設備別には `JOIN` を使います。

[建物別のセンサー集計実習](/ja/dbms/tables/tag/patterns-scenarios/#building-sensors)

## 後片付け {#cleanup}

```sql
DROP TABLE ch5_stat_time;
DROP TABLE distance_sensor;
DROP TABLE trip_tag;
DROP TABLE other_tag;
DROP TABLE tag;
```
