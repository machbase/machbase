---
type: dbms
title: VOLATILE 메모리·키·빈 결과 진단
weight: 80
toc: true
description: 재시작 후 0행, 메모리 부족, JSON 컬럼 및 키 조건 오류를 구분하고 원본에서 데이터를 복구합니다.
nextstep: tables/volatile/operations-lifecycle
aliases:
  - /dbms/volatile-table-usage/constraints-errors-troubleshooting/
  - /dbms-9.0/volatile-table-usage/constraints-errors-troubleshooting/
---

{{< dbms_since >}}

테이블이 조회되지만 행이 사라졌다면 서버 재시작 여부부터 확인하세요.
초기 적재를 마쳤는데도 일부 장치만 누락됐다면 메모리 한도와 키 중복을 살펴보세요.

| 증상 | 먼저 확인할 곳 |
|---|---|
| 전체가 0행 | [재시작 이력과 원본 적재](#error-volatile-restart-loss) |
| 일부만 적재됨 | [메모리 사용량과 공유 한도](#error-volatile-memory) |
| 같은 장치 입력 또는 조건부 갱신 거부 | [기본 키 조건](#error-volatile-primary-key) |
| JSON 컬럼 선언 실패 | [지원 타입](#limitations-volatile)과 [LOOKUP JSON](/kr/dbms/tables/lookup/json-column-query/) |

<a id="limitations-volatile"></a>

## 제약 사항

VOLATILE 테이블 사용 시 다음 제약을 고려합니다.

| 항목 | 제약 |
|------|------|
| 저장 위치 | 메모리 |
| 재시작 후 데이터 | 소멸 |
| 백업과 마운트 | 지원하지 않음 |
| JSON 컬럼 | 지원하지 않음 |
| PRIMARY KEY | 선택 사항, 하나만 지정 |
| UPDATE | `PRIMARY KEY = 값` 조건 필수 |
| DELETE | 조건부 삭제는 `PRIMARY KEY = 값`만 지원. 조건 생략 시 전체 행 삭제 |
| 메모리 한도 | Volatile/Lookup 테이블 전체 메모리 한도 영향 |

```sql
-- 실패 예: VOLATILE 테이블에는 JSON 컬럼을 사용하지 않습니다.
CREATE VOLATILE TABLE ch10_err_json (
    session_id VARCHAR(64) PRIMARY KEY,
    payload    JSON
);
```

유동 속성이 필요하면 자주 조회하는 값을 일반 컬럼으로 분리하거나, 장치별 설정은 [LOOKUP의 JSON 컬럼](/kr/dbms/tables/lookup/json-column-query/),
관측마다 다른 JSON 원본은 [TAG](/kr/dbms/tables/tag/), 변경이 잦은 업무 문서는 [TRANSACTION](/kr/dbms/tables/transaction/)을 검토하세요.

<a id="error-volatile-memory"></a>

## 메모리 부족

VOLATILE 테이블의 데이터와 인덱스는 메모리를 사용합니다. 행 수가 증가하거나 인덱스가 많으면 메모리 한도에 도달할 수 있습니다.

진단은 다음 순서로 수행합니다. 아래 실습 테이블은 이 페이지 끝에서 정리합니다.

```sql
-- 진단 예제용 실습 테이블입니다.
CREATE VOLATILE TABLE ch10_diag (
    device_id VARCHAR(64) PRIMARY KEY,
    value     DOUBLE
);
INSERT INTO ch10_diag VALUES ('DEV-01', 10.0);

-- 1. 대상 테이블의 행 수를 확인합니다.
SELECT COUNT(*) FROM ch10_diag;
```

```sql
-- 2. VOLATILE 테이블 전체의 메모리 사용을 확인합니다.
SELECT *
FROM V$STORAGE_DC_VOLATILE_TABLE;
```

필요하면 설정의 `VOLATILE_TABLESPACE_MEMORY_MAX_SIZE` 값을 확인합니다.

```sql
SELECT NAME, VALUE
FROM V$PROPERTY
WHERE NAME = 'VOLATILE_TABLESPACE_MEMORY_MAX_SIZE';
```

해결 방법은 다음과 같습니다.

- 불필요한 행을 삭제합니다.
- 캐시 보관 범위를 줄입니다.
- 사용하지 않는 인덱스를 제거합니다.
- 중요한 데이터는 영속 테이블로 옮긴 뒤 VOLATILE 테이블을 재구성합니다.
- 운영 정책에 맞게 메모리 한도 조정을 검토합니다.

<a id="error-volatile-primary-key"></a>

## PRIMARY KEY 관련 오류

`ON DUPLICATE KEY UPDATE`, [PK 기반 UPDATE](/kr/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update), PK 기반 DELETE를 사용하려면 PRIMARY KEY가 필요합니다.

```sql
CREATE VOLATILE TABLE ch10_err_device (
    device_id  VARCHAR(64) PRIMARY KEY,
    status     VARCHAR(16),
    updated_at DATETIME
);
```

PRIMARY KEY 값은 중복될 수 없습니다. 중복 입력을 갱신으로 처리하려면 `ON DUPLICATE KEY UPDATE`를 사용합니다.

```sql
INSERT INTO ch10_err_device VALUES ('DEV-01', 'ONLINE', NOW)
ON DUPLICATE KEY UPDATE SET status = 'ONLINE', updated_at = NOW;
```

PRIMARY KEY 컬럼 자체는 UPDATE할 수 없습니다. 키를 변경해야 하는 경우 기존 행을 삭제하고
새 키로 삽입합니다.

<a id="error-volatile-restart-loss"></a>

## 재시작 후 데이터 소실

서버가 정상 종료, 비정상 종료, 재시작되면 VOLATILE 테이블 데이터는 소멸합니다. 이는 오류가 아니라 테이블 타입의 특성입니다.

문제가 발생했을 때는 다음을 확인합니다.

1. 서버 재시작 이력이 있는지 확인합니다.
2. 테이블 정의를 확인합니다. 재시작 후에도 정의는 유지되므로 처음 설치할 때만 생성합니다.
3. 초기 적재 쿼리가 정상 실행되었는지 확인합니다.
4. 원본 TAG/LOG/TRANSACTION 테이블에서 캐시를 재구성합니다.

```sql
SELECT COUNT(*) FROM ch10_diag;
```

재시작하지 않고 위 예제를 그대로 따라왔다면 `DEV-01` 한 행이 남습니다. 이 예제를 위해 서버를 재시작할 필요는 없습니다.
운영 중 재시작 후 0행이라면 [초기 적재 절차](/kr/dbms/tables/volatile/operations-lifecycle/#data-loss)에서 원본 유무부터 확인하세요.

이 페이지의 실습 테이블은 다음과 같이 정리합니다.

```sql
DROP TABLE ch10_diag;
DROP TABLE ch10_err_device;
```

<a id="troubleshooting-volatile-checklist"></a>

## 문제 해결 체크리스트

- 테이블에 저장한 데이터가 재생성 가능한지 확인합니다.
- PRIMARY KEY가 필요한 작업인지 확인합니다.
- `COUNT(*)`와 `V$STORAGE_DC_VOLATILE_TABLE`로 규모와 메모리 사용을 확인합니다.
- 재시작 후에는 초기 적재 SQL을 다시 실행합니다. 테이블은 다시 만들지 않아도 됩니다.
- 영속 보존이 필요하면 VOLATILE이 아니라 TAG, LOG, LOOKUP, TRANSACTION 테이블을 사용합니다.
