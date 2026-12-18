---
type: dbms-v2
title: TRANSACTION 기능 지원표
weight: 30
toc: true
original: /kr/dbms/reference/support-scope-constraints/rdb/
description: 업무 변경을 한 번에 확정하기 전 사용 중인 클라이언트의 트랜잭션 경계를 확인합니다.
---

{{< dbms_since "v8.7.0" >}}

작업 지시를 완료하면서 부품 재고도 함께 줄이려면 두 대상 모두 **Standard Edition의
TRANSACTION 테이블**이어야 합니다. 같은 연결에서 `BEGIN` 후 두 작업을 하고,
두 결과를 확인한 뒤 `COMMIT`하거나 `ROLLBACK`합니다. SQL과 지원 JDBC·ODBC 드라이버를
사용할 수 있습니다.

| 하려는 일 | 표에서 확인할 항목 | 적용한 결과 |
|---|---|---|
| 재고와 지시서 변경을 함께 취소 | 명시적 트랜잭션 | 같은 트랜잭션에 포함한 두 테이블 변경을 취소 |
| 지시서 수정만 다시 시도 | [저장점](/kr/dbms-v2/tables/transaction/transaction/#transaction-savepoints) | 9.0에서 저장점 이후의 변경만 취소 |
| 행을 모두 지웠다가 취소할 수 있어야 함 | DELETE와 TRUNCATE의 차이 | 9.0에서는 명시적 트랜잭션 안에서 DELETE 사용 |
| 작업 번호 자동 생성 | [AUTO_INCREMENT](/kr/dbms-v2/sql/syntax/auto-increment-syntax/) | 단일 LONG 또는 INT64 기본 키를 생략해 새 번호 생성 |

유형을 생략한 `CREATE TABLE`은 8.5에서 LOG를 만들었습니다. 8.7부터 `CREATE TABLE`,
`CREATE TRANSACTION TABLE`, `CREATE TXN TABLE`은 모두 TRANSACTION을 만듭니다.
Cluster에서는 세 형식이 모두 거부됩니다. LOG가 필요하다면 `CREATE LOG TABLE`을 명시하세요.

## SQL 기능 지원 여부

| 기능 | 지원 여부 | 비고 |
|------|:---------:|------|
| **기본 DML** | | |
| SELECT | O | |
| INSERT | O | |
| UPDATE | O | |
| DELETE | O | |
| INSERT ... ON DUPLICATE KEY UPDATE | O | PRIMARY KEY와 UNIQUE INDEX 충돌 시 기존 행 갱신 |
| **트랜잭션** | | |
| Transaction (COMMIT/ROLLBACK) | O | 같은 연결에서 `BEGIN`, `COMMIT`, `ROLLBACK` |
| TRANSACTION TRUNCATE의 ROLLBACK | 8.7 O / 9.0 X | {{< dbms_version_status "changed" "v9.0.0" >}} 8.7 —  명시적 트랜잭션 안의 전체 행 삭제로 처리 · [9.0](/kr/dbms-v2/tables/transaction/transaction/#ddl90) |
| SQL 저장점 | O | {{< dbms_since "v9.0.0" >}} 명시적 BEGIN 안의 SAVEPOINT, ROLLBACK TO, RELEASE |
| **쿼리 기능** | | |
| Prepared Statement | O | |
| 파라미터 바인딩 | O | |
| JOIN | O | 다른 테이블 유형과 조인 가능 |
| Subquery | O | |
| VIEW | O | |
| **객체** | | |
| SEQUENCE | X | 독립 `CREATE SEQUENCE` 구문은 지원하지 않음. LOOKUP의 SEQUENCE 열 속성과 구분 |
| PRIMARY KEY / UNIQUE INDEX | O | 단일·복합 키. 기본 키는 최대 16열 |
| 보조 INDEX | O | 단일과 복합 BTREE 인덱스 |
| JSON path INDEX | O | `json_column->'$.path'` |
| AUTO_INCREMENT | O | `LONG`/`INT64` 컬럼 단위 PRIMARY KEY |
| ALTER ADD/DROP COLUMN | O | 컬럼 정의에 괄호 사용 |
| ALTER RENAME COLUMN / RENAME TO | O | 컬럼명과 테이블명 변경 |
| ALTER MODIFY COLUMN | X | 미지원 |
| Trigger | X | 미지원 |
| Stored Procedure | X | 미지원 |
| Foreign Key | X | 미지원 |

`NEXTVAL`로 번호를 발급하는 [SEQUENCE 열](/kr/dbms-v2/tables/lookup/sequence-column/)은
LOOKUP 테이블에서 `PROPERTY(SEQUENCE=...)`로 선언합니다. TRANSACTION의
[AUTO_INCREMENT](/kr/dbms-v2/sql/syntax/auto-increment-syntax/)와는 선언 위치와 입력 방법이 다릅니다.

기존 키가 있을 때 값을 갱신하려면 [INSERT ON DUPLICATE KEY UPDATE](/kr/dbms-v2/tables/transaction/insert-on-duplicate-key-update/)를 확인하세요.
`INSERT` 지원 여부와 SDK의 Append 가능 여부는 [언어별 Append 지원표](/kr/dbms-v2/connect/sdk-support-scope/#append-table-type-matrix)에서
따로 확인합니다.

## 트랜잭션과 동시 접근의 경계

{{< dbms_since "v9.0.0" >}}

예를 들어 작업 지시를 변경한 뒤 열을 추가하고 마지막에 `ROLLBACK`을 호출했다고 가정합니다.
열 추가를 실행하면서 앞선 변경이 먼저 커밋되면 작업 지시 변경은 남습니다.
DDL에서 오류가 나도 앞선 변경이 이미 확정됐을 수 있습니다.
[단계별 상태 비교](/kr/dbms-v2/architecture/visibility/)와
[실패 시점별 확인](/kr/dbms-v2/tables/transaction/transaction/#ddl-outcome)을 참고하세요.

명시적 `BEGIN`에서는 첫 TRANSACTION 데이터 접근 시 `REPEATABLE READ`의 읽기 시점을 정합니다.
같은 트랜잭션의 TRANSACTION 테이블은 이 시점을 공유하며 자신의 변경도 조회할 수 있습니다.
저장점까지 롤백해도 읽기 시점은 바뀌지 않습니다.

여러 TRANSACTION 테이블의 변경은 같은 연결에서 하나의 트랜잭션으로 커밋하거나 롤백합니다. 커밋 응답을 받지 못했다면 새 연결에서 업무 키로 결과를 확인한 뒤 재시도하십시오.

LOG·TAG·LOOKUP·VOLATILE과의 혼합 조회는 가능합니다. 다른 테이블 타입의 쓰기는 TRANSACTION 트랜잭션에 함께 묶을 수 없습니다.

[저장점과 트랜잭션](/kr/dbms-v2/tables/transaction/transaction/#transaction-savepoints) · [잠금과 재시도](/kr/dbms-v2/tables/transaction/locking-conflict-timeout/)

## 관련 문서

- [TRANSACTION 테이블 활용](/kr/dbms-v2/tables/transaction/)
- [TRANSACTION DDL과 DML](/kr/dbms-v2/sql/syntax/)
- [SDK 기능 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)
