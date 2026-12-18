---
type: dbms-v2
title: TIME
weight: 80
toc: true
original: /kr/dbms/reference/sql/types/time/
---

{{< dbms_since "v9.0.0" >}}

매일 반복되는 시작 시각을 `TIME(p)`에 저장합니다. `p`는 소수 초 자릿수로 0–9이며 기본값은 9입니다. 시간 간격 계산에는
[INTERVAL](/kr/dbms-v2/sql/syntax/interval/)을 사용합니다.

```sql
SELECT CAST('08:30:00.123456789' AS TIME(6));
```

결과는 `08:30:00.123457`입니다. 저장과 CAST 모두 지정한 자릿수에서 반올림합니다.

`TIME '08:30'`처럼 초를 생략할 수 있습니다. 범위는 00:00:00–23:59:59.999999999입니다. 24시, 윤초, 시차가 붙은 값, 반올림으로 다음 날이 되는 값은 거절됩니다.

## 근무일과 시작 시각 결합 {#work-plan}

```sql
CREATE LOG TABLE MB90_work_plan (
    employee_id INTEGER,
    on_duty BOOLEAN NOT NULL DEFAULT TRUE,
    work_day DATE,
    starts_at TIME(6) DEFAULT TIME '09:00'
);
INSERT INTO MB90_work_plan (employee_id, work_day)
VALUES (101, DATE '2024-02-29');
INSERT INTO MB90_work_plan VALUES
    (102, TRUE, DATE '2024-03-01', TIME '08:30:00.123456789');
INSERT INTO MB90_work_plan VALUES
    (103, FALSE, DATE '2024-03-01', NULL);
SELECT employee_id, work_day, starts_at
FROM MB90_work_plan
WHERE on_duty
ORDER BY employee_id;
```

| employee_id | work_day | starts_at |
|---|---|---|
| 101 | 2024-02-29 | 09:00:00.000000 |
| 102 | 2024-03-01 | 08:30:00.123457 |

103번은 휴무라 결과에서 빠집니다. 아래에서 날짜와 시각을 더하면 서울 기준 DATETIME이 됩니다. UTC 5월 6일 23시는 서울에서 5월 7일 08시입니다.

```sql
ALTER SESSION SET TIMEZONE='Asia/Seoul';
SELECT work_day + starts_at AS local_start
FROM MB90_work_plan WHERE employee_id = 101;
SELECT CAST(TO_DATE('2024-05-06T23:00:00Z') AS DATE) AS seoul_day,
       CAST(TO_DATE('2024-05-06T23:00:00Z') AS TIME) AS seoul_time;
```

[Python 조회](/kr/dbms-v2/connect/python/#nano90) 후 실습용 테이블을 삭제하세요.

```sql
DROP TABLE MB90_work_plan;
```

마지막으로 아래 값은 반올림하면 다음 날이 되어 2040 오류를 반환합니다.

```sql
SELECT CAST('23:59:59.5' AS TIME(0));
```
