---
type: dbms
title: 시간대별 데이터 분석
weight: 110
toc: true
description: 한 번 발생한 사건을 여러 지역의 시계로 표시하고 일광절약시간이 바뀌는 날을 비교합니다.
aliases:
  - /dbms/time-series-sql/time-zones/
---

{{< dbms_since "v9.0.0" >}}

{{< dbms-lab "timezone" "같은 UTC 순간을 지역 시각으로 표시" >}}

표시 시간대를 `America/New_York`로 바꾸고 11월 3일의 두 UTC 시각을 차례로 고르세요.
현지 시계에는 둘 다 01:30으로 표시됩니다. 실제로는 한 시간 차이가 납니다.

| 기준 UTC | 뉴욕 현지 시각 | 적용 시차 | 서울 현지 시각 |
|---|---|---|---|
| 2024-11-03 05:30 | 11월 3일 01:30 | UTC−04:00 | 11월 3일 14:30 |
| 2024-11-03 06:30 | 11월 3일 01:30 | UTC−05:00 | 11월 3일 15:30 |

현지 시각만 키로 합치면 서로 다른 두 이벤트를 같은 시각으로 볼 수 있습니다.
원본 시각을 UTC 기준으로 보관하고 보고서에서 지역 시각으로 바꿔 표시하세요.
위 그림은 브라우저의 시간대 자료를 사용합니다. 계산 환경에 설치된 시간대 자료가 다르면 지역 전환 규칙도 다를 수 있습니다. [서버의 시간대 정보](/kr/dbms/reference/configuration/configuration-timezone/)와 함께 확인하세요.

## 같은 순간이 서로 다른 날짜가 되는 경우

아래 SQL은 다른 실습 테이블 없이 실행할 수 있습니다. `ALTER SESSION`은 현재 연결을 바꾸므로
전용 실습 연결에서 실행하세요.
센서 측정 순간이 같아도 서울과 UTC의 집계 날짜가 다를 수 있습니다. `AT TIME ZONE`으로 한 행에서 각 지역 시각을 구합니다.

```sql
ALTER SESSION SET TIMEZONE = 'UTC';
SELECT TO_DATE('2024-05-06T16:30:00.123456789Z') AT TIME ZONE 'Asia/Seoul' AS seoul,
       TO_DATE('2024-05-07T01:30:00.123456789+09:00') AT TIME ZONE 'UTC' AS utc_time;
```

| seoul | utc_time |
|---|---|
| 2024-05-07 01:30:00.123456789 | 2024-05-06 16:30:00.123456789 |

두 입력은 같은 순간입니다. `TO_DATE`는 명시된 시차를 우선 적용합니다. 지역별 보고 날짜는 변환한 뒤 DATE로 추출하세요.

| 입력 | AT TIME ZONE 결과 |
|---|---|
| DATETIME | TIMESTAMP WITHOUT TIME ZONE |
| TIMESTAMP WITHOUT TIME ZONE | DATETIME |

연산 자체는 세션 설정을 변경하지 않습니다. 반대 방향은 [예약 시각 변환](/kr/dbms/sql/types/local-timestamp/)을 참고하세요.

## 존재하지 않거나 반복되는 시각

```sql
SELECT (TIMESTAMP WITHOUT TIME ZONE '2024-03-10 02:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS spring_utc,
       (TIMESTAMP WITHOUT TIME ZONE '2024-11-03 01:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS fall_utc;
```

뉴욕에서 봄에 건너뛴 02:30은 전환 전 시차로 해석해 UTC 07:30이 됩니다. 가을에 두 번 발생한 01:30은 전환 후 시차를 적용해 UTC 06:30이 됩니다. 첫 번째
01:30을 기록하려면 예를 들어 `2024-11-03T01:30:00-04:00`처럼 시차를 포함한 시각을
`TO_DATE`로 읽습니다.

구간별 보고서는 [지역 달력의 시작점](/kr/dbms/query/sample/alignment/)을 정하고,
가동 시간은 [실제로 경과한 시간](/kr/dbms/query/date-arithmetic/)으로 계산합니다.
마지막에는 전용 연결을 닫거나 원래 세션 시간대를 복원하세요.

## 서로 다른 날짜·시간 타입 비교 {#mixed-time}

9.0 Standard에서 `DATE`, `TIMESTAMP WITHOUT TIME ZONE`, `DATETIME`은 서로 대입하거나 비교할 수 있습니다.

| 변환 또는 비교 | 기준 |
|---|---|
| DATE → TIMESTAMP | 해당 날짜의 자정 |
| TIMESTAMP → DATE | 시각을 제외한 날짜 |
| DATETIME ↔ DATE / TIMESTAMP | 세션 시간대에서 지역 시각과 절대 시각 변환 |
| TIME ↔ DATETIME | 직접 비교 불가. 날짜를 함께 지정 |

`BETWEEN`과 `IN`에서도 세션 시간대를 사용합니다. 뉴욕에서 두 번 나타나는 `2024-11-03 01:30`은 DATETIME과 비교할 때 두 번째 시각인 `06:30 UTC`와 일치합니다.
배치와 대시보드가 같은 날짜를 비교한다면 두 연결의 세션 시간대를 먼저 맞추세요.
