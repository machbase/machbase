---
type: dbms
title: TAG の設計例と建物の使用量集計
weight: 90
toc: true
description: 工場のセンサー、エネルギー計量、車両位置をモデル化し、複数設備で共有する計器の二重集計を避けます。
nextstep: cookbook/building
aliases:
  - /dbms/tag-table-usage/patterns-scenarios/
  - /dbms-9.0/tag-table-usage/patterns-scenarios/
---

{{< dbms_since >}}

2 台の設備で 1 台のメーターを共有すると、建物全体のレポートと設備別のレポートの合計が異なることがあります。[建物の使用量の実習](#building-sensors)で、同じ測定値がどこで二重に数えられるかを確認します。

| 対象 | 先に決める基準 | 実習 |
|---|---|---|
| 工場のセンサー | 温度と圧力を区別する名前と単位 | [センサーデータ](#factory-sensor) |
| 電力計 | 区間ごとの使用量か累積指示値か | [エネルギー監視](#energy-sensor) |
| 移動体 | 1 つの座標に対応する時刻と車両 ID | [車両追跡](#track-vehicles-and-other-moving-objects-ref) |

各例は別々に実行します。同名のテーブルがすでにないことを確認してください。

<a id="use-cases-tag"></a>

## 活用例 {#use-cases}

<a id="factory-sensor"></a>

### IoT センサーデータ {#iot-sensor-data}

工場、ビル、インフラに設置した各種センサーのデータを 1 つの TAG テーブルで管理します。

```sql
CREATE TAG TABLE factory_sensor (
    name        VARCHAR(128) PRIMARY KEY,
    time        DATETIME     BASETIME,
    temperature DOUBLE,
    vibration   DOUBLE,
    current     DOUBLE
);

-- One row groups measurements from the same equipment observation.
INSERT INTO factory_sensor VALUES (
    'F01/LINE-A/MOTOR-01',
    NOW,
    75.3, 0.15, 2.4
);
```

このモデルでは 1 台の機器で同時に観測した値を複数の列に保存します。`.../TEMP` や `.../VIBRATION` のように項目別のタグを使う場合は、`name, time, value` 形式の単一値モデルを検討します。
項目ごとに測定時刻が異なる場合は、NULL と品質状態で違いを表してください。

<a id="energy-sensor"></a>

### エネルギー監視 {#energy-monitoring}

電力、ガス、水道メーターのデータを時間ごとに収集します。

```sql
CREATE TAG TABLE energy_meter (
    meter_id  VARCHAR(64) PRIMARY KEY,
    time      DATETIME    BASETIME,
    kwh       DOUBLE,
    voltage   DOUBLE,
    current   DOUBLE
);
```

`kwh`が累積計量値の場合、AVG(kwh)は指示値の平均であり、区間使用量ではありません。消費量は区間境界値の差にリセット・交換・欠損の処理規則を適用して計算します。
電力 kW と電力量 kWh を区別し、メタデータや収集仕様に単位を明記します。

<a id="track-vehicles-and-other-moving-objects-ref"></a>

### 車両・移動体の追跡 {#track-vehicles-and-other-moving-objects}

GPS 座標と速度を時系列で記録します。

```sql
CREATE TAG TABLE vehicle_track (
    vehicle_id VARCHAR(32) PRIMARY KEY,
    time       DATETIME    BASETIME,
    lat        DOUBLE,
    lon        DOUBLE,
    speed      DOUBLE,
    heading    DOUBLE
);
```

座標系、緯度・経度、速度の単位を収集仕様に明記します。位置の欠損を数値 0 で置き換えると、実際の座標と区別できません。このテーブルの作成によって空間インデックスや経路マッチングが自動提供されるわけではありません。
まず車両・時間区間で検索し、必要な分析を実行します。

### 適していない場合 {#unsuitable-cases}

- レコードごとにタグ名が変わる場合（タグ数の急増）
- タグ・時間範囲を指定せず、全データを頻繁に UPDATE する必要がある場合
- 単純なイベントログ（LOG テーブルを推奨）

## 結果の確認と後片付け {#verify-results-and-clean-up}

最初のクエリでは `F01/LINE-A/MOTOR-01` の温度 75.3、振動 0.15、電流 2.4 が **1 行**で返ります。エネルギーと車両の例はテーブル構造だけを作成するので、データを入力するまで空です。

```sql
SELECT name, time, temperature, vibration, current FROM factory_sensor;
```

3 つの例の一部だけを実行した場合は、自分が作成したテーブルの削除文だけを実行してください。

```sql
DROP TABLE factory_sensor;
DROP TABLE energy_meter;
DROP TABLE vehicle_track;
```

## 建物内の設備をたどってセンサーの測定値を集計する {#building-sensors}

{{< dbms_since "v9.0.0" >}}

建物 4 の 1 日の使用量はいくらでしょうか。設備 5 と 7 は同じメーター M5 を使います。設備ごとの使用量をそのまま足すと、M5 を二重に数えてしまいます。
建物全体を集計するときは `IN` でセンサーを選び、設備別に表示するときは `JOIN` で各設備に測定値を結び付けます。

Standard Edition の空の実習用スキーマで順番に実行します。[建物の使用量の実習](/ja/dbms/cookbook/building/)でも `BIM_NODE` と `BIM_USAGE` を使います。
同名のテーブルがすでにある場合は、別の実習環境を使うか、以前自分で作成した実習用オブジェクトかを確認してください。最後に削除する 5 テーブルはこの例で使うものです。

[実習用 SQL をダウンロード](/assets/dbms-9.0/building-sensors.sql)

{{< dbms-lab "hierarchy" "建物全体と設備別の合計を比較" >}}

上の**結合方法**を切り替えてみてください。M5 の 2 件の測定値の合計 11 が設備 5 と設備 7 にそれぞれ表示されます。2 行をそのまま合計した 22 は、建物の実際の使用量を超えます。
測定値のない M6 も表示するには `DISTINCT 後に LEFT JOIN` を選びます。[建物集計の実習](/ja/dbms/cookbook/building/)でもこの問題を順を追って確認します。

### 階層と測定値を準備する {#set-up-the-hierarchy-and-readings}

BIM_NODE の `parent_id` は親ノードを示します。建物 4 の直下には 40 階と設備 7 があり、40 階には設備 5 と 6 があります。
M6 にはまだ測定値がなく、M9 は建物 4 に属しません。

```sql
CREATE TRANSACTION TABLE BIM_NODE (
    node_id LONG PRIMARY KEY, parent_id LONG, tag_name VARCHAR(80)
);
INSERT INTO BIM_NODE VALUES (4, 0, NULL);
INSERT INTO BIM_NODE VALUES (40, 4, NULL);
INSERT INTO BIM_NODE VALUES (5, 40, 'M5');
INSERT INTO BIM_NODE VALUES (6, 40, 'M6');
INSERT INTO BIM_NODE VALUES (7, 4, 'M5');

CREATE TAG TABLE BIM_USAGE (
    name VARCHAR(80) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE SUMMARIZED
);
INSERT INTO BIM_USAGE VALUES ('M5', TO_DATE('2026-01-01 01:00:00'), 2);
INSERT INTO BIM_USAGE VALUES ('M5', TO_DATE('2026-01-01 02:00:00'), 9);
INSERT INTO BIM_USAGE VALUES ('M9', TO_DATE('2026-01-01 01:00:00'), 100);
EXEC TABLE_FLUSH(BIM_USAGE);
```

### 建物全体の使用量を求める {#calculate-the-building-total}

建物と階のノードにはセンサー名がありません。これらのノードをたどって子に到達してから `NULL` を除外します。1 月 1 日の 0 時以上、翌日 0 時未満で照会すれば日付境界の測定値を二重に集計せずに済みます。

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT COUNT(*) AS samples, SUM(d.value) AS total_value
FROM BIM_USAGE d
WHERE d.name IN (SELECT sensor FROM tree WHERE sensor IS NOT NULL)
  AND d.time >= TO_DATE('2026-01-01')
  AND d.time < TO_DATE('2026-01-02');
```

M5 の測定値 2 と 9 だけが残り、**2 件、合計 11** になります。逆に `NOT IN` を使うと、リストに NULL がある場合に結果が UNKNOWN になり得るため、NULL を除くか `NOT EXISTS` を使います。

### 設備別の使用量を表示する {#show-usage-by-equipment-unit}

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT t.id, t.sensor, COUNT(*) AS samples, SUM(d.value) AS total_value
FROM tree t JOIN BIM_USAGE d ON t.sensor = d.name
GROUP BY t.id, t.sensor ORDER BY t.id;
```

| ID | SENSOR | SAMPLES | TOTAL_VALUE |
|---:|---|---:|---:|
| 5 | M5 | 2 | 11 |
| 7 | M5 | 2 | 11 |

このクエリは全期間が対象です。両行を足すと 4 件、合計 22 になります。再帰式を `UNION` に変えても行全体を比較するため、ID が異なる両方の行が残ります。

### 測定値のないセンサーも表示する {#include-sensors-without-readings}

後続の CTE で名前だけを `DISTINCT` で抽出します。時刻条件を `LEFT JOIN` の ON 句に置いて M6 を残します。WHERE 句へ移すと M6 が消えます。`COUNT(*)` は一致する値がなくても 1 行を数えるため、`COUNT(d.name)` で観測数を求めます。

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
),
sensors AS (
    SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL
)
SELECT s.sensor, COUNT(d.name) AS samples, SUM(d.value) AS total_value
FROM sensors s LEFT JOIN BIM_USAGE d
    ON d.name = s.sensor
   AND d.time >= TO_DATE('2026-01-01')
   AND d.time < TO_DATE('2026-01-02')
GROUP BY s.sensor ORDER BY s.sensor;
```

| SENSOR | SAMPLES | TOTAL_VALUE |
|---|---:|---:|
| M5 | 2 | 11 |
| M6 | 0 | NULL |

### 使用量とアラーム件数をまとめて確認する {#combine-usage-and-alarm-counts}

測定値 2 件とアラーム 3 件を直接結合すると 6 行になります。先にセンサーごとに集計すれば、M5 の使用量は 11、アラームは 3 件です。アラームは履歴全体を集計します。
期間を限定する場合は `alarms` にも時間条件を指定します。

```sql
CREATE LOG TABLE BIM_ALARM (sensor VARCHAR(80), code INTEGER);
INSERT INTO BIM_ALARM VALUES ('M5', 101);
INSERT INTO BIM_ALARM VALUES ('M5', 102);
INSERT INTO BIM_ALARM VALUES ('M5', 103);
EXEC TABLE_FLUSH(BIM_ALARM);

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
),
sensors AS (
    SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL
),
usage_by_name AS (
    SELECT s.sensor, SUM(d.value) AS total_value
    FROM sensors s JOIN BIM_USAGE d ON d.name = s.sensor
    WHERE d.time >= TO_DATE('2026-01-01') AND d.time < TO_DATE('2026-01-02')
    GROUP BY s.sensor
),
alarms AS (
    SELECT s.sensor, COUNT(*) AS alarm_count
    FROM sensors s JOIN BIM_ALARM a ON a.sensor = s.sensor
    GROUP BY s.sensor
)
SELECT u.sensor, u.total_value, a.alarm_count
FROM usage_by_name u LEFT JOIN alarms a ON u.sensor = a.sensor
ORDER BY u.sensor;
```

### アラームのあるセンサーを探す {#find-sensors-with-alarms}

`EXISTS` でアラームの有無を調べ、`DISTINCT` で M5 を一度だけ表示します。 `NOT EXISTS` に変えるとアラームのない M6 だけが残ります。

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT DISTINCT t.sensor
FROM tree t
WHERE t.sensor IS NOT NULL
  AND EXISTS (SELECT 1 FROM BIM_ALARM a WHERE a.sensor = t.sensor)
ORDER BY t.sensor;
```

### 設備の機種、稼働状態、センサー登録を確認する {#check-models-live-status-and-sensor-registration}

LOOKUP に登録された設備だけを選び、VOLATILE から状態を読み出します。測定値が 0 件でもセンサーが登録されている場合があるので、TAG の METADATA で登録の有無を確認します。
M6 の状態と登録名はどちらも NULL です。

```sql
CREATE LOOKUP TABLE BIM_ASSET (node_id LONG PRIMARY KEY, model VARCHAR(16));
CREATE VOLATILE TABLE BIM_STATE (node_id LONG PRIMARY KEY, is_online INTEGER);
INSERT INTO BIM_ASSET VALUES (5, 'PUMP');
INSERT INTO BIM_ASSET VALUES (6, 'FAN');
INSERT INTO BIM_STATE VALUES (5, 1);

WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT t.id, a.model, t.sensor, s.is_online, m.name AS registered_name
FROM tree t JOIN BIM_ASSET a ON t.id = a.node_id
LEFT JOIN BIM_STATE s ON t.id = s.node_id
LEFT JOIN BIM_USAGE METADATA m ON t.sensor = m.name
ORDER BY t.id;
```

| ID | MODEL | SENSOR | IS_ONLINE | REGISTERED_NAME |
|---:|---|---|---:|---|
| 5 | PUMP | M5 | 1 | M5 |
| 6 | FAN | M6 | NULL | NULL |

### センサー一覧と測定値を 2 段階で取得する {#retrieve-the-sensor-list-and-readings-in-two-steps}

再帰探索はできても最後の TAG 結合で `ERR-02362` が発生する環境では、先にセンサー名を取得します。2 番目のクエリの M5 と M6 は最初の結果です。
アプリケーションでは名前をバインドし、リストが空なら 2 番目のクエリを省略します。名前が多ければ重複を除いて分割して照会します。2 回の照会の間にデータが変わる可能性があります。
各グループの件数と合計をそれぞれ加算し、測定値がまったくなければ SQL の `SUM` と同様に合計は NULL として扱います。

```sql
WITH RECURSIVE tree(id, sensor) AS (
    SELECT node_id, tag_name FROM BIM_NODE WHERE node_id = 4
    UNION ALL
    SELECT n.node_id, n.tag_name
    FROM BIM_NODE n JOIN tree t ON n.parent_id = t.id
)
SELECT DISTINCT sensor FROM tree WHERE sensor IS NOT NULL ORDER BY sensor;

SELECT COUNT(*), SUM(value) FROM BIM_USAGE
WHERE name IN ('M5', 'M6')
  AND time >= TO_DATE('2026-01-01')
  AND time < TO_DATE('2026-01-02');
```

### 実習用テーブルを削除する {#drop-the-example-tables}

```sql
DROP TABLE BIM_STATE;
DROP TABLE BIM_ASSET;
DROP TABLE BIM_ALARM;
DROP TABLE BIM_USAGE;
DROP TABLE BIM_NODE;
```
