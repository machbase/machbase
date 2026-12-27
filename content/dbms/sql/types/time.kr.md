---
type: dbms
title: "TIME · 하루 안의 시각"
weight: 80
toc: true
description: "반복 근무 시작 시각을 저장하고 소수 초 반올림, 자정 경계와 날짜를 더했을 때의 차이를 확인합니다."
aliases:
  - /dbms/reference/sql/types/time/
---

{{< dbms_since "v9.0.0" >}}

매일 반복되는 시작 시각을 `TIME(p)`에 저장합니다. `p`는 소수 초 자릿수로 0–9이며 기본값은 9입니다. 시간 간격 계산에는
[INTERVAL](/kr/dbms/sql/syntax/interval/)을 사용합니다.

```sql
SELECT CAST('08:30:00.123456789' AS TIME(6));
```

결과는 `08:30:00.123457`입니다. 저장과 CAST 모두 지정한 자릿수에서 반올림합니다.

| 선언 | 초 아래 자릿수 | 같은 입력의 시각 |
|---|---:|---|
| `TIME(0)` | 0 | `08:30:00` |
| `TIME(3)` | 3 | `08:30:00.123` |
| `TIME(6)` | 6 | `08:30:00.123457` |
| `TIME` 또는 `TIME(9)` | 9 | `08:30:00.123456789` |

`TIME '08:30'`처럼 초를 생략할 수 있습니다. 범위는 00:00:00–23:59:59.999999999입니다. 24시, 윤초, 시차가 붙은 값, 반올림으로 다음 날이 되는 값은 거절됩니다.

## 근무일과 시작 시각 결합 {#work-plan}

근무일, 근무 여부, 시작 시각을 따로 둡니다. 아래 예제에서 101번은 두 열을 생략하여
`TRUE`와 09:00을 기본값으로 받습니다. 103번은 휴무이며 시작 시각에 NULL을 명시해 두었습니다.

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

103번은 `WHERE on_duty`가 거짓이어서 결과에서 빠집니다.
다음은 세션 시간대를 서울로 변경하여 날짜와 시각을 합친 뒤, UTC 시각을 서울의 날짜·시각으로 나누는 예입니다.
[현재 세션 시간대](/kr/dbms/sql/syntax/system-session-alter-syntax/#settings90)를 먼저 확인하세요.

```sql
ALTER SESSION SET TIMEZONE='Asia/Seoul';
SELECT work_day + starts_at AS local_start
FROM MB90_work_plan WHERE employee_id = 101;
SELECT CAST(TO_DATE('2024-05-06T23:00:00Z') AS DATE) AS seoul_day,
       CAST(TO_DATE('2024-05-06T23:00:00Z') AS TIME) AS seoul_time;
```

`local_start`는 서울 기준 2024년 2월 29일 09시인 DATETIME입니다.
UTC 5월 6일 23시는 서울에서 5월 7일 08시이므로 `seoul_day`와 `seoul_time`이
모두 UTC의 원래 값과 다릅니다.

확인이 끝나면 세션 시간대를 원래 값으로 되돌리세요.
[Python 조회](/kr/dbms/connect/python/#nano90)를 이어서 할 경우 테이블은 그때까지 유지합니다.
마지막으로 이 실습에서 만든 테이블만 정리합니다.

```sql
DROP TABLE MB90_work_plan;
```

## 자정에 가까운 입력

다음 문장은 반올림하면 24:00:00이 되어 `ERR-02040`을 반환합니다.
소수 초까지 보존해야 한다면 자릿수를 늘리세요. 계산 결과가 다음 날로 넘어간 사실도
저장해야 한다면 [날짜와 시각을 먼저 더한 뒤 기간을 계산](/kr/dbms/sql/syntax/interval/#날짜와-시각을-합치는-순서)합니다.

```sql
SELECT CAST('23:59:59.5' AS TIME(0));
```

## 반올림 후 범위 확인 {#round-limit}

`TIME(p)`와 `TIMESTAMP(p) WITHOUT TIME ZONE`은 지정한 소수 초 정밀도로 반올림한 **결과**가 허용 범위 안에 있어야 합니다.
예를 들어 `23:59:59.9999`를 `TIME(3)`에 넣으면 다음 날로 넘어갑니다. 범위를 벗어나면 INSERT와 APPEND 모두 `ERR-02040`을 보고합니다. APPEND의 실패 행을 확인하고 [시간 타입 간 변환](/kr/dbms/query/time-zones/#mixed-time)도 점검하세요.
