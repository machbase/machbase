---
type: dbms
title: TRANSACTION 기본 키와 업무 키 설계
weight: 20
toc: true
description: 자동 번호와 외부 장비 코드를 함께 쓰고 복합 기본 키, UNIQUE, 빈 값과 NULL의 차이를 확인합니다.
nextstep: tables/transaction/create-alter-drop
aliases:
  - /dbms/rdb-table-usage/table-structure-schema/
  - /dbms-9.0/rdb-table-usage/table-structure-schema/
---

{{< dbms_since "v8.7.0" >}}

외부 시스템이 펌프 `ERP-01`을 두 번 보내면 각 행에 새 번호가 붙어도 같은 펌프입니다.
`ch8_schema`에서는 내부 행을 가리킬 번호와 재등록을 막을 외부 코드를 따로 둡니다.

| 조건 | 설계 |
|---|---|
| 새 행마다 번호 자동 부여 | 단일 정수 키에 [AUTO_INCREMENT](/kr/dbms/sql/syntax/auto-increment-syntax/) 검토 |
| 외부 장비는 한 번만 등록 | 외부 코드에 `NOT NULL`과 [UNIQUE 인덱스](/kr/dbms/tables/transaction/index-performance/#unique-index-rdb) 적용 |
| 두 공장에서 같은 번호 사용 | 공장과 장비 번호의 조합을 키로 사용 |
| 외부 코드가 빈 문자열로 들어올 수 있음 | [빈 값과 SQL NULL](#empty-values)의 저장 결과 확인 후 입력 정책 결정 |

<a id="rdb-table-design"></a>
<a id="rdb-table-design-design-schema-type-rdb"></a>

<a id="내부-식별자와-업무-키를-나눕니다"></a>

## 내부 식별자와 업무 키

다음 예제는 내부 번호와 외부 장비 코드를 따로 관리합니다.

```sql
CREATE TRANSACTION TABLE ch8_schema (
    id            LONG PRIMARY KEY AUTO_INCREMENT,
    external_code VARCHAR(64) NOT NULL,
    device_name   VARCHAR(128) NOT NULL,
    price         DECIMAL(18,2),
    state         JSON,
    updated_at    DATETIME
);
CREATE UNIQUE INDEX ch8_schema_code ON ch8_schema(external_code);

INSERT INTO ch8_schema(external_code, device_name, price, state, updated_at)
VALUES ('ERP-01', 'Pump A', 19900.25, '{"status":"NORMAL"}',
        TO_DATE('2026-01-01 10:00:00', 'YYYY-MM-DD HH24:MI:SS'));

SELECT external_code, device_name, price, state->'$.status' AS status
  FROM ch8_schema;
```

ERP-01 한 행, 가격 19900.25, 상태 NORMAL이 조회됩니다.
id는 서버가 부여합니다. 연속 번호나 빈 번호 없는 발급을 업무 조건으로 삼지는 마세요.
발급 번호를 받는 방법은 사용하는 SDK와
[AUTO_INCREMENT](/kr/dbms/sql/syntax/auto-increment-syntax/)를 확인하세요.

<a id="primary-key와-unique는-역할이-다릅니다"></a>

## PRIMARY KEY와 UNIQUE

테이블마다 기본 키 하나를 정의할 수 있습니다. `PRIMARY KEY (B, A)` 또는 `CREATE PRIMARY KEY INDEX`로 최대 16열을 지정하며 선언 순서를 유지합니다. 모든 키 열은 NULL이 아니어야 하고 키 조합은 고유해야 합니다. 열 수준과 테이블 수준의 기본 키 선언을 함께 사용할 수 없습니다. 복합 기본 키에는 `AUTO_INCREMENT`를 사용할 수 없습니다.

UNIQUE INDEX의 키에 NULL이 포함되면 NULL 포함 키끼리는 중복으로 보지 않습니다.
“코드가 반드시 있고 고유해야 한다”면 예제처럼 NOT NULL도 함께 선언해야 합니다.
실수하기 쉬운 또 다른 값은 빈 문자열입니다. Machbase의 빈 문자열과 NULL 처리도 실제
입력 경로에서 확인하고, 필수 코드는 수집 단계에서 검증하세요.

다음 SQL은 UNIQUE 위반을 확인하는 선택 실습입니다. 정상 입력과 분리해서 실행하세요.

```sql
-- 의도적으로 실패: external_code 중복
INSERT INTO ch8_schema(external_code, device_name)
VALUES ('ERP-01', 'Duplicate Pump');
```

실패 후 ERP-01은 여전히 한 행이어야 합니다.
중복 시 갱신하려면 [UPSERT](/kr/dbms/tables/transaction/insert-on-duplicate-key-update/)의 별도 규칙을 사용합니다.

<a id="타입은-표현-범위와-연산-목적에-맞춥니다"></a>

## 데이터 타입 선택

| 값 | 타입 선택 | 확인할 사항 |
|---|---|---|
| 식별자와 수량 | SHORT, INTEGER, LONG 및 지원 unsigned 타입 | 범위와 NULL 예약값 |
| 측정값과 근삿값 | FLOAT와 DOUBLE | 부동소수점 반올림 |
| 금액과 정확한 소수 | DECIMAL(M,D)와 NUMERIC 등 별칭 | precision, scale, 입력 변환 |
| 코드와 이름 | VARCHAR(n) | 문자 수가 아닌 바이트 길이 |
| 긴 문자열과 바이너리 | TEXT/CLOB과 BINARY/BLOB | 저장 지원과 정렬, 함수, 인덱스 지원을 구분 |
| 발생과 변경 시각 | DATETIME | 원본 시간대와 변환 형식 |
| 네트워크 주소 | IPV4와 IPV6 | 주소 형식과 비교 의미 |
| 부가 속성 | JSON | 자주 검색할 경로와 타입 |
| 가변 길이 수치 묶음 | 숫자 ARRAY | 요소 타입, 길이, 배열 전체의 NULL과 원소별 NULL |

전체 범위는 [데이터 타입 사전](/kr/dbms/sql/types/)을,
금액은 [DECIMAL](/kr/dbms/sql/types/decimal-numeric-fixed-point/)을
기준으로 확인하세요. 예제의 DOUBLE을 모든 금액 컬럼에 관성적으로 사용하지 않는 것이 좋습니다.

<a id="필요한-제약만-명시하고-입력도-검증합니다"></a>

## 제약과 입력 검증

TRANSACTION에는 최소 하나의 사용자 컬럼이 필요합니다.
LOG의 자동 도착 시각이나 TAG의 METADATA, BASETIME, BASEDISTANCE를 사용할 수 없습니다.
외래 키가 자동으로 참조 무결성을 검사한다고 가정하지 말고, 필요한 관계 검증을
애플리케이션과 데이터 점검 절차에 포함하세요.

예제의 UNIQUE INDEX가 있다고 장비 이름과 가격의 업무 유효성까지 검사되는 것은 아닙니다.
필수값, 허용 상태, 수량 범위는 별도로 정의해야 합니다.

```sql
SELECT COUNT(*) AS device_count FROM ch8_schema;
DROP TABLE ch8_schema;
```

정리 전 건수는 1입니다.
스키마 변경은 [생성, 변경, 삭제](/kr/dbms/tables/transaction/create-alter-drop/), 조회 경로는
[인덱스 설계](/kr/dbms/tables/transaction/index-performance/)에서 이어서 확인하세요.

## 상태와 일정 컬럼

{{< dbms_since "v9.0.0" >}}

예약 현지 일시는 TIMESTAMP WITHOUT TIME ZONE에 저장하고 지역 이름을 별도 컬럼에 둡니다. 예약을 실제 처리한 순간은 DATETIME에 기록하세요.

[타입별 범위와 제약](/kr/dbms/sql/types/)

## 빈 값과 SQL NULL {#empty-values}

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard에서 새로 만든 TRANSACTION 테이블은 VARCHAR, TEXT, CLOB, BINARY, BLOB에 길이 0인 값을 SQL NULL과 구분해 저장합니다.
빈 값은 NOT NULL을 통과하고 같은 빈 키는 UNIQUE 제약과 충돌할 수 있습니다.

| 입력 | 신규 TRANSACTION | 기존 형식 TRANSACTION, LOG, TAG, LOOKUP, VOLATILE |
|---|---|---|
| CSV `a,` / `a,""` | 길이 0 | 저장 불가 |
| SQL `''` / `NULL` | NULL | NULL |

SQL 리터럴 `''`은 계속 NULL로 처리하므로 NOT NULL 열에 넣을 수 없습니다.
서버 업그레이드는 기존 테이블과 인덱스의 형식을 바꾸지 않습니다.
`ERR-02233`이 발생하면 새 테이블을 만들어 원본 파일에서 다시 적재하고 건수와 길이를 대조한 후 전환하세요.
NULL로 저장된 값은 복사만으로 복원할 수 없습니다.

[CSV](/kr/dbms/files/read/formats/csv/#empty-load) · [VALIDATE](/kr/dbms/sql/syntax/validate/)
