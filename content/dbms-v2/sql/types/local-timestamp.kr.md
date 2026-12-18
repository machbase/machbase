---
type: dbms-v2
title: TIMESTAMP WITHOUT TIME ZONE
weight: 90
toc: true
original: /kr/dbms/reference/sql/types/local-timestamp/
---

{{< dbms_since "v9.0.0" >}}

{{< sql_syntax name="local-time" >}}

예약표의 현지 날짜와 시각은 `TIMESTAMP(p) WITHOUT TIME ZONE`으로 저장합니다. 연도는 0001–9999, 소수 초 자릿수는 0–9(기본 9)입니다. 지역이
필요하면 지역 이름을 별도 컬럼에 보관하세요.

`TIMESTAMP`와 `TIMESTAMP WITH TIME ZONE`은 DATETIME을 뜻합니다. 시간대 없는 값에는 `Z`나 시차를 붙일 수 없습니다. 실제 순간을 구하려면 해당 지역을 지정합니다.

```sql
SELECT CAST('2024-05-07 01:30:00' AS TIMESTAMP WITHOUT TIME ZONE)
       AT TIME ZONE 'Asia/Seoul' AS instant;
```

결과는 UTC 5월 6일 16시 30분에 해당하는 DATETIME입니다. 표시는 세션 시간대에 따라 달라집니다. [반대 방향
변환](../../../../time-series-sql/time-zones/)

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

서울 09:00:00.1235를 소수 초 3자리로 반올림하면 09:00:00.124입니다. 먼저 지역 이름을 적용해 순간을 정하고, UTC를 적용해 00:00:00.124로
표시합니다. written_utc는 입력 시점의 UTC 날짜와 시각입니다.

```sql
SELECT CAST(opens_at AS DATE), CAST(opens_at AS TIME),
       opens_at + INTERVAL '1 month' AS next_month,
       opens_at - TIMESTAMP WITHOUT TIME ZONE '2024-05-07 08:00:00' AS elapsed
FROM MB90_store_hours
WHERE opens_at >= TIMESTAMP WITHOUT TIME ZONE '2024-05-07 00:00:00'
ORDER BY opens_at;
DROP TABLE MB90_store_hours;
```

같은 타입끼리 비교, 정렬, 그룹화할 수 있습니다. 차이는 `01:00:00.124`입니다. 지역 정보가 없어 기간 연산에 DST가 개입하지 않습니다. DATE 변환은 자정을
사용하고 TIME만으로는 날짜를 정할 수 없습니다. DATETIME과 직접 CAST하면 세션 시간대를 사용합니다.

입력은 날짜 뒤에 공백 또는 T를 넣고 초까지 씁니다. 소수 초는 생략할 수 있습니다. 반올림으로 9999년을 넘으면 오류입니다.

```sql
SELECT TO_CHAR(TIMESTAMP WITHOUT TIME ZONE '2024-02-29 12:34:56.123456789',
               'YYYY-MM-DD HH24:MI:SS.mmm.uuu.nnn') AS stored_value;
```
