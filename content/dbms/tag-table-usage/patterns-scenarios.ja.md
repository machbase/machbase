---
type: docs
title: '5.9 活用パターンとシナリオ'
weight: 90
toc: true
aliases:
  - /dbms-9.0/tag-table-usage/patterns-scenarios/
---

{{< dbms_since >}}

各例は独立した実習です。テーブルの作成前に同名のオブジェクトがないことを確認します。
タグ名、1回の観測の意味、値の単位、欠損ポリシーを先に決めてからDDLを適用します。

<a id="use-cases-tag"></a>

## 活用例

### IoTセンサーデータ

工場、ビル、インフラに設置された各種センサーのデータを1つのTAGテーブルで管理します。

```sql
CREATE TAG TABLE factory_sensor (
    name        VARCHAR(128) PRIMARY KEY,
    time        DATETIME     BASETIME,
    temperature DOUBLE,
    vibration   DOUBLE,
    current     DOUBLE
);

-- 同じ設備の同じ観測による測定値を1行にまとめます。
INSERT INTO factory_sensor VALUES (
    'F01/LINE-A/MOTOR-01',
    NOW,
    75.3, 0.15, 2.4
);
```

このモデルは、1台の装置の同時刻の観測を複数列に保存します。項目別のタグ
`.../TEMP`、`.../VIBRATION`を使用する場合は、`name, time, value`形式の単一値モデルを
検討します。項目ごとに測定時刻が異なる場合は、NULLと品質状態でその違いを表現してください。

### エネルギー監視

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

`kwh`が累積計量値の場合、AVG(kwh)は指示値の平均であり、区間使用量ではありません。
消費量は区間境界値の差にリセット・交換・欠損の処理規則を適用して計算します。
電力kWと電力量kWhを区別し、メタデータや収集仕様に単位を明記します。

### 車両・移動体の追跡

GPS座標と速度を時系列で記録します。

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

座標系、緯度・経度、速度の単位を収集仕様に明記します。位置の欠損を数値0で置き換えると、
実際の座標と区別できません。このテーブルの作成によって空間インデックスや経路マッチングが
自動提供されるわけではありません。まず車両・時間区間で検索し、必要な分析を実行します。

### 適していない場合

- レコードごとにタグ名が変わる場合（タグ数の急増）
- タグ・時間範囲を指定せず、全データを頻繁にUPDATEする必要がある場合
- 単純なイベントログ（LOGテーブルを推奨）


## 結果の確認と後片付け

IoTの例では、次の検索で3つの測定値が同じ1行として返ることを確認します。

```sql
SELECT name, time, temperature, vibration, current FROM factory_sensor;
DROP TABLE factory_sensor;
DROP TABLE energy_meter;
DROP TABLE vehicle_track;
```

後片付けは、このページで実際に作成したテーブルだけに適用します。

## 建物内の設備をたどってセンサーの測定値を集計する {#building-sensors}

{{< dbms_since "v9.0.0" >}}

建物 4 の 1 日の使用量を求めます。設備 5 と 7 は同じメーター M5 を使うため、
設備別の使用量を足すと M5 を二重に計上します。建物全体の集計には `IN` でセンサーを選び、
設備別の表示には `JOIN` で各設備に測定値を結び付けます。

Standard Edition の空の実習用スキーマで順番に実行します。最後に実習用テーブル 5 個を削除します。

[実習用 SQL をダウンロード](/assets/dbms-9.0/building-sensors.sql)

### 階層と測定値を準備する

BIM_NODE の `parent_id` は親を示します。建物 4 の直下にはフロア 40 と設備 7 があり、
フロア 40 には設備 5 と 6 があります。M6 にはまだ測定値がなく、M9 は建物 4 の対象外です。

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

### 建物全体の使用量を求める

建物とフロアにはセンサー名がありません。子ノードをたどった後で `NULL` を除きます。
1 月 1 日の開始を含めて 2 日の開始を除き、日付の境界での重複を防ぎます。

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

M5 の測定値 2 と 9 だけが残り、**2 件、合計 11** になります。逆に `NOT IN` を使うと、
リストに NULL がある場合に結果が UNKNOWN になり得るため、NULL を除くか `NOT EXISTS` を使います。

### 設備別の使用量を表示する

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

このクエリは全期間が対象です。両行を足すと 4 件、合計 22 になります。
再帰式を `UNION` に変えても行全体を比較するため、ID が異なる両方の行が残ります。

### 測定値のないセンサーも表示する

後続の CTE で名前だけを `DISTINCT` で抽出します。時間条件は `LEFT JOIN` の ON に置きます。
WHERE に移すと M6 が消えます。`COUNT(*)` は一致しない行も数えるため、観測数には `COUNT(d.name)` を使います。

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

### 使用量とアラーム件数をまとめて確認する

測定値 2 件とアラーム 3 件を直接結合すると 6 行になります。センサー別に先に集計すると M5 の使用量は 11、
アラームは 3 件です。アラームは全履歴が対象です。期間を限定するには `alarms` にも時間条件を加えます。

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

### アラームのあるセンサーを探す

`EXISTS` でアラームの有無を調べ、`DISTINCT` で M5 を一度だけ表示します。
`NOT EXISTS` に変えるとアラームのない M6 だけが残ります。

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

### 設備の機種、稼働状態、センサー登録を確認する

LOOKUP に登録された設備を選び、VOLATILE から状態を読みます。測定値が 0 件でも登録済みの場合があるため、
TAG の METADATA で登録を確認します。M6 の状態と登録名はどちらも NULL です。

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

### センサー名と測定値を 2 段階で取得する

再帰探索ができても最後の TAG 結合で `ERR-02362` が発生する環境では、先に名前を取得します。
後のクエリの M5 と M6 は最初の結果です。アプリケーションでは名前をバインドし、空のリストなら次の照会を省きます。
大量の名前は重複を除いてから分割します。照会の間にデータが変わる場合があります。
各バッチの件数と合計をそれぞれ加算します。測定値が 1 件もない場合は SQL の `SUM` と同様に合計は NULL とします。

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

### 実習用テーブルを削除する

```sql
DROP TABLE BIM_STATE;
DROP TABLE BIM_ASSET;
DROP TABLE BIM_ALARM;
DROP TABLE BIM_USAGE;
DROP TABLE BIM_NODE;
```
