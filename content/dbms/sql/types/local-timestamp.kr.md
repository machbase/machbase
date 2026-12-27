---
type: dbms
title: TIMESTAMP WITHOUT TIME ZONE
weight: 90
toc: true
description: "일정표의 현지 날짜와 시각을 저장하고 지역 이름으로 실제 순간을 계산합니다. UTC로 바뀌며 날짜가 달라지는 경우도 확인합니다."
aliases:
  - /dbms/reference/sql/types/local-timestamp/
---

{{< dbms_since "v9.0.0" >}}

{{< sql_syntax name="local-time" >}}

공장마다 현지 오전 9시에 점검을 예약한다면 날짜와 시각을 `TIMESTAMP(p) WITHOUT TIME ZONE`으로
저장하고 지역 이름을 별도 열에 보관하세요. 연도는 0001~9999, 소수 초 자릿수는 0~9이며 기본은 9입니다.

| 보관할 정보 | 예 | 사용할 타입 |
|---|---|---|
| 현지 일정 | 5월 7일 서울 공장의 개점 시각 | `TIMESTAMP WITHOUT TIME ZONE`과 지역 이름 |
| 매일 같은 시각 | 오전 9시 | [TIME](/kr/dbms/sql/types/time/) |
| 센서가 실제로 값을 보낸 순간 | UTC 5월 7일 0시 | `DATETIME` |

`TIMESTAMP`와 `TIMESTAMP WITH TIME ZONE`은 DATETIME을 뜻합니다. 시간대 없는 값에는 `Z`나 시차를 붙일 수 없습니다. 실제 순간을 구하려면 해당 지역을 지정합니다.

```sql
SELECT CAST('2024-05-07 01:30:00' AS TIMESTAMP WITHOUT TIME ZONE)
       AT TIME ZONE 'Asia/Seoul' AS instant;
```

결과는 UTC 5월 6일 16시 30분에 해당하는 DATETIME입니다. 표시는 세션 시간대에 따라 달라집니다. [시간대에 따른 양방향 변환](/kr/dbms/query/time-zones/)

## 지역별 개점 일정

```sql
CREATE LOG TABLE MB90_store_hours (
    id INTEGER,
    opens_at TIMESTAMP(3) WITHOUT TIME ZONE,
    zone_name VARCHAR(64),
    written_utc TIMESTAMP WITHOUT TIME ZONE DEFAULT UTC_TIMESTAMP()
);
INSERT INTO MB90_store_hours(id, opens_at, zone_name)
VALUES (1, '2024-05-07 09:00:00.1235', 'Asia/Seoul');
SELECT opens_at,
       (opens_at AT TIME ZONE zone_name) AT TIME ZONE 'UTC' AS opens_utc
FROM MB90_store_hours WHERE id = 1;
```

| 단계 | 결과 |
|---|---|
| 소수 초 세 자리로 반올림해 저장 | `2024-05-07 09:00:00.124` |
| `AT TIME ZONE zone_name` | 서울 오전 9시에 해당하는 실제 순간 |
| `AT TIME ZONE 'UTC'` | `2024-05-07 00:00:00.124` |

`written_utc`는 행을 입력한 시점의 UTC 날짜와 시각입니다. 개점 시각과는 별도입니다.

```sql
SELECT CAST(opens_at AS DATE), CAST(opens_at AS TIME),
       opens_at + INTERVAL '1 month' AS next_month,
       opens_at - TIMESTAMP WITHOUT TIME ZONE '2024-05-07 08:00:00' AS elapsed
FROM MB90_store_hours
WHERE opens_at >= TIMESTAMP WITHOUT TIME ZONE '2024-05-07 00:00:00'
ORDER BY opens_at;
```

다음 달의 개점 시각과 경과 시간을 확인했으면 이 실습에서 만든 테이블만 정리합니다.

```sql
DROP TABLE MB90_store_hours;
```

같은 타입끼리 비교, 정렬, 그룹화할 수 있습니다. 08:00과의 차이는 `01:00:00.124`입니다.
지역 정보가 없어 기간 연산에 일광절약시간이 개입하지 않습니다. DATE를 이 타입으로 바꾸면
자정으로 설정합니다. TIME만으로는 날짜를 정할 수 없습니다. DATETIME과 직접 CAST하면 세션 시간대를 사용합니다.

입력은 날짜 뒤에 공백 또는 T를 넣고 초까지 씁니다. 소수 초는 생략할 수 있습니다. 반올림으로 9999년을 넘으면 오류입니다.

```sql
SELECT TO_CHAR(TIMESTAMP WITHOUT TIME ZONE '2024-02-29 12:34:56.123456789',
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn') AS stored_value;
```

## 반올림 후 범위 확인 {#round-limit}

`TIME(p)`와 `TIMESTAMP(p) WITHOUT TIME ZONE`은 지정한 소수 초 정밀도로 반올림한 **결과**가 허용 범위 안에 있어야 합니다.
예를 들어 `23:59:59.9999`를 `TIME(3)`에 넣으면 다음 날로 넘어갑니다. 범위를 벗어나면 INSERT와 APPEND 모두 `ERR-02040`을 보고합니다. APPEND의 실패 행을 확인하고 [시간 타입 간 변환](/kr/dbms/query/time-zones/#mixed-time)도 점검하세요.
