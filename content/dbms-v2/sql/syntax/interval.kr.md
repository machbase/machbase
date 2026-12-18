---
type: dbms-v2
title: INTERVAL과 날짜·시간 연산
weight: 460
toc: true
description: "달력 기준의 한 달, 하루와 경과 시간을 구분하고 자정을 넘는 시각 계산과 결과 타입을 확인합니다."
original: /kr/dbms/reference/sql/syntax/interval/
---

{{< dbms_since "v9.0.0" >}}

정기 점검일을 한 달 미루거나 교대 종료 시각에 두 시간을 더할 때 `INTERVAL`을 사용합니다.
단위 없는 `INTERVAL '90'`은 90초이고 `INTERVAL '01:30'`은 1시간 30분입니다.
90분을 의도했다면 `INTERVAL '90 minutes'`처럼 단위를 적으세요.

```sql
SELECT DATE '2024-01-31' + INTERVAL '1 month' AS month_end,
       TIME '23:30' + INTERVAL '2 hours' AS next_time;
```

1월 31일에서 한 달 뒤는 윤년의 2월 29일입니다. TIME은 자정을 지나면 01:30으로 돌아옵니다.

| 식 | 결과 |
|---|---|
| DATETIME ± INTERVAL | DATETIME |
| DATE ± INTERVAL | DATETIME |
| TIME ± INTERVAL | TIME(9) |
| INTERVAL ± INTERVAL | INTERVAL |
| INTERVAL × n, INTERVAL / n | INTERVAL |

DATE는 세션 지역의 자정에서 시작합니다. 복합 기간은 월, 일, 경과 시간 순서로 적용합니다. TIME에서는 월과 일 성분을 무시합니다. [일광절약시간 전환일 계산](/kr/dbms-v2/query/date-arithmetic/)

## 기간 입력과 단위

단위는 대소문자를 구별하지 않습니다. 월은 mon, 분은 m입니다. 같은 단위를 반복하지 말고 먼저 합치세요. 성분마다 부호를 붙일 수 있습니다.

```sql
SELECT INTERVAL '90 minutes' AS elapsed;
SELECT INTERVAL '1 month -2 days 3 hours' AS mixed;
SELECT INTERVAL '2 months 3 days 04:05:06.123456789' AS span;
SELECT INTERVAL '1 yr 2 mons 1 w 1 d 2 h 30 min 3 s 1 ms 2 us 3 ns' AS span;
```

| 단위 | 표기 |
|---|---|
| 연 | year, years, yr, yrs |
| 월 | month, months, mon, mons |
| 주 | week, weeks, w |
| 일 | day, days, d |
| 시간 | hour, hours, hr, hrs, h |
| 분 | minute, minutes, min, mins, m |
| 초 | second, seconds, sec, secs, s |
| ms | millisecond, milliseconds, ms |
| µs | microsecond, microseconds, us |
| ns | nanosecond, nanoseconds, ns |

```sql
SELECT INTERVAL '1-2' YEAR TO MONTH AS months,
       INTERVAL '1 02:30:00.123' DAY TO SECOND AS span;
SELECT INTERVAL '90' AS seconds_only, INTERVAL '01:30' AS hour_minute,
       INTERVAL '25:00:00' AS long_span, INTERVAL '1' HOUR AS one_hour;
```

`1-2`는 1년 2개월입니다. 기간의 시간은 24를 넘을 수 있습니다. 분은 0–59이고 초가 정확히 60이면 다음 분으로 올립니다. 60을 넘으면 오류입니다. 기존 고정 길이 표기 `INTERVAL 1 HOUR`도 유지됩니다.

```sql
SELECT INTERVAL '0.1 second', INTERVAL '0.123456 second',
       INTERVAL '0.123456789 second';
SELECT INTERVAL '1.5 years', INTERVAL '1.5 months',
       INTERVAL '1.5 weeks', INTERVAL '1.5 days';
```

소수 연은 월로 환산해 반올림합니다. 소수 월은 30일, 소수 일은 24시간으로 환산합니다. 1.5개월은 1개월 15일, 1.5주는 10일 12시간입니다. 소수 초는 9자리까지
허용합니다.

