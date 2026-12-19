---
type: dbms
title: TAG 설계 사례와 건물 사용량 집계
weight: 90
toc: true
description: 공장 센서, 에너지 계량, 차량 위치를 모델링하고 여러 설비가 공유하는 계량기의 중복을 피합니다.
nextstep: cookbook/building
aliases:
  - /dbms/tag-table-usage/patterns-scenarios/
  - /dbms-9.0/tag-table-usage/patterns-scenarios/
---

{{< dbms_since >}}

계량기 한 대를 두 설비가 공유할 때는 건물 전체와 설비별 보고서의 합계가 달라질 수 있습니다.
[건물 사용량 실습](#building-sensors)에서는 같은 측정값이 어디에서 두 번 세어지는지 확인합니다.

| 대상 | 먼저 정할 기준 | 실습 |
|---|---|---|
| 공장 센서 | 온도와 압력을 어느 이름과 단위로 구분할지 | [센서 데이터](#factory-sensor) |
| 전력 계량기 | 값이 구간별 사용량인지 누적 지침인지 | [에너지 모니터링](#energy-sensor) |
| 이동체 | 하나의 좌표에 대응할 시각과 차량 ID | [차량 추적](#차량이동체-추적) |

각 예제는 별도로 실행합니다. 같은 이름의 기존 테이블이 없는지 확인하세요.

<a id="use-cases-tag"></a>

## 활용 사례

<a id="factory-sensor"></a>

### IoT 센서 데이터

공장, 빌딩, 인프라에 설치된 다양한 센서 데이터를 단일 TAG 테이블에서 관리합니다.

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

이 모델은 한 장비의 같은 시각 관측을 여러 컬럼에 저장합니다. 항목별 태그
`.../TEMP`, `.../VIBRATION`을 사용하려면 `name, time, value` 형태의 단일 값 모델을
검토합니다. 항목별 측정 시각이 다르면 NULL과 품질 상태로 그 차이를 표현하십시오.

<a id="energy-sensor"></a>

### 에너지 모니터링

전력, 가스, 수도 계량기 데이터를 시간별로 수집합니다.

```sql
CREATE TAG TABLE energy_meter (
    meter_id  VARCHAR(64) PRIMARY KEY,
    time      DATETIME    BASETIME,
    kwh       DOUBLE,
    voltage   DOUBLE,
    current   DOUBLE
);
```

`kwh`가 누적 계량값이면 AVG(kwh)는 지시값의 평균이지 구간 사용량이 아닙니다.
소비량은 구간 경계값의 차이에 초기화, 교체, 누락 처리 규칙을 적용해 계산합니다.
전력 kW와 전력량 kWh를 구분하고 메타데이터나 수집 계약에 단위를 명시합니다.

<a id="차량이동체-추적"></a>

### 차량과 이동체 추적

GPS 좌표와 속도를 시계열로 기록합니다.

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

좌표계, 위도, 경도와 속도의 단위를 수집 계약에 명시합니다. 위치 결측을 숫자 0으로
대체하면 실제 좌표와 구분할 수 없습니다. 이 테이블을 만들었다고 공간 인덱스나 경로 매칭이
자동 제공되는 것은 아니며, 차량과 시간 구간으로 먼저 조회하고 필요한 분석을 수행합니다.

### 부적합한 경우

- 태그 이름이 매 레코드마다 달라지는 경우 (태그 수 폭발)
- 태그/시간 범위 없이 전체 데이터를 자주 UPDATE해야 하는 경우
- 단순 이벤트 로그 (LOG 테이블 권장)

## 결과 확인과 정리

첫 예제의 조회에는 `F01/LINE-A/MOTOR-01`의 온도 75.3, 진동 0.15, 전류 2.4가 **한 행**에 나옵니다.
에너지·차량 예제는 테이블 구조만 만들므로 원본을 넣기 전에는 비어 있습니다.

```sql
SELECT name, time, temperature, vibration, current FROM factory_sensor;
```

세 예제 중 선택한 것만 실행했다면 자신이 만든 테이블의 삭제문만 실행하세요.

```sql
DROP TABLE factory_sensor;
DROP TABLE energy_meter;
DROP TABLE vehicle_track;
```

## 건물의 하위 설비를 찾아 센서 데이터 집계하기 {#building-sensors}

{{< dbms_since "v9.0.0" >}}

건물 4의 하루 사용량은 얼마일까요? 설비 5와 7은 같은 계량기 M5를 사용합니다.
설비별 사용량을 그대로 더하면 M5를 두 번 세게 됩니다. 건물 전체를 집계할 때는 `IN`으로 센서를 고르고,
설비별로 표시할 때는 `JOIN`으로 각 설비에 측정값을 연결합니다.

Standard Edition의 빈 실습 스키마에서 순서대로 실행합니다.
[건물 사용량 실습](/kr/dbms/cookbook/building/)에서도 `BIM_NODE`와 `BIM_USAGE`를 사용합니다.
같은 이름의 테이블이 이미 있으면 다른 실습 환경에서 시작하거나 본인이 만든 이전 실습 객체인지 먼저 확인하세요.
마지막 단계에서 정리할 다섯 테이블은 이 사례에 필요한 테이블입니다.

[전체 실습 SQL 다운로드](/assets/dbms-9.0/building-sensors.sql)

{{< dbms-lab "hierarchy" "건물 합계와 설비별 합계 비교" >}}

위에서 **결합 방법**을 바꿔 보세요. M5의 두 측정값을 합한 11이 설비 5와 설비 7에 각각 나타납니다.
두 행을 그대로 합친 22는 건물의 실제 사용량보다 큽니다. 측정값이 없는 M6을 함께 표시하려면
`DISTINCT 후 LEFT JOIN`을 선택하세요. [건물 집계 실습](/kr/dbms/cookbook/building/)에서도 이 문제를 단계별로 다룹니다.

### 계층과 측정값 준비

BIM_NODE의 `parent_id`는 상위 노드를 가리킵니다. 건물 4 바로 아래에 층 40과 설비 7이 있고
층 40 아래에는 설비 5와 6이 있습니다. M6은 아직 측정값이 없고 M9는 건물 4에 속하지 않습니다.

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

### 건물 전체 사용량 구하기

건물과 층에는 센서 이름이 없습니다. 이 노드를 거쳐 자식까지 내려간 후에 `NULL`을 제외합니다.
1월 1일 0시부터 다음 날 0시 직전까지 조회하면 날짜 경계의 측정값을 중복 집계하지 않습니다.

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

M5의 두 측정값 2와 9만 남아 **2건, 합계 11**입니다. 반대로 `NOT IN`을 사용할 때도
목록에 NULL이 있으면 비교 결과가 UNKNOWN이 될 수 있으므로 NULL을 제외하거나 `NOT EXISTS`를 사용합니다.

### 설비별 사용량 표시하기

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

이 쿼리는 전체 이력을 조회합니다. 두 설비의 결과를 더하면 4건, 합계 22가 됩니다.
재귀식에서 `UNION`을 사용해도 전체 행을 비교하므로 ID가 다른 두 행은 모두 남습니다.

### 측정값이 없는 센서도 표시하기

후속 CTE에서 이름만 `DISTINCT`로 추립니다. 시간 조건을 `LEFT JOIN`의 ON에 두어 M6을 남깁니다.
WHERE로 옮기면 M6이 사라집니다. `COUNT(*)`는 일치하는 값이 없어도 한 행을 세므로 `COUNT(d.name)`으로 관측 수를 구합니다.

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

### 사용량과 경보 건수 함께 조회하기

측정값 2건과 경보 3건을 직접 조인하면 6행이 됩니다. 센서별로 먼저 집계하면 M5의 사용량은 11,
경보는 3건입니다. 경보는 전체 이력을 집계합니다. 기간을 제한하려면 `alarms`에도 시간 조건을 지정합니다.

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

### 경보가 있는 센서 찾기

경보가 있는지 `EXISTS`로 확인하고 `DISTINCT`로 M5를 한 번만 표시합니다.
`NOT EXISTS`로 바꾸면 경보가 없는 M6만 남습니다.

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

### 설비 모델과 가동 상태, 센서 등록 여부 확인하기

LOOKUP에 등록된 설비만 고른 후 VOLATILE에서 상태를 읽습니다. 측정값이 0건이어도 등록된 센서일 수 있으므로
TAG의 METADATA에서 등록 여부를 확인합니다. M6의 상태와 등록 이름은 모두 NULL입니다.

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

### 센서 목록과 측정값을 두 단계로 조회하기

재귀 탐색은 되지만 최종 TAG 결합에서 `ERR-02362`가 발생하는 환경에서는 센서 이름을 먼저 구합니다.
두 번째 쿼리의 M5와 M6은 첫 번째 결과입니다. 애플리케이션에서는 이름을 바인딩하고 목록이 비면 두 번째 조회를 생략합니다.
이름이 많으면 중복을 제거한 뒤 나누어 조회합니다. 두 조회 사이에 데이터가 바뀔 수 있습니다.
여러 묶음의 건수와 합계를 각각 더합니다. 측정값이 전혀 없으면 SQL의 `SUM`과 같이 합계는 NULL로 처리합니다.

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

### 실습 테이블 삭제하기

```sql
DROP TABLE BIM_STATE;
DROP TABLE BIM_ASSET;
DROP TABLE BIM_ALARM;
DROP TABLE BIM_USAGE;
DROP TABLE BIM_NODE;
```
