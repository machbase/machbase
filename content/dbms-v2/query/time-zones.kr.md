---
type: dbms-v2
title: 시간대별 데이터 분석
weight: 110
toc: true
original: /kr/dbms/time-series-sql/time-zones/
description: 한 번 발생한 사건을 여러 지역의 시계로 표시하고 일광절약시간이 바뀌는 날을 비교합니다.
---

{{< dbms_since "v9.0.0" >}}

{{< v2-lab "timezone" "같은 UTC 순간을 지역 시각으로 표시" >}}

계산 환경에 설치된 시간대 자료가 다르면 지역 전환 규칙도 다를 수 있습니다. [서버의 시간대 정보](/kr/dbms-v2/reference/configuration/configuration-timezone/)와 함께 확인하세요.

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

연산 자체는 세션 설정을 변경하지 않습니다. 반대 방향은 [예약 시각 변환](/kr/dbms-v2/sql/types/local-timestamp/)을 참고하세요.

## 존재하지 않거나 반복되는 시각

```sql
SELECT (TIMESTAMP WITHOUT TIME ZONE '2024-03-10 02:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS spring_utc,
       (TIMESTAMP WITHOUT TIME ZONE '2024-11-03 01:30:00'
        AT TIME ZONE 'America/New_York') AT TIME ZONE 'UTC' AS fall_utc;
```

뉴욕에서 봄에 건너뛴 02:30은 전환 전 시차로 해석해 UTC 07:30이 됩니다. 가을에 두 번 발생한 01:30은 전환 후 시차를 적용해 UTC 06:30이 됩니다. 첫 번째
01:30을 기록하려면 `-04:00`을 명시하세요.
