---
type: dbms-v2
title: DATE
weight: 70
toc: true
original: /kr/dbms/reference/sql/types/date/
---

{{< dbms_since "v9.0.0" >}}

생산일처럼 달력의 날짜만 저장합니다. `DATE 'YYYY-MM-DD'`에서 연도는 네 자리, 월과 일은 두 자리입니다. 범위는 0001-01-01부터
9999-12-31까지입니다.

```sql
SELECT DATE '2024-02-29', DATE '2024-03-01' - DATE '2024-02-28';
```

2024년은 윤년이므로 결과는 2월 29일과 일수 차이 `2`입니다. 존재하지 않는 날짜는 입력할 수 없습니다.

세션 시간대를 바꿔도 날짜는 그대로입니다. `CAST(d AS DATETIME)`이나 DATETIME과의 비교에서는 세션 지역의 자정을 사용합니다. 변환할 순간이 DATETIME
범위를 벗어나면 오류가 발생합니다.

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

2024년 2월 28일에 1을 더하면 2월 29일입니다. 두 날짜의 차이는 정수 일수입니다. `TO_CHAR`에서 `DAY`는 요일이고 `DD`는 일자입니다. `TO_DATE`의
반환 타입은 DATETIME입니다.
