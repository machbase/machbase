---
type: dbms
title: VOLATILE 생성·컬럼 변경·삭제
weight: 30
toc: true
description: 서버 재시작과 DROP의 차이, 자동 번호 초기화, ARRAY를 추가한 기존 행의 NULL 처리를 확인합니다.
nextstep: tables/volatile/data-input-mutation
aliases:
  - /dbms/volatile-table-usage/create-alter-drop/
  - /dbms-9.0/volatile-table-usage/create-alter-drop/
---

{{< dbms_since >}}

서버가 재시작돼도 같은 VOLATILE 테이블 이름으로 조회할 수 있습니다. 사라진 것은 행입니다.
처음 설치할 때와 서비스를 다시 시작할 때 실행할 작업을 구분하세요.

| 작업 | 테이블 정의 | 행 |
|---|---|---|
| 최초 생성 | 새로 만듦 | 비어 있음 |
| 서버 재시작 | 유지 | 비어 있음. 자동 번호도 1부터 다시 시작 |
| 조건 없는 `DELETE` | 유지 | 모두 삭제 |
| `DROP TABLE` | 삭제 | 모두 삭제 |

<a id="original-85-creating-volatile-tables"></a>

## Volatile 테이블 생성 및 관리

임시 결과를 담을 `vtable`을 만든 뒤 바로 삭제합니다. 이후 장치별 상태 예제에서는 별도 테이블을 사용합니다.

### 생성

```sql
create volatile table vtable (id1 integer, name varchar(20));
```

### 삭제

```sql
drop table vtable;
```

<a id="differences-persistence-ddl"></a>

<a id="영속성-차이ddl"></a>

## 영속성 차이와 DDL

VOLATILE의 행은 메모리에만 저장합니다. 테이블 구조는 디스크에 보존됩니다.

### 영속성 비교

| 항목 | VOLATILE | LOOKUP | TRANSACTION | TAG | LOG |
|------|----------|--------|-----|-----|-----|
| 저장 위치 | 메모리 | 디스크 | 디스크 | 디스크 | 디스크 |
| 서버 재시작 후 데이터 유지 | X | O | O | O | O |
| 테이블 구조(DDL) 유지 | O | O | O | O | O |

### DDL 특성

VOLATILE에서 사라지는 것은 데이터이고, 테이블 정의는 다른 테이블 타입과 마찬가지로
영속 저장됩니다. 재시작 후 필요한 작업은 재생성이 아니라 초기 적재입니다.

```sql
-- 테이블 정의는 한 번만 만들면 됩니다.
CREATE VOLATILE TABLE ch10_ddl (
    sensor_id  VARCHAR(64) PRIMARY KEY,
    value      DOUBLE,
    updated_at DATETIME
);
```

### 생성 문법

기본 구문은 `CREATE VOLATILE TABLE 테이블명 (컬럼 정의, ...)`입니다. 키 기반 갱신이나 삭제가
필요할 때 한 컬럼에 `PRIMARY KEY`를 지정합니다.

- `PRIMARY KEY`는 선택 사항입니다.
- PRIMARY KEY 컬럼은 하나만 지정합니다.

### AUTO_INCREMENT PRIMARY KEY

{{< dbms_since "v8.7.0" >}}

서버가 숫자 PRIMARY KEY를 생성해야 하면 단일 `LONG` 또는 `INT64` 컬럼에
`AUTO_INCREMENT`를 지정합니다.

```sql
CREATE VOLATILE TABLE ch10_ddl_seq (
    request_id LONG PRIMARY KEY AUTO_INCREMENT,
    payload    VARCHAR(256)
);

INSERT INTO ch10_ddl_seq(payload) VALUES('refresh');
```

PK 컬럼을 생략하거나 NULL로 지정하면 서버가 값을 생성합니다. 단일
`INSERT ... VALUES`에서 `0..INT64_MAX` 범위의 PK 값을 직접 지정할 수도 있습니다. 지정값이
현재 다음 자동값 이상이면 다음 자동값은 `지정값 + 1`로 진행하며, 작은 값을 지정해도
되감기지 않습니다.
AUTO_INCREMENT를 사용하는 VOLATILE 테이블에서는 `INSERT ... SELECT`와
`ON DUPLICATE KEY UPDATE`를 사용할 수 없습니다.

VOLATILE 테이블은 서버 재시작 시 데이터가 사라지므로 다음 자동값도 1부터 다시
시작합니다. 테이블 정의는 유지되므로 다시 만들 필요는 없습니다. SDK에서 INSERT 결과 ID를 받는 방법은
[ROWID와 INSERT 결과 ID](/kr/dbms/sql/rowid/)를 참고하십시오.

### 컬럼 추가와 삭제

Standard Edition에서는 VOLATILE 테이블에 숫자 ARRAY 컬럼을 추가하고 삭제할
수 있습니다.

```sql
ALTER TABLE ch10_ddl
    ADD COLUMN (thresholds DOUBLE[2] DEFAULT [10.0, 20.0]);

ALTER TABLE ch10_ddl
    DROP COLUMN (thresholds);
```

위 SQL은 빈 테이블에서 컬럼을 추가한 뒤 삭제합니다. 기존 행이 있는 VOLATILE에 같은 변경을 하면
`DEFAULT [10.0, 20.0]`을 지정해도 기존 행의 `thresholds`는 **배열 전체가 NULL**입니다.
일반 컬럼을 추가할 때도 기존 행을 기본값으로 채우지 않습니다. LOG, LOOKUP, TRANSACTION과
TAG METADATA의 기존 행 처리 방식과 구분하세요.

ARRAY의 지원 요소 타입, cardinality와 DEFAULT 규칙은
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)을 참고하십시오.

### 삭제

```sql
DROP TABLE ch10_ddl;
DROP TABLE ch10_ddl_seq;
```

### 주의사항

- VOLATILE 테이블의 DDL(구조 정의)은 데이터베이스에 저장되며 서버 재시작 후에도 남습니다.
- 데이터는 재시작 후 자동 복원되지 않으므로, 초기 적재 스크립트(예: 시작 시 machsql 실행)를 구성해야 합니다.

## 컬럼 추가 전 메모리 점검 {#add-memory}

{{< dbms-path "컬럼 추가 중 메모리 변화" "기존 행과 인덱스" "신규 행과 인덱스도 확보" "데이터 교체" "이전 공간 해제" >}}

`ALTER TABLE SENSOR_CACHE ADD COLUMN (STATUS INTEGER DEFAULT 888)`을 실행하면 기존 행의 STATUS도 888이 됩니다.
교체가 끝나기 전에는 기존 행·인덱스와 새 행·인덱스가 함께 메모리를 사용합니다. 가변 길이 값의 저장 공간은 재사용하므로 일정 배수로 계산할 수 없습니다.
작업 전 LOOKUP과 공유하는 `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE`와 사용량을 확인하세요. 한도 초과로 `ERR-01344`가 발생하면 기존 행·열·인덱스는 유지됩니다. 다른 테이블의 입력도 실패할 수 있으므로 여유를 확보한 뒤 부하가 낮을 때 재시도하세요.
