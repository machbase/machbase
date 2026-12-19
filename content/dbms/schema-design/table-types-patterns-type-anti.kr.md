---
type: dbms
title: 테이블을 잘못 선택했을 때의 증상
weight: 40
toc: true
description: 중복 키, 불필요한 테이블 증가, 재시작 후 설정 소실을 실제 스키마와 대조해 수정합니다.
nextstep: schema-design/patterns-modeling
aliases:
  - /dbms/data-modeling-table-design/table-types-patterns-type-anti/
  - /dbms-9.0/data-modeling-table-design/table-types-patterns-type-anti/
---

{{< dbms_since >}}

스키마를 검토할 때는 문제가 드러날 입력을 한 건 더 넣어 보세요.
기준표의 첫 행은 정상이어도 같은 센서가 두 번째 측정값을 보낼 때 키 충돌이 발생할 수 있습니다.

| 관찰한 증상 | 점검 대상 | 수정 방향 |
|---|---|---|
| 두 번째 측정부터 중복 키 | [LOOKUP에 이력 저장](#high-frequency-lookup) | TAG 이력과 최신값 캐시 분리 |
| 장비가 늘 때마다 DDL 실행 | [센서마다 테이블 추가](#per-sensor-create) | 같은 측정 단위는 태그 이름으로 구분 |
| 이벤트마다 새 태그 등록 | [데이터 특성과 타입](#table-types-selection-type-wrong) | 같은 대상을 반복 관측하는지 확인 |
| 재시작 후 임계값 소실 | [VOLATILE에 설정 저장](#storage-persistent-volatile) | 영속 기준표 확보 후 캐시 재구성 |
| 원시 관측과 업무 변경을 같은 방식으로 처리 | [TRANSACTION에 원시 이력 누적](#time-series-storage-misuse-rdb) | 구간 조회와 트랜잭션이 필요한 데이터를 나누기 |

잘못된 설계와 대안 SQL은 비교용입니다. 기존 업무 테이블에 그대로 적용하지 말고,
이름이 비어 있는 전용 실습 DB에서 필요한 예만 선택하세요.

<a id="high-frequency-lookup"></a>

<a id="고빈도-lookup-조회"></a>

## LOOKUP에 무제한 이력 누적

### 문제

문제는 조회 빈도 자체가 아니라, 계속 늘어나는 계측 이력을 LOOKUP에 저장하는 설계입니다.
LOOKUP은 전체 행과 인덱스를 메모리에 유지하므로 장기 시계열 이력이 쌓일수록 메모리 부담이
커집니다. 작은 기준 정보를 키로 반복 조회하는 용도에는 적합합니다.

### 안티패턴 예시

마지막 입력의 실패를 확인하는 예입니다. 첫 25.3은 저장되고 두 번째 25.5는
같은 키 `TEMP-01` 때문에 `ERR-01418`로 거부됩니다. 성공 여부를 확인하려면 문장별로 실행하세요.

```sql
-- 잘못된 설계: 센서 계측값을 LOOKUP 테이블에 저장
CREATE LOOKUP TABLE sensor_data_wrong (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    ts         DATETIME
);

-- 이 스키마는 sensor_id가 PK이므로 센서마다 현재 한 행만 저장
-- 측정 이력을 그대로 추가하면 같은 PK와 충돌
INSERT INTO sensor_data_wrong VALUES ('TEMP-01', 25.3, NOW);
INSERT INTO sensor_data_wrong VALUES ('TEMP-01', 25.5, NOW);  -- PK 중복 오류
```

### 올바른 패턴

태그별 계측 이력 수집과 조회가 중심이면 TAG를 검토합니다. LOOKUP에서도 측정마다 다른
키를 부여할 수 있지만 전체 이력이 메모리에 상주하는 비용은 남습니다. 최신값 캐시는
별도의 성능상 필요가 있고 원본에서 복구할 수 있을 때 VOLATILE로 추가합니다. TAG의
최신값 조회로 요구사항을 만족한다면 캐시를 별도로 유지할 필요가 없습니다.

```sql
-- 올바른 설계: 이력은 TAG 테이블
CREATE TAG TABLE sd_sensor_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE
);

-- 최신값 캐시는 VOLATILE 테이블
CREATE VOLATILE TABLE sensor_latest (
    sensor_id VARCHAR(64) PRIMARY KEY,
    value     DOUBLE,
    updated_at DATETIME
);
```

### 결과

| | 안티패턴 (LOOKUP) | 올바른 설계 (TAG) |
|-|-----------------|-----------------|
| 같은 센서 키로 이력 누적 | X (예제의 센서 키가 행을 식별) | O (태그 이름 아래 여러 계측 행 저장) |
| 지속 입력 경로 | 행 식별자 중심 | 시계열 Append API 사용 가능 |
| 시간 범위 조회 | 일반 조건 조회 | 태그와 시간 축 조회 |

<a id="per-sensor-create"></a>

## 센서별 테이블 생성

### 문제

센서(태그)마다 별도 테이블을 생성하는 패턴입니다. 센서 수가 늘어날수록 DDL, 권한과 조회
대상도 함께 늘어나 운영 비용이 커집니다.

### 안티패턴 예시

```sql
-- 잘못된 설계: 센서마다 테이블 생성
CREATE TAG TABLE sensor_temp_01 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE sensor_temp_02 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
CREATE TAG TABLE sensor_temp_03 (
    name VARCHAR(32) PRIMARY KEY, time DATETIME BASETIME, value DOUBLE
);
-- ... 센서가 10,000개면 테이블도 10,000개
```

### 문제점

| 문제 | 설명 |
|------|------|
| 관리 복잡도 | 테이블 수만큼 DDL 관리 필요 |
| 쿼리 불편 | 여러 테이블을 결합해야 센서 간 집계 가능 |
| 메타데이터 증가 | 시스템 카탈로그 부하 |
| 신규 센서 추가 | 매번 DDL 실행 필요 |

### 올바른 패턴

센서 이름을 PRIMARY KEY로 하는 하나의 TAG 테이블에 모든 센서 데이터를 저장합니다.

이 원칙은 같은 컬럼 구조, 권한, 보관 정책을 공유하는 센서 집합에 적용합니다. 측정 단위,
스키마, 접근 권한이나 보관 기간을 독립적으로 관리해야 한다면 테이블을 나누는 것이
적절할 수 있습니다. 센서 수 자체를 테이블 분리 기준으로 삼지 않는 것이 핵심입니다.

```sql
-- 올바른 설계: 모든 온도 센서를 하나의 테이블로
CREATE TAG TABLE sd_temperature (
    name   VARCHAR(128) PRIMARY KEY,
    time   DATETIME     BASETIME,
    value  DOUBLE
);

-- 모든 센서 데이터를 하나의 테이블에 삽입
INSERT INTO sd_temperature VALUES ('TEMP-01', NOW, 23.5);
INSERT INTO sd_temperature VALUES ('TEMP-02', NOW, 24.1);
INSERT INTO sd_temperature VALUES ('TEMP-10000', NOW, 22.9);
```

### 장점

- 신규 센서 추가 시 DDL 불필요 (새 태그 이름으로 INSERT만 하면 됨)
- 크로스-센서 집계 용이
- 운영 관리 포인트 최소화

<a id="table-types-selection-type-wrong"></a>

## 잘못된 타입 선택

데이터 특성에 맞지 않는 테이블 타입을 선택하는 대표적인 안티패턴입니다.

### 안티패턴 1: 이벤트 로그를 TAG 테이블에 저장

```sql
-- 잘못됨: 이벤트 로그를 TAG로 저장
CREATE TAG TABLE error_log_wrong (
    name   VARCHAR(256) PRIMARY KEY,  -- 이벤트 내용이 태그 이름이 됨
    time   DATETIME     BASETIME,
    level  SHORT
);
-- 문제: 이벤트마다 고유 이름 → 태그 수 폭발
```

**올바른 설계**: LOG 테이블 사용

```sql
CREATE LOG TABLE error_log (
    level   SHORT,
    msg     VARCHAR(512),
    src     VARCHAR(128)
);
```

### 안티패턴 2: 센서 값을 LOG 테이블에 저장

LOG에 센서 값이 있다는 사실이 오류는 아닙니다. 문제는 아래처럼 실제 측정 시각을
생략하고, 요구사항은 태그별 측정 시간 집계인데 수신 시각만 남기는 경우입니다.
여러 필드로 된 장비 이벤트를 검색하는 것이 주목적이면 LOG가 적합할 수 있습니다.

```sql
-- 측정 시각이 필요한 요구사항에 부족한 스키마
CREATE LOG TABLE sensor_wrong (
    sensor_id VARCHAR(64),
    value     DOUBLE
    -- 실제 측정 시각이 없고 서버 수신 시각만 자동 저장됨
);
```

**올바른 설계**: TAG 테이블 사용

```sql
CREATE TAG TABLE sensor_measurements (
    name  VARCHAR(64) PRIMARY KEY,
    time  DATETIME    BASETIME,
    value DOUBLE
);
```

### 안티패턴 3: 대용량 이력을 LOOKUP에 저장

```sql
-- 잘못됨: 관계형 트랜잭션이 필요한 주문 이력을 LOOKUP에 저장
CREATE LOOKUP TABLE order_history_wrong (
    order_id LONG PRIMARY KEY,
    customer VARCHAR(64)
    -- 전체 행과 인덱스의 메모리 비용, 명시적 트랜잭션 요구를 확인
);
```

**올바른 설계**: TRANSACTION 테이블 사용

```sql
CREATE TRANSACTION TABLE sd_order_state (
    order_id  LONG,
    customer  VARCHAR(64),
    item_id   INTEGER,
    amount    DOUBLE,
    status    VARCHAR(16)
);
-- UPDATE/DELETE/SELECT 모두 지원
UPDATE sd_order_state SET status = 'SHIPPED' WHERE order_id = 1001;
```

위 예제는 테이블만 만든 상태이므로 주문 1001이 없어 **변경 건수는 0**입니다.
실제로 값이 바뀌는 과정을 보려면 [발송 상태 변경](/kr/dbms/tables/transaction/data-input-mutation/)을 실행하세요.

단일 상태 변경은 LOOKUP도 지원합니다. 여기서 TRANSACTION을 검토하는 이유는 주문 누적량과
함께 확정할 작업입니다. LOOKUP은 전체 이력을 메모리에 올리며 명시적 트랜잭션에 참여하지 않으므로
주문 상태와 부품 재고의 변경을 [한 번에 확정하거나 취소](/kr/dbms/tables/transaction/transaction/)해야 할 때는 적합하지 않습니다.

위 스키마에는 `order_id`에 키나 인덱스가 없어 이 UPDATE가 전체 행을 훑습니다. 실제 설계에서는
조건으로 쓰는 컬럼에 PRIMARY KEY나 인덱스를 두십시오. 선택 기준은
[인덱스와 성능](/kr/dbms/tables/transaction/index-performance/)에 있습니다.

### 안티패턴 4: 시계열 데이터를 TRANSACTION 테이블에 저장

TRANSACTION에도 시간 컬럼과 Append API를 사용할 수 있지만 TAG 전용 시간축 저장 구조와
ROLLUP은 제공되지 않습니다. 관계형 변경보다 계측 이력 수집과 집계가 중심이면 TAG를
검토합니다. 자세한 내용은 [시계열 데이터 TRANSACTION 오용](/kr/dbms/schema-design/table-types-patterns-type-anti/#time-series-storage-misuse-rdb)을
참고하십시오.

<a id="storage-persistent-volatile"></a>

## VOLATILE 영속 저장 오용

### 문제

VOLATILE 테이블에 영구 보존이 필요한 데이터를 저장하는 패턴입니다.

### 안티패턴 예시

```sql
-- 잘못됨: 중요 설정을 VOLATILE에 저장
CREATE VOLATILE TABLE critical_config (
    key_name VARCHAR(64) PRIMARY KEY,
    value    VARCHAR(256)
);

INSERT INTO critical_config VALUES ('license_key', 'XXXX-XXXX-XXXX');
INSERT INTO critical_config VALUES ('max_connections', '1000');
-- 서버 재시작 시 모든 설정 소멸!
```

### 문제점

- 서버를 재시작하면 VOLATILE 테이블의 정의는 남지만 저장한 행은 모두 사라집니다.
- 서버 프로세스가 종료되는 장애에서도 메모리의 데이터를 복구할 수 없으므로,
  유일한 원본을 VOLATILE에 저장하면 데이터 손실로 이어집니다.

### 올바른 패턴

영구 보존이 필요한 데이터는 LOOKUP 또는 TRANSACTION 테이블에 저장합니다.

```sql
-- 올바름: 설정은 LOOKUP 테이블
CREATE LOOKUP TABLE app_config (
    key_name VARCHAR(64) PRIMARY KEY,
    value    VARCHAR(256)
);

INSERT INTO app_config VALUES ('max_connections', '1000');
-- 서버 재시작 후에도 데이터 유지
```

### VOLATILE의 올바른 용도

VOLATILE에는 재시작 후 재생성하거나 폐기할 수 있는 데이터를 저장합니다. 조회용 캐시뿐
아니라 수명이 명확한 작업 상태도 포함할 수 있습니다. 업무상 반드시 보존해야 하는
결과를 메모리에만 두지 않습니다.

| 적합 | 부적합 |
|------|--------|
| 센서 최신값 캐시 | 원본 트랜잭션 데이터 |
| 실시간 집계 결과 | 중요 설정 값 |
| 세션 임시 상태 | 감사 로그 |
| 대시보드 캐시 | 사용자 정보 |

<a id="time-series-storage-misuse-rdb"></a>

## 시계열 데이터 TRANSACTION 오용

### 문제

센서와 IoT 계측값 같은 지속적인 시계열 데이터를 TRANSACTION 테이블에 저장하는 패턴입니다.
관계형 갱신이 필요하지 않다면 TAG 테이블의 태그 및 시간 축과 ROLLUP을 활용할 수 없으므로
해당 기능이 필요한 조회와 운영 요구에 맞지 않을 수 있습니다. 반대로 측정값 등록을
다른 업무 변경과 하나의 트랜잭션으로 묶어야 하면 TRANSACTION을 선택할 이유가 있습니다.

### 안티패턴 예시

```sql
-- 잘못됨: 센서 시계열 데이터를 TRANSACTION 테이블에 저장
CREATE TRANSACTION TABLE sensor_timeseries (
    sensor_id VARCHAR(64),
    ts        DATETIME,
    value     DOUBLE,
    unit      VARCHAR(16)
);
```

### 문제점

| 문제 | 설명 |
|------|------|
| 입력 의미 불일치 | 관계형 트랜잭션이 필요하지 않은 값에도 관계형 쓰기 경로 사용 |
| 시간 축 부재 | TAG의 BASETIME 기반 조회 구조를 사용할 수 없음 |
| 집계 기능 차이 | TAG 전용 ROLLUP을 사용할 수 없음 |

### 올바른 패턴

센서 계측값은 TAG 테이블에 저장합니다.

```sql
-- 올바름: TAG 테이블 사용
CREATE TAG TABLE sensor_history (
    name   VARCHAR(64) PRIMARY KEY,
    time   DATETIME    BASETIME,
    value  DOUBLE,
    unit   VARCHAR(16)
);

-- Append API 고속 버퍼로 대량 입력 가능
-- 시간 단위 집계와 TAG 전용 최적화 활용 가능
SELECT name, DATE_TRUNC('hour', time, 1) AS hour, AVG(value), MAX(value)
FROM sensor_history
WHERE time >= NOW - 86400000000000
GROUP BY name, hour;
```

빈 `sensor_history`에서는 결과도 0행입니다. 데이터가 있으면 태그와 정각 기준으로 묶고
측정값이 없는 시간은 건너뜁니다. 예를 들어 어제 10시 30분부터 오늘 10시 30분까지 읽으면
양 끝이 서로 다른 시간에 걸쳐 최대 25개 구간이 생길 수 있습니다.
위 SQL은 하한만 지정합니다. 미래 시각의 입력을 제외하려면 상한도 지정하세요.

`time`이 `BASETIME` 축이므로 기간 조건이 읽을 범위를 직접 좁힙니다. 같은 조회를 반복한다면
시간 단위 ROLLUP을 만들어 둘 수 있는데, ROLLUP은 자동으로 사용되지 않고 조회에서
`rollup()`을 명시해야 합니다. 자세한 내용은
[ROLLUP 개요와 사용 기준](/kr/dbms/tables/rollup/overview-use-criteria/)에 있습니다.

### TRANSACTION 테이블이 적합한 경우

TRANSACTION 테이블은 관계형 구조의 업무 데이터(주문, 재고, 설비 이력 등)에 씁니다. 시간 컬럼이 있더라도 UPDATE/DELETE가 필요한 업무 이력이라면 TRANSACTION 테이블을, 수정 없이 계속 쌓이는 고빈도 계측값이라면 TAG를 선택합니다.

## 의미가 다른 값을 같은 통계로 계산

스키마가 같아도 단위나 행의 의미가 다르면 단순 집계할 수 없습니다. 누적 전력량(kWh)의
평균은 소비 전력(kW)이 아니며, 여러 구간 평균의 단순 평균은 전체 표본 평균과 다를 수
있습니다. NULL을 0으로 채우면 측정 실패가 정상적인 0으로 바뀝니다.

타입을 정할 때 단위, 표본 수와 품질 규칙도 함께 기록합니다. 구간별 통계를 재집계할 때는
합계와 유효 건수 같은 필요한 통계를 유지하고, 원본을 지우기 전에 향후 분석에 필요한
해상도를 확인합니다.
