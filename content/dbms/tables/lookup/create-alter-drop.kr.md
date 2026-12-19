---
type: dbms
title: LOOKUP 생성과 키·컬럼 변경
weight: 30
toc: true
description: 직접 입력한 키, AUTO_INCREMENT, SEQUENCE를 비교하고 참조 컬럼과 인덱스를 변경합니다.
nextstep: tables/lookup/data-input-mutation
aliases:
  - /dbms/lookup-table-usage/create-alter-drop/
  - /dbms-9.0/lookup-table-usage/create-alter-drop/
---

{{< dbms_since >}}

설비 번호를 어디에서 발급할지 결정한 뒤 테이블을 만듭니다. LOOKUP에는 기본 키가 하나 필요합니다.

| 번호를 정하는 방법 | 실습 |
|---|---|
| 설비 관리 시스템의 기존 번호 사용 | [기본 키에 직접 입력](#create-lookup-table) |
| 새 장비 등록 시 DB가 기본 키 부여 | [AUTO_INCREMENT](#create-lookup-auto-increment)에서 키 생략 또는 NULL 지정 |
| 입력식에서 다음 번호 요청 | [SEQUENCE](#create-lookup-sequence) 컬럼에 `NEXTVAL` 사용 |

같은 키가 들어오면 기존 행을 수정해야 할 때는 먼저 입력 경로를 확인하세요.
`AUTO_INCREMENT`를 지정한 LOOKUP에는 `ON DUPLICATE KEY UPDATE`를 사용할 수 없습니다.

<a id="original-85-creating-lookup-tables"></a>

## Lookup 테이블 생성 및 관리

먼저 직접 지정한 ID를 키로 사용합니다. 장치명과 위치는 나중에 바뀔 수 있으므로 일반 컬럼에 둡니다.

<a id="create-lookup-table"></a>

## LOOKUP 테이블 생성

```sql
CREATE LOOKUP TABLE ch9_ddl (id INTEGER PRIMARY KEY, name VARCHAR(20));
```

운영에서 사용하는 기준 정보는 의미 있는 컬럼명을 사용해 정의합니다.

```sql
CREATE LOOKUP TABLE ch9_ddl_equip (
    equip_id   LONG PRIMARY KEY,
    equip_name VARCHAR(128),
    location   VARCHAR(64),
    status     VARCHAR(16),
    updated_at DATETIME
);
```

`PRIMARY KEY`는 행을 고유하게 식별하고 UPDATE, DELETE, JOIN의 기준이 됩니다. 여러 컬럼 조합이 비즈니스 키라면 조합 문자열을 별도 키 컬럼으로 만들거나 SEQUENCE 기반 대리키를 사용합니다.

```sql
CREATE LOOKUP TABLE ch9_ddl_price (
    price_key  VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(32),
    region     VARCHAR(16),
    price      DOUBLE
);
```

<a id="create-lookup-auto-increment"></a>

## AUTO_INCREMENT PRIMARY KEY

{{< dbms_since "v8.7.0" >}}

서버가 숫자 PRIMARY KEY를 생성해야 하면 단일 `LONG` 또는 `INT64` 컬럼에
`AUTO_INCREMENT`를 지정합니다.

```sql
CREATE LOOKUP TABLE ch9_ddl_registry (
    equip_id   LONG PRIMARY KEY AUTO_INCREMENT,
    equip_name VARCHAR(128),
    location   VARCHAR(64)
);

INSERT INTO ch9_ddl_registry(equip_name, location)
VALUES ('compressor-01', 'SEOUL-A');
```

PK 컬럼을 생략하거나 NULL로 지정하면 서버가 값을 생성합니다. 단일
`INSERT ... VALUES`에서 `0..INT64_MAX` 범위의 PK 값을 직접 지정할 수도 있습니다. 지정값이
현재 다음 자동값 이상이면 다음 자동값은 `지정값 + 1`로 진행하며, 작은 값을 지정해도
되감기지 않습니다. 데이터와 다음 자동값은 정상 재시작 후 유지됩니다.

AUTO_INCREMENT를 사용하는 LOOKUP 테이블에서는 `INSERT ... SELECT`와
`ON DUPLICATE KEY UPDATE`를 사용할 수 없습니다. SDK에서 INSERT 결과 ID를 받는 방법은
[ROWID와 INSERT 결과 ID](/kr/dbms/sql/rowid/)를 참고하십시오.

<a id="create-lookup-sequence"></a>

## SEQUENCE 컬럼 사용

자동 증가 번호가 필요하면 `LONG PROPERTY(SEQUENCE=1)` 컬럼을 사용합니다. 입력 시에는 `NEXTVAL()` 함수로 다음 값을 가져옵니다.

```sql
CREATE LOOKUP TABLE ch9_ddl_alarm (
    seq         LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    sensor_id   VARCHAR(64),
    alarm_type  VARCHAR(32),
    occurred_at DATETIME,
    message     VARCHAR(256)
);

INSERT INTO ch9_ddl_alarm
VALUES (NEXTVAL(seq), 'TEMP-01', 'HIGH', NOW, '온도 초과');
```

SEQUENCE 컬럼의 세부 정책은 [SEQUENCE 컬럼](/kr/dbms/tables/lookup/sequence-column/)에서 다룹니다.
`PROPERTY(SEQUENCE)`와 `AUTO_INCREMENT`는 별개의 기능이며 같은 컬럼에 함께 지정하지
않습니다.

<a id="alter-lookup-column"></a>

## 컬럼 추가와 삭제

Standard Edition에서는 LOOKUP 테이블에 숫자 ARRAY 컬럼을 추가하고 삭제할 수
있습니다.

```sql
ALTER TABLE ch9_ddl_equip
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE ch9_ddl_equip
    DROP COLUMN (limits);
```

기존 행이 있을 때 위와 같이 `DEFAULT`를 지정하면 기존 행에도 `[0.0000, NULL]`을 채웁니다.
기본값을 지정하지 않으면 배열 전체가 NULL입니다. 기본값의 원소 수는 선언한 상한 이내여야 합니다.
배열은 기본 키나 인덱스의 키로 사용할 수 없습니다.

지원 타입과 제약은
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)을 참고하십시오.

<a id="alter-lookup-index"></a>

## 인덱스 추가

자주 조회하거나 JOIN 조건에 사용하는 컬럼에는 인덱스를 추가합니다.

```sql
CREATE INDEX ch9_ddl_loc_idx ON ch9_ddl_equip(location);
CREATE INDEX ch9_ddl_status_idx   ON ch9_ddl_equip(status);
```

PRIMARY KEY 컬럼에는 기본 인덱스가 생성되므로, 같은 컬럼에 별도 인덱스를 중복 생성하지 않습니다. 인덱스가 많으면 입력과 갱신 비용이 증가하므로 조회 조건이 명확한 컬럼에만 추가합니다.

<a id="delete-lookup-data"></a>

## 데이터 삭제와 테이블 삭제

이 절에서 `ch9_ddl_equip`은 **정의만 만들고 설비는 등록하지 않았습니다.**
아래 두 삭제 모두 대상이 0행이며 중간의 `COUNT(*)`도 0입니다.
실제로 퇴역 설비 한 행이 사라지는 과정은 [조건 삭제 실습](/kr/dbms/tables/lookup/predicate-update-delete/#condition-lookup-delete)에서 확인할 수 있습니다.

행을 삭제하려면 `DELETE` 문을 사용합니다. 단건 삭제는 PK 조건을 사용하는 것이 가장 명확합니다.

```sql
DELETE FROM ch9_ddl_equip
WHERE equip_id = 1001;
```

일괄 삭제는 일반 조건식을 사용할 수 있습니다. 운영 데이터에서는 먼저 같은 조건으로 대상 건수를 확인합니다.

```sql
SELECT COUNT(*)
FROM ch9_ddl_equip
WHERE status = 'RETIRED';

DELETE FROM ch9_ddl_equip
WHERE status = 'RETIRED';
```

테이블 자체를 삭제하려면 `DROP TABLE`을 사용합니다.

```sql
DROP TABLE ch9_ddl_alarm;
DROP TABLE ch9_ddl_registry;
DROP TABLE ch9_ddl_price;
DROP TABLE ch9_ddl_equip;
DROP TABLE ch9_ddl;
```

`DROP TABLE`은 테이블 정의와 데이터를 모두 삭제합니다. 필요한 경우 삭제 전에 백업 또는 내보내기 절차를 수행합니다.

<a id="create-lookup-limitations"></a>

## 주의사항

- LOOKUP 테이블은 `PRIMARY KEY`가 필수입니다.
- `PRIMARY KEY` 컬럼은 하나만 지정합니다.
- `PRIMARY KEY` 값을 변경해야 하면 기존 행을 삭제한 뒤 새 키로 삽입합니다.
- 기준 데이터가 커지고 조회와 갱신 패턴이 복잡해지면 TRANSACTION 테이블을 검토합니다.
