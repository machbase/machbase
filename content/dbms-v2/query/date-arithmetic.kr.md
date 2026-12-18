---
type: dbms-v2
title: 달력 날짜와 경과 시간 계산
weight: 100
toc: true
original: /kr/dbms/time-series-sql/date-arithmetic/
description: 매일 같은 현지 시각의 점검과 실제 24시간 가동을 구분합니다.
---

{{< v2-path "지역 시각 처리" "입력 시각" "세션 시간대" "달력 또는 경과 간격" "표시 지역" >}}

교대 근무일을 기준으로 합산한다면 [지역별 시계](/kr/dbms-v2/query/time-zones/)에서 전환일을 먼저 확인하세요.

{{< dbms_since "v9.0.0" >}}

매일 현지 정오에 점검한다면 달력으로 하루를 더합니다. 장비를 24시간 가동한 시점을 찾을 때는 경과 시간을 더합니다. 두 계산이 달라지는 뉴욕의 여름 시간 전환일을 살펴봅니다.

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
```

3월 10일에는 시계가 한 시간 앞으로 이동합니다. 다음 날 정오는 23시간 뒤이고, 24시간 뒤는 13시입니다.

| tomorrow | elapsed |
|---|---|
| 2024-03-10 12:00:00 | 2024-03-10 13:00:00 |

가을에 같은 시각이 두 번 나타나면 전환 후 시차를 사용합니다. 어느 순간인지 직접 지정하려면 입력에 시차를 붙이세요. 실습은 별도 연결에서 실행한 후 연결을 닫으세요.

[INTERVAL](/kr/dbms-v2/sql/syntax/interval/) · [SAMPLE BY](/kr/dbms-v2/query/sample/)

## 월말과 윤년

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month',
       DATE '2023-01-31' + INTERVAL '1 month',
       DATE '2024-03-31' - INTERVAL '1 month';
SELECT DATE '2024-02-29' + INTERVAL '1 year';
SELECT DATE '2024-01-31' + INTERVAL '1 month' + INTERVAL '1 month' AS twice,
       DATE '2024-01-31' + INTERVAL '2 months' AS once_only;
```

대상 월에 같은 일자가 없으면 마지막 날을 사용합니다. 2024년 1월 31일에서 한 달씩 두 번 더하면 2월 29일을 거쳐 3월 29일이 됩니다. 두 달을 한 번에 더하면 3월
31일입니다.

## 여름 시간 종료와 복합 기간

```sql
ALTER SESSION SET TIMEZONE = 'America/New_York';
SELECT TO_DATE('2024-03-09 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-03-09 12:00:00') + INTERVAL '24 hours' AS elapsed;
SELECT TO_DATE('2024-11-02 12:00:00') + INTERVAL '1 day' AS tomorrow,
       TO_DATE('2024-11-02 12:00:00') + INTERVAL '24 hours' AS elapsed;
SELECT TO_DATE('2024-03-09 02:30:00') + INTERVAL '1 day'
       = TO_DATE('2024-03-10T07:30:00Z') AS spring_ok;
SELECT TO_DATE('2024-11-02 01:30:00') + INTERVAL '1 day'
       = TO_DATE('2024-11-03T06:30:00Z') AS autumn_ok;
SELECT TO_DATE('2024-02-10 02:30:00') + INTERVAL '1 month 1 day'
       = TO_DATE('2024-03-11T07:30:00Z') AS mixed_ok;
ALTER SESSION SET TIMEZONE = 'UTC';
```

11월 3일의 정오는 전날 정오에서 25시간 뒤입니다. 24시간 뒤는 11시입니다. 마지막 세 비교는 모두 참이며 월, 일, 경과 시간의 순서로 계산됩니다.