## 계산과 결과 타입

```sql
SELECT INTERVAL '1 month' + INTERVAL '2 days';
SELECT INTERVAL '1 day' - INTERVAL '24 hours';
SELECT -INTERVAL '23:00:00';
SELECT 3 * INTERVAL '5 minutes', INTERVAL '1 day' * 0.5,
       INTERVAL '1 hour' / 2;
```

일광절약시간 전환일에는 현지의 내일 같은 시각까지 23시간 또는 25시간이 걸릴 수 있습니다.
그래서 달력의 하루에서 24시간을 빼면 `1 day -24:00:00`이 남습니다. 배율 계산은 월과 일의 정수부를 0 방향으로 자르고 나머지를 작은 단위로 환산해 나노초에서
반올림합니다. 유한한 수만 사용할 수 있습니다.

```sql
SELECT CAST('1 mon -2 days +03:00:00' AS INTERVAL) AS span;
SELECT CAST(NULL AS INTERVAL) IS NULL AS is_missing;
SELECT TIME '12:00' + (TIME '01:00' - TIME '23:00') AS t;
```

식 안에서는 기간으로 계산하지만 SELECT의 최종 결과는 VARCHAR입니다. 뷰·CTE·파생 테이블에서 받은 문자열은 CAST로 다시 변환합니다. 기간 자체의
비교·정렬·그룹화는 지원하지 않습니다. 길이를 비교할 때는 같은 기준일에 더한 결과를 비교합니다.

### 날짜와 시각을 합치는 순서

```sql
SELECT DATE '2024-05-06' - TIME '01:00' AS previous_hour,
       TIME '11:00' + DATE '2024-05-06' AS meeting;
SELECT DATE '2024-05-06' + TIME '23:30' + INTERVAL '2 hours' AS finish_at,
       DATE '2024-05-06' + (TIME '23:30' + INTERVAL '2 hours') AS same_day;
SELECT TIME '00:30' - INTERVAL '1 hour' AS previous,
       TIME '10:00' + INTERVAL '1 month 1 day 2 hours' AS hours_only,
       TIME '01:00' - TIME '23:00' AS elapsed;
SELECT TIME '10:30:00.123456' + INTERVAL '0.000000789 second';
SELECT CAST(TIME '10:30:00.1' + INTERVAL '0.12356 second' AS TIME(3));
SELECT CAST(NULL AS TIME) + INTERVAL '1 hour',
       TIME '01:00' - CAST(NULL AS TIME);
```

| 계산 순서 | 5월 6일 23:30에 두 시간을 더한 결과 |
|---|---|
| `DATE + TIME + INTERVAL` | 날짜를 먼저 붙여 DATETIME으로 계산. 5월 7일 01:30 |
| `DATE + (TIME + INTERVAL)` | 시각만 먼저 계산해 자정에서 순환. 5월 6일 01:30 |

날짜가 바뀌는 야간 교대 기록에는 첫 번째 순서를 사용합니다. TIME끼리 빼면 부호 있는 기간입니다. TIME끼리 더하거나 기간에서 TIME을 뺄 수 없습니다. NULL은 결과에도 전파됩니다.

### 잘못된 수량과 기간

앞의 두 문장은 [행 수와 시작 위치](/kr/dbms-v2/sql/syntax/select-syntax/)를 잘못 지정한 예입니다.
나머지는 INTERVAL의 분 범위, 반복 단위, 0으로 나누기 오류입니다.
각각 2852, 2853, 2854, 2855, 2856 오류가 발생합니다. 한 문장씩 확인하세요.

```sql
SELECT 1 FETCH FIRST -1 ROWS ONLY;
SELECT 1 OFFSET -1;
SELECT INTERVAL '01:60:00';
SELECT INTERVAL '1 hour 2 hours';
SELECT INTERVAL '1 day' / 0;
```

수량, 분 범위, 중복 단위와 0 나눗셈을 수정한 예입니다.

```sql
SELECT 1 FETCH FIRST ROW ONLY;
SELECT 1 OFFSET 0;
SELECT INTERVAL '2 hours';
SELECT INTERVAL '3 hours';
SELECT INTERVAL '1 day' / 2;
```
