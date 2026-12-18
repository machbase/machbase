---
type: dbms-v2
toc: true
title: SELECT의 입력·조건·집계·정렬
weight: 1
description: 온도 세 건을 읽고 필요한 행만 남긴 다음 평균과 최댓값을 계산합니다.
---

{{< dbms_since >}}

[첫 센서 기록](/kr/dbms-v2/getting-started/first-sensor/)에서 `V2_TEMPS`를 만들고
`motor-A` 온도 세 건을 넣은 뒤 같은 연결에서 확인합니다. 이미 31, 35, 34°C를 넣었다면
재입력하지 마세요. 앞 실습의 마지막 `DROP TABLE`을 실행했다면 테이블 생성과 입력부터 다시 진행하세요.
여기서는 시계열 공통 실습의 `TS13_` 테이블을 사용하지 않습니다.

## 시간 범위로 입력 줄이기

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:10')
  AND time <  TO_DATE('2026-01-01 10:00:30')
ORDER BY time;
```

시작 시각을 포함하고 종료 시각은 제외합니다. 10시 정각의 31°C는 시작 전입니다.

| 이름 | 시각 | 온도 |
|---|---|---:|
| motor-A | 10:00:10 | 35 |
| motor-A | 10:00:20 | 34 |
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

이번에는 `GROUP BY name`으로 같은 센서의 두 행을 한 행으로 요약합니다.
평균은 `(35 + 34) ÷ 2 = 34.5`이고 최고 온도는 35입니다. `COUNT(*)`는 입력 행을 세고 `AVG`와 `MAX`는 NULL이 아닌 측정값을 사용합니다.
관측을 남긴 채 각 행에 평균을 붙이려면 [윈도 함수](/kr/dbms-v2/sql/syntax/window-function-over-syntax/)를,
공통 시간 구간으로 요약하려면 [SAMPLE BY](/kr/dbms-v2/query/sample/)를 선택하세요.

[SELECT 전체 문법](/kr/dbms-v2/sql/syntax/select-syntax/)을 확인하세요.
[실습 종료 SQL](/assets/dbms-v2/start/finish-sensor.sql)은 `V2_TEMPS`를 삭제합니다.
온도 세 건을 쓰는 다른 실습도 마쳤을 때 한 번만 실행하세요.
