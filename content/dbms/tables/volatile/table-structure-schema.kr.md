---
type: dbms
title: VOLATILE 상태·시간별 집계의 키 설계
weight: 20
toc: true
description: 장치당 최신 한 행과 센서·시간당 집계 한 행을 서로 다른 키로 관리합니다.
nextstep: tables/volatile/create-alter-drop
aliases:
  - /dbms/volatile-table-usage/table-structure-schema/
  - /dbms-9.0/volatile-table-usage/table-structure-schema/
---

{{< dbms_since >}}

장치의 현재 상태에는 장치 ID 하나면 충분합니다. 반면 같은 센서의 10시 평균과 11시 평균을 모두 남기려면
키에 시간도 포함해야 합니다.

| 한 행의 의미 | 예제 키 | 갱신 기준 |
|---|---|---|
| 장치의 현재 상태 | `DEV-01` | 같은 장치의 행을 최신 값으로 갱신 |
| 센서의 한 시간 집계 | `TEMP-01:2026010110` | 같은 센서와 같은 시간일 때만 갱신 |

현재 상태는 새로 도착한 기록이 더 최근에 측정된 값인지 확인한 뒤 바꾸세요.
주기가 다른 장치가 섞이면 각 장치의 마지막 측정 시각도 같이 보관하는 편이 좋습니다.

<a id="primary-key-design-primary-key"></a>

## PRIMARY KEY 설계

VOLATILE 테이블은 PRIMARY KEY 없이도 생성할 수 있습니다. 단, PK 기반 조회나 `ON DUPLICATE KEY UPDATE`를 사용하려면 PRIMARY KEY가 필요합니다.

### 단일 PRIMARY KEY

```sql
CREATE VOLATILE TABLE ch10_schema_state (
    device_id  VARCHAR(32) PRIMARY KEY,
    state      VARCHAR(16),
    updated_at DATETIME
);
```

### 복합 키가 필요한 경우

여러 컬럼 조합으로 행을 고유하게 식별해야 하면 조합 키를 별도 PRIMARY KEY 컬럼으로 둡니다.

```sql
CREATE VOLATILE TABLE ch10_schema_hourly (
    key_id     VARCHAR(96) PRIMARY KEY,
    sensor_id  VARCHAR(64),
    hour_ts    DATETIME,
    avg_value  DOUBLE,
    sample_cnt INTEGER
);

-- 조합 키 삽입
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-01:2026010110', 'TEMP-01', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 23.5, 60);
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-01:2026010111', 'TEMP-01', TO_DATE('2026-01-01 11:00:00', 'YYYY-MM-DD HH24:MI:SS'), 24.1, 60);
INSERT INTO ch10_schema_hourly
VALUES ('TEMP-02:2026010110', 'TEMP-02', TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'), 21.0, 60);

-- 조합 키 조회
SELECT sensor_id, avg_value FROM ch10_schema_hourly
 WHERE key_id = 'TEMP-01:2026010110';
```

결과는 `TEMP-01`, 23.5입니다. 11시의 24.1과 다른 센서의 21.0은 키가 달라 제외됩니다.
키를 만들 때는 센서 ID와 시간을 이어 붙일 규칙, 시간대, 날짜 자릿수를 고정하세요.

### ON DUPLICATE KEY UPDATE와 함께 사용

```sql
-- PRIMARY KEY 중복 시 UPDATE 실행
INSERT INTO ch10_schema_state VALUES ('DEV-01', 'ONLINE', NOW)
ON DUPLICATE KEY UPDATE SET state = 'ONLINE', updated_at = NOW;
```

### 주의사항

- PRIMARY KEY 없이 생성할 수 있지만, PK 기반 동작(UPSERT, PK 조회 등)은 사용할 수 없습니다.
- PRIMARY KEY가 같은 행을 둘 이상 저장할 수 없습니다. `ON DUPLICATE KEY UPDATE`는 중복 행을
  추가하는 대신 기존 행을 갱신합니다.
- PRIMARY KEY 컬럼은 하나만 지정합니다.

<a id="volatile-table-design"></a>

## VOLATILE 테이블 설계

VOLATILE 테이블은 데이터를 메모리에만 두고, 서버 재시작 시 데이터가 소멸합니다.
테이블 정의는 남으므로 설계에서 정할 것은 "무엇을 잃어도 되는가"와 "어떻게 다시 채우는가"
두 가지입니다. 여러 세션이 공유하되 재시작 후 복구할 필요가 없는 상태나 캐시에 사용합니다.

[사용 기준](/kr/dbms/tables/volatile/overview-use-criteria/#use-cases-volatile)을 정한 뒤 [DDL의 보존 범위](/kr/dbms/tables/volatile/create-alter-drop/#differences-persistence-ddl)와
[재시작 후 적재](/kr/dbms/tables/volatile/operations-lifecycle/#data-loss)를 확인하세요.
반복 조회와 갱신은 [REDBLACK 인덱스](/kr/dbms/tables/volatile/index-performance/#index-strategy-red-black)와
[중복 키 처리](/kr/dbms/tables/volatile/data-input-mutation/#on-duplicate-key-update)로 나누어 점검합니다.

이 페이지의 실습 테이블은 다음과 같이 정리합니다.

```sql
DROP TABLE ch10_schema_hourly;
DROP TABLE ch10_schema_state;
```

## 상태와 일정 컬럼

{{< dbms_since "v9.0.0" >}}

장치의 최근 상태는 BOOLEAN으로 저장합니다. 아직 수신하지 못한 NULL과 중지 상태인 FALSE를 구분하세요. Cluster에서는 입력 전 NULL을 별도로 검사합니다.

[타입별 범위와 제약](/kr/dbms/sql/types/)
