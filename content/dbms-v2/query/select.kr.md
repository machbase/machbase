---
type: dbms-v2
toc: true
title: SELECT의 입력·조건·집계·정렬
weight: 1
description: 온도 세 건을 읽고 필요한 행만 남긴 다음 평균과 최댓값을 계산합니다.
---

{{< dbms_since >}}

[첫 센서 기록](/kr/dbms-v2/getting-started/first-sensor/)을 실행한 뒤 같은 연결에서 확인합니다.
`motor-A`에 시각 순으로 31, 35, 34°C가 들어 있는 예입니다.

## 시간 범위로 입력 줄이기

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:10')
  AND time <  TO_DATE('2026-01-01 10:00:30')
ORDER BY time;
```

첫 값 31은 10시 00분 00초이므로 제외됩니다. 나머지 두 값은 시각 순서대로 35와 34입니다.
바로 뒤 구간을 10시 00분 30초부터 조회하면 경계 시각의 데이터가 중복되지 않습니다.

## 행을 센서별로 요약하기

```sql
SELECT name, COUNT(*) AS n, AVG(value) AS mean_value, MAX(value) AS peak
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:10')
  AND time <  TO_DATE('2026-01-01 10:00:30')
GROUP BY name
ORDER BY name;
```

| name | n | mean_value | peak |
|---|---:|---:|---:|
| motor-A | 2 | 34.5 | 35 |

같은 필터를 사용했지만 결과는 한 행입니다. `COUNT(*)`는 입력 행을 세고 `AVG`와 `MAX`는 NULL이 아닌 측정값을 사용합니다.
관측을 남긴 채 각 행에 평균을 붙이려면 [윈도 함수](/kr/dbms-v2/sql/syntax/window-function-over-syntax/)를,
공통 시간 구간으로 요약하려면 [SAMPLE BY](/kr/dbms-v2/query/sample/)를 선택하세요.

[SELECT 전체 문법](/kr/dbms-v2/sql/syntax/select-syntax/) · [실습 종료 SQL](/assets/dbms-v2/start/finish-sensor.sql)
