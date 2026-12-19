---
type: dbms
title: LOOKUP 단일 기본 키와 조합 키 설계
weight: 100
toc: true
description: 제품과 지역을 하나의 키로 만드는 방법, 자주 바뀌는 코드 대신 고정 ID를 쓰는 기준과 기본 키 속성을 확인합니다.
nextstep: tables/lookup/create-alter-drop
aliases:
  - /dbms/lookup-table-usage/primary-key-policy/
  - /dbms-9.0/lookup-table-usage/primary-key-policy/
---

{{< dbms_since >}}

제품의 가격은 국가마다 다릅니다. 제품 번호만으로는 미국과 한국의 가격을 구분할 수 없습니다.
LOOKUP의 기본 키는 한 컬럼이므로 예제에서는 `PROD-01:KR`과 `PROD-01:US`로 나눕니다.

각 값에 구분자가 포함될 수 있으면 단순 연결만으로 서로 다른 조합이 같은 문자열이 될 수 있습니다.
문자 범위와 구분 규칙을 정하거나 별도 고정 ID를 사용하세요. 제품 번호와 지역 컬럼은 따로 두면
조합한 문자열을 매번 분리하지 않고도 검색할 수 있습니다.

SDK에서 조회 결과의 키 여부를 확인할 때는 [PRIMARY KEY 메타데이터](/kr/dbms/connect/sdk-support-scope/#support-scope-sdk-primary-key-metadata)를 참고하세요.

<a id="design-primary-key"></a>

## PRIMARY KEY 설계

LOOKUP 테이블은 `PRIMARY KEY`가 필수입니다. PRIMARY KEY는 행을 고유하게 식별하고 중복 입력을
제어합니다. UPDATE와 DELETE의 `WHERE` 절에는 일반 조건식을 사용할 수 있지만, Primary key
컬럼 자체는 UPDATE할 수 없습니다.

### 기본 문법

```text
CREATE LOOKUP TABLE table_name (
    pk_col   type    PRIMARY KEY,
    col2     type,
    ...
);
```

### 단일 컬럼 PRIMARY KEY

```sql
CREATE LOOKUP TABLE ch9_pk_country_code (
    code     VARCHAR(4)  PRIMARY KEY,
    name     VARCHAR(64),
    region   VARCHAR(32)
);
```

### 복합 키가 필요한 경우

```sql
CREATE LOOKUP TABLE ch9_pk_price (
    price_key  VARCHAR(64) PRIMARY KEY,
    product_id VARCHAR(32),
    region     VARCHAR(16),
    price      DOUBLE
);

-- 삽입
INSERT INTO ch9_pk_price VALUES ('PROD-01:KR', 'PROD-01', 'KR', 99.0);
INSERT INTO ch9_pk_price VALUES ('PROD-01:US', 'PROD-01', 'US', 79.0);

-- 조합 키 기반 UPDATE
UPDATE ch9_pk_price SET price = 89.0
WHERE price_key = 'PROD-01:KR';
```

같은 제품이라도 키가 다르므로 `PROD-01:KR`의 가격만 99.0에서 89.0으로 바뀝니다.
`PROD-01:US`는 79.0으로 유지됩니다.

LOOKUP 테이블은 PRIMARY KEY 컬럼을 하나만 지정할 수 있습니다. 여러 컬럼의 조합이
비즈니스 키라면 조합 문자열 또는 대리키를 별도 PRIMARY KEY 컬럼으로 둡니다.

### PRIMARY KEY 타입 선택

| 타입 | 장점 | 단점 |
|------|------|------|
| `VARCHAR(n)` | 가독성, 의미 있는 키 | 문자열 비교 비용 |
| `INTEGER` / `LONG` | 비교 빠름, 저장 효율 | 의미 없음, 별도 매핑 필요 |

### 주의사항

- PRIMARY KEY 값은 중복될 수 없습니다.
- PRIMARY KEY 값은 변경할 수 없습니다 (변경 시 DELETE + INSERT).
- PRIMARY KEY 컬럼에는 인덱스가 자동 생성됩니다.
- PRIMARY KEY 컬럼은 하나만 지정합니다.

<a id="policy-lookup-primary-key"></a>

## PRIMARY KEY 정책

PRIMARY KEY 설계 시 고려할 정책과 모범 사례입니다.

### 자연키 vs 대리키

#### 자연키 (Natural Key)

비즈니스 의미를 갖는 값을 그대로 PRIMARY KEY로 사용합니다.

```sql
-- 국가 코드: 표준화된 자연키
CREATE LOOKUP TABLE ch9_pk_country (
    iso_code VARCHAR(4) PRIMARY KEY,  -- ISO 3166-1 alpha-2
    name     VARCHAR(64)
);
```

**장점**: 의미 파악 쉬움, 별도 조회 불필요
**단점**: 키 변경 시 참조 무결성 문제

#### 대리키 (Surrogate Key)

SEQUENCE 컬럼이나 UUID처럼 의미 없는 값을 PRIMARY KEY로 사용합니다.

```sql
-- 설비 마스터: 대리키
CREATE LOOKUP TABLE ch9_pk_equip (
    equip_id  LONG PROPERTY(SEQUENCE=1) PRIMARY KEY,
    code      VARCHAR(32),          -- 비즈니스 키
    name      VARCHAR(128)
);
CREATE INDEX ch9_pk_equip_idx ON ch9_pk_equip(code);
```

**장점**: 불변, 조인 효율적
**단점**: 코드-ID 변환 필요

### PRIMARY KEY 불변 원칙

PRIMARY KEY 값은 UPDATE할 수 없습니다. 변경이 필요하면 DELETE + INSERT를 사용합니다.

```sql
-- 잘못된 패턴 (PK 변경은 DELETE + INSERT로)
-- UPDATE는 PK 변경 불가

-- 올바른 패턴
DELETE FROM ch9_pk_country WHERE iso_code = 'OLD';
INSERT INTO ch9_pk_country VALUES ('NEW', '새 국가명');
```

LOOKUP 테이블 DML은 개별 문장 단위로 실행합니다. `BEGIN`/`COMMIT`으로 묶는 TRANSACTION
트랜잭션에는 LOOKUP DML을 포함할 수 없습니다.

따라서 두 문장 사이의 조회와 삽입 실패에 대비해야 합니다. 기존 값을 보관하고 참조하는
키의 전환 순서를 정한 뒤 변경하며, 전체 변경의 원자성이 필요하면 TRANSACTION 테이블을
검토합니다.

이 페이지의 실습 테이블은 다음과 같이 정리합니다.

```sql
DROP INDEX ch9_pk_equip_idx;
DROP TABLE ch9_pk_equip;
DROP TABLE ch9_pk_country;
DROP TABLE ch9_pk_price;
DROP TABLE ch9_pk_country_code;
```

## 키 속성 확인

{{< dbms_since "v9.0.0" >}}

기본 키 컬럼은 IS_PRIMARY_KEY로, 기본 키를 구성하는 인덱스는 RDB_KIND로 확인합니다. 보조 인덱스의 이름으로 종류를 추측하지 마세요.

[카탈로그 조회](/kr/dbms/reference/system-catalog/meta/#keys90)
