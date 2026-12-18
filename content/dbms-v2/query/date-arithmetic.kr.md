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

기준 시각이 현지 정오라면 정기 점검을 예약할 때와 가동 24시간 직후를 찾을 때 계산이 다릅니다.
아래 SQL에는 테이블이 필요 없습니다. 현재 세션의 시간대를 변경하므로 별도로 연결해 실행하세요.

| 원하는 시각 | 더할 기간 | 뉴욕의 2024년 3월 10일 | 뉴욕의 2024년 11월 3일 |
|---|---|---|---|
| 다음 날 현지 정오 | `INTERVAL '1 day'` | 12시. 23시간 경과 | 12시. 25시간 경과 |
| 정확히 24시간 가동한 시점 | `INTERVAL '24 hours'` | 13시 | 11시 |

두 열 모두 전날 정오에서 시작합니다. 먼저 봄의 결과를 비교합니다.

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

대상 월에 같은 일자가 없으면 마지막 날을 사용합니다. 계산 결과의 날짜 부분을 비교하세요.

| 계산 | 결과 날짜 |
|---|---|
| 2024년 1월 31일 + 한 달 | 2024-02-29 |
| 2023년 1월 31일 + 한 달 | 2023-02-28 |
| 2024년 3월 31일 − 한 달 | 2024-02-29 |
| 2024년 2월 29일 + 일 년 | 2025-02-28 |
| 2024년 1월 31일 + 한 달 + 한 달 | 2024-03-29 |
| 2024년 1월 31일 + 두 달 | 2024-03-31 |

매월 말일을 기준으로 점검한다면 둘째 달에도 최초의 기준일을 유지할지 확인하세요.
2월에 한 번 29일로 조정된 값에 한 달을 더하면 다음 결과도 29일입니다.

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

11월 3일의 정오는 전날 정오에서 25시간 뒤입니다. 24시간 뒤는 11시입니다.
마지막 세 비교는 모두 참입니다.

- `spring_ok`는 현지 시계가 건너뛴 02:30을 UTC 07:30으로 해석합니다.
- `autumn_ok`는 두 번 나타난 01:30에 전환 뒤의 시차를 적용해 UTC 06:30으로 해석합니다.
- `mixed_ok`는 2월 10일에서 먼저 한 달을 더할 때 3월의 전환을 거칩니다.
  복합 기간은 월, 일, 경과 시간 순서로 적용합니다.

마지막 `ALTER SESSION`은 시간대를 UTC로 설정합니다. 원래 시간대가 UTC가 아니면
기존 설정을 복원하거나 실습 연결을 닫으세요.
