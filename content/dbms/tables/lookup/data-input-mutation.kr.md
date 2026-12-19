---
type: dbms
title: LOOKUP 입력·갱신·삭제와 중복 키
weight: 40
toc: true
description: 기준 코드를 등록하고 상태 변경과 중복 키 갱신을 실습합니다. Append의 정책과 TABLE_REFRESH 사용 시점도 구분합니다.
nextstep: tables/lookup/query-analysis
aliases:
  - /dbms/lookup-table-usage/data-input-mutation/
  - /dbms-9.0/lookup-table-usage/data-input-mutation/
---

{{< dbms_since >}}

`TEMP`와 `PRESS` 두 코드를 등록합니다. `TEMP`를 잠시 비활성화한 뒤 같은 키를 다시 입력해
이름과 상태를 갱신하고, `PRESS`만 삭제합니다.

| 단계 | 확인할 상태 |
|---|---|
| 최초 등록 | 두 코드 모두 `ACTIVE` |
| [UPDATE](#update-lookup-basic) | `TEMP`만 `INACTIVE` |
| [같은 키로 갱신](#upsert-lookup) | `TEMP`의 이름은 `Temperature sensor`, 상태는 `ACTIVE` |
| [키로 삭제](#original-85-deleting-data) | `PRESS`가 빠져 `TEMP`만 남음 |

측정 이력을 바꿀 필요 없이 다음 조회부터 표시할 이름을 바꿀 때 사용할 수 있습니다.

<a id="original-85-inserting-data"></a>

## 예제 테이블 준비

다음 예제는 마지막의 정리 구문까지 순서대로 실행할 수 있습니다.

<a id="insert-lookup-basic"></a>

```sql
CREATE LOOKUP TABLE ch9_mutation (
    code       VARCHAR(32) PRIMARY KEY,
    label      VARCHAR(64),
    status     VARCHAR(16),
    updated_at DATETIME
);

INSERT INTO ch9_mutation VALUES ('TEMP', 'Temperature', 'ACTIVE', NOW);
INSERT INTO ch9_mutation VALUES ('PRESS', 'Pressure', 'ACTIVE', NOW);
```

SEQUENCE 키가 필요하면 [SEQUENCE](/kr/dbms/tables/lookup/sequence-column/)를 참고하십시오.

<a id="update-lookup-basic"></a>

## UPDATE

단건 변경은 PRIMARY KEY 조건으로 처리합니다.

```sql
UPDATE ch9_mutation
SET status = 'INACTIVE',
    updated_at = NOW
WHERE code = 'TEMP';
```

여러 행을 변경할 때는 먼저 같은 `WHERE` 절로 대상을 조회합니다. 단건 변경은 대상이 명확하고
인덱스를 사용할 수 있는 `PRIMARY KEY` 조건을 권장합니다.

PRIMARY KEY 컬럼 자체는 UPDATE할 수 없습니다. 키를 바꿔야 하면 기존 행을 삭제하고 새 키로
다시 입력합니다. 두 문장을 하나의 TRANSACTION 트랜잭션으로 묶을 수 없으므로 중간 실패와
참조 데이터의 변경 절차도 함께 설계합니다.

<a id="upsert-lookup"></a>

## 중복 키 처리

SQL INSERT에서 키 중복 시 갱신이 필요하면 `ON DUPLICATE KEY UPDATE`를 사용합니다.

```sql
INSERT INTO ch9_mutation
VALUES ('TEMP', 'Temperature sensor', 'ACTIVE', NOW)
ON DUPLICATE KEY UPDATE SET label = 'Temperature sensor', status = 'ACTIVE', updated_at = NOW;
```

Append로 같은 기본 키를 전송하면 `LOOKUP_APPEND_UPDATE_ON_DUPKEY` 설정에 따라 기존 행을
갱신할 수 있습니다. SQL의 중복 키 구문과 별개의 설정이므로 사용 중인 서버의 값을 확인하세요.

```sql
SELECT name, value
FROM v$property
WHERE name = 'LOOKUP_APPEND_UPDATE_ON_DUPKEY';
```

<a id="refresh-lookup-table"></a>

## TABLE_REFRESH

영속 저장된 LOOKUP 내용을 실행 중인 메모리 테이블에 다시 반영해야 할 때는
`TABLE_REFRESH`를 실행합니다.

```sql
EXEC TABLE_REFRESH(ch9_mutation);
```

일반 SQL로 값을 바꿀 때마다 실행할 필요는 없습니다. 대상은 현재 데이터베이스의 LOOKUP 테이블이며,
읽기 전용 데이터베이스에서는 실행할 수 없습니다. 테이블 이름과 권한, 오류는
[TABLE_REFRESH 구문](/kr/dbms/sql/syntax/execute-procedure-syntax/#table-refresh)을
참고하고, 클러스터 운영 절차는 [운영과 수명주기](/kr/dbms/tables/lookup/operations-lifecycle/)를
참고하십시오.

<a id="original-85-deleting-data"></a>

## Lookup 데이터 삭제

단건 삭제는 PRIMARY KEY 조건을 사용합니다.

```sql
DELETE FROM ch9_mutation
WHERE code = 'PRESS';
```

일반 조건식을 사용하면 조건에 맞는 모든 행을 삭제합니다. 모든 행을 삭제하려면 WHERE 절을
생략합니다.

```sql
DELETE FROM ch9_mutation;
DROP TABLE ch9_mutation;
```

<a id="mutation-lookup-checklist"></a>

## 변경 작업 체크리스트

- 단건 변경은 PRIMARY KEY 조건을 사용합니다.
- 일반 조건식으로 일괄 변경하기 전에 같은 조건으로 대상 범위를 조회합니다.
- 모든 행을 삭제하기 전에는 백업 또는 재입력 원본을 확인합니다.
- PRIMARY KEY 값 변경은 DELETE 후 INSERT로 처리합니다.
- Append 중복 키 처리는 `LOOKUP_APPEND_UPDATE_ON_DUPKEY` 설정을 확인합니다.
- 디스크의 LOOKUP 내용을 메모리에 다시 반영해야 할 때만 `EXEC TABLE_REFRESH(table_name)`을
  사용합니다.
