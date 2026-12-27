---
type: dbms
title: "DATE · 달력 날짜"
weight: 70
toc: true
description: "생산일을 기록하고 윤년의 일수 차이, 날짜와 시각을 합친 결과, 세션 시간대의 영향을 확인합니다."
aliases:
  - /dbms/reference/sql/types/date/
---

{{< dbms_since "v9.0.0" >}}

생산일처럼 달력의 날짜만 저장합니다. `DATE 'YYYY-MM-DD'`에서 연도는 네 자리, 월과 일은 두 자리입니다. 범위는 0001-01-01부터
9999-12-31까지입니다.

```sql
SELECT DATE '2024-02-29', DATE '2024-03-01' - DATE '2024-02-28';
```

2024년은 윤년이므로 결과는 2월 29일과 일수 차이 `2`입니다. 존재하지 않는 날짜는 입력할 수 없습니다.

## 시각이 필요한지 먼저 확인하기

| 값 | 표현 방법 | 기준 |
|---|---|---|
| 생산일 | `DATE '2024-02-29'` | 달력 날짜만 저장. 세션 시간대를 바꿔도 같음 |
| 생산일의 작업 시작 | `DATE '2024-02-29' + TIME '09:00'` | [세션 시간대의 시작 시각](/kr/dbms/sql/types/time/#work-plan) |
| 특정 지역에서의 일정 | [TIMESTAMP WITHOUT TIME ZONE](/kr/dbms/sql/types/local-timestamp/) | 지역 이름과 현지 날짜·시각을 함께 기록 |

`CAST(d AS DATETIME)`이나 DATETIME과의 비교에서는 세션 지역의 자정을 사용합니다.
[DATETIME 표현 범위](/kr/dbms/sql/types/#datetime)를 벗어나면 변환이 실패합니다.
예를 들어 1900년의 생산일은 DATE로 읽을 수 있어도 DATETIME으로 변환할 수 없습니다.

## 날짜 계산과 서식

```sql
SELECT DATE '2024-02-29' AS d;
SELECT CAST('2024-05-06' AS DATE) AS d;
SELECT DATE '2024-02-29' + 1 AS d,
       DATE '2024-03-01' - DATE '2024-02-29' AS n;
SELECT DATE '2024-02-28' + 1 AS leap_day,
       DATE '2024-03-01' - DATE '2024-02-28' AS elapsed_days;
SELECT TO_CHAR(DATE '2024-05-06', 'YYYY/MM/DD DAY') AS day_label,
       TO_CHAR(TIME '12:34:56.123456789', 'HH24:MI:SS.mmmuuu') AS clock_label;
```

| 계산 | 결과 | 타입 |
|---|---|---|
| 2월 28일 + 1 | 2024-02-29 | DATE |
| 2월 29일 + 1 | 2024-03-01 | DATE |
| 3월 1일 − 2월 29일 | 1 | 정수 일수 |
| 3월 1일 − 2월 28일 | 2 | 정수 일수 |

`TO_CHAR`에서 `DAY`는 요일이고 `DD`는 일자입니다.
`TO_DATE`는 DATETIME을 반환합니다. 달력 날짜만 필요할 때는 위의 `CAST(... AS DATE)`를 사용하세요.
[월 단위 이동과 INTERVAL](/kr/dbms/sql/syntax/interval/)에서 월말에 더하는 방법을 확인합니다.

## 시각과 함께 비교하기 {#date-time}

날짜와 시각을 함께 대입하거나 `BETWEEN`, `IN`으로 비교할 때는 [세션 시간대와 변환 기준](/kr/dbms/query/time-zones/#mixed-time)을 확인하세요.
