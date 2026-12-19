---
type: dbms
title: JSON 경로와 문서 전체 ROLLUP
weight: 80
toc: true
description: 세 문서 중 숫자가 있는 두 건으로 평균을 구하고 JSON 필드의 null과 SQL NULL 입력을 구분합니다.
nextstep: tables/rollup/custom-rollup
aliases:
  - /dbms/tag-rollup-usage/json-summarized-rollup/
  - /dbms-9.0/tag-rollup-usage/json-summarized-rollup/
---

{{< dbms_since >}}

장비가 JSON 문서 세 개를 보냈지만 측정값 `metric`에 숫자가 있는 문서는 두 개입니다.
문서 건수와 평균을 계산할 숫자의 개수를 구분하세요.

| 측정 시각 | 넣으려는 값 | 저장된 문서 | `metric` 평균에 포함 |
|---|---|---|---|
| 00시 00분 00초 | 숫자 10이 있는 문서 | 예 | 10 |
| 00시 00분 10초 | 숫자 20이 있는 문서 | 예 | 20 |
| 00시 00분 20초 | `metric`이 JSON `null`인 문서 | 예 | 제외 |
| 00시 00분 30초 | 문서 전체를 SQL NULL로 입력 | [입력 거부](#json-column-null) | 제외 |

처음 세 행을 입력하면 [문서 전체 집계](#json-rollup-count)에서 건수는 **3**입니다.
`metric` 경로의 숫자는 **2개**이므로 평균은 (10 + 20) ÷ 2 = **15**입니다.

<a id="json-summarized-rollup"></a>

## JSON 경로와 문서 전체 집계

JSON 경로 ROLLUP은 지정 경로에서 숫자 값을 집계합니다. 문서 전체 ROLLUP은
JSON SUMMARIZED 컬럼의 숫자 경로별 통계를 유지합니다. 경로가 없는 값, JSON null,
SQL NULL과 배열을 같은 표본으로 해석하지 않습니다.

## 준비

```sql
CREATE TAG TABLE ch6_json (
    name VARCHAR(32) PRIMARY KEY,
    time DATETIME BASETIME,
    value JSON SUMMARIZED
);
CREATE ROLLUP ch6_json_metric ON ch6_json(value.metric) INTERVAL 1 MIN;
CREATE ROLLUP ch6_json_whole ON ch6_json(value) INTERVAL 1 MIN;
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:00'),
    '{"metric":10,"nested":{"x":2},"status":"OK","items":[1,2]}');
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:10'),
    '{"metric":20,"nested":{"x":4},"status":"WARN","items":[3,4]}');
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:20'),
    '{"metric":null,"status":false}');
EXEC TABLE_FLUSH(ch6_json);
ALTER ROLLUP ch6_json_metric FORCE;
ALTER ROLLUP ch6_json_whole FORCE;
```

<a id="json-column-null"></a>

### JSON 안의 null과 SQL NULL 구분

세 번째 문서는 `{"metric":null,"status":false}`입니다. 문서 자체가 있으므로 저장되고,
`metric` 경로의 숫자 집계에서만 빠집니다.

다음은 **실패를 확인하는 선택 실습**입니다. Machbase 9.0에서 위와 같이 생성한
`value JSON SUMMARIZED` 컬럼에 SQL NULL을 넣으면 `ERR-01345`가 발생합니다.
원본이 세 행으로 유지되므로 이 문장을 건너뛰어도 이후 결과는 같습니다.

```sql
INSERT INTO ch6_json VALUES ('S1', TO_DATE('2026-01-01 00:00:30'), NULL);
```

일반 JSON 컬럼에서 SQL NULL과 JSON `null`을 함께 저장하는 경우는
[TRANSACTION의 백업과 복원 예제](/kr/dbms/operations/admin/backup-restore-mount/#backup-practice)에서 비교합니다.

## 경로 집계 비교

```sql
SELECT DATE_TRUNC('minute', time) AS bucket,
       COUNT(JSON_EXTRACT_DOUBLE(value, '$.metric')),
       AVG(JSON_EXTRACT_DOUBLE(value, '$.metric'))
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_json_metric) */
       rollup('min', 1, time) AS bucket,
       COUNT(value.metric), AVG(value.metric)
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;

SELECT /*+ ROLLUP_TABLE(ch6_json_metric) */
       rollup('min', 1, time) AS bucket, AVG(value->'$.metric')
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

`metric`의 유효 숫자는 10과 20이고 평균은 15입니다. `value.metric`과 `value->'$.metric'`은 같은 경로를 나타냅니다.
특정 배열 요소를 경로로 지정하는 것과 문서 전체 집계가 배열을 자동 전개하는 것은 다릅니다.
경로 선언의 예로 `value.items[0]."metric-id"`를 사용할 수 있지만 해당 JSON 구조와 숫자
표본이 실제로 있는지 먼저 확인해야 합니다.

<a id="json-rollup-count"></a>

## 문서 전체 집계와 COUNT

```sql
SELECT COUNT(*) AS raw_rows, COUNT(value) AS raw_documents FROM ch6_json;

SELECT /*+ ROLLUP_TABLE(ch6_json_whole) */
       rollup('min', 1, time) AS bucket,
       COUNT(value), AVG(value), MIN(value), MAX(value), SUM(value)
  FROM ch6_json WHERE name = 'S1'
 GROUP BY bucket ORDER BY bucket;
```

| 집계 대상 | 결과 | 해석 |
|---|---:|---|
| 원본 `COUNT(*)` | 3 | 저장에 성공한 세 행 |
| 원본 `COUNT(value)` | 3 | 세 행 모두 JSON 문서가 있음 |
| 문서 전체 ROLLUP `COUNT(value)` | 3 | 저장된 문서 집계 건수를 합산 |
| `metric` 경로 ROLLUP `COUNT(value.metric)` | 2 | 해당 경로에 숫자가 있는 두 문서 |

문서 전체의 건수를 특정 경로의 평균 계산에 쓰지 마세요. 문서 안의 JSON `null`을 숫자 0으로
취급하면 평균이 10으로 잘못 계산됩니다.

AVG 결과의 metric은 15, nested.x는 3이며 각 경로의 유효 숫자 표본으로 계산합니다.
문자열, 불리언, JSON null, 배열은 숫자 집계에서 제외되고 비숫자 경로는 null 또는 생략으로
나타날 수 있습니다. JSON 직렬화의 키 순서를 고정된 문자열 결과로 비교하지 않습니다.
숫자 경로가 하나도 없는 문서는 별도 표본으로 결과를 확인하세요.

JSON 경로 집계와 문서 전체 집계는 후보 모드가 다릅니다. 서로 다른 모드의 ROLLUP을
힌트로 강제해서 같은 결과가 된다고 가정하지 마십시오. 유효하지 않은 JSON은 입력 오류입니다.

## 정리

```sql
DROP ROLLUP ch6_json_whole;
DROP ROLLUP ch6_json_metric;
DROP TABLE ch6_json;
```
