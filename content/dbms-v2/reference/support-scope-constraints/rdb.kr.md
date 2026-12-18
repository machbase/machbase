---
type: dbms-v2
title: TRANSACTION 기능 지원표
weight: 30
toc: true
original: /kr/dbms/reference/support-scope-constraints/rdb/
description: 업무 변경을 한 번에 확정하기 전 사용 중인 클라이언트의 트랜잭션 경계를 확인합니다.
---

9.0에서 대상 DDL을 섞으면 선행 변경이 먼저 확정될 수 있습니다.
[단계별 상태 비교](/kr/dbms-v2/architecture/visibility/)에서 같은 연결의 ROLLBACK이 어떤 행에 영향을 주는지 확인합니다.

{{< dbms_since "v8.7.0" >}}

Machbase TRANSACTION 테이블은 트랜잭션이 필요한 일반 관계형 데이터를 저장합니다. Machbase SQL과
JDBC/ODBC 등 지원 드라이버를 통해 접근합니다.

> **주의**: TRANSACTION 테이블은 **Standard Edition에서만 지원**됩니다. Cluster Edition에서는 TRANSACTION 테이블을 생성하거나 사용할 수 없습니다.

무수식 `CREATE TABLE`, `CREATE TRANSACTION TABLE`, `CREATE TXN TABLE`은 모두 TRANSACTION
테이블을 생성합니다. 따라서 Cluster Edition에서는 세 문법이 모두 거부됩니다. Cluster
Edition에서 LOG 테이블을 만들 때는 `CREATE LOG TABLE`을 사용합니다.

## SQL 기능 지원 여부

| 기능 | 지원 여부 | 비고 |
|------|:---------:|------|
| **기본 DML** | | |
| SELECT | O | |
| INSERT | O | |
| UPDATE | O | |
| DELETE | O | |
| INSERT ... ON DUPLICATE KEY UPDATE | O | PRIMARY KEY와 UNIQUE INDEX 충돌 시 기존 row 갱신 |
| **트랜잭션** | | |
| Transaction (COMMIT/ROLLBACK) | O | plain `BEGIN`, `COMMIT`, `ROLLBACK` |
| TRANSACTION TRUNCATE의 ROLLBACK | 8.7 O / 9.0 X | {{< dbms_version_status "changed" "v9.0.0" >}} 8.7 —  명시적 트랜잭션 안의 전체 행 삭제로 처리 · [9.0](/kr/dbms-v2/tables/transaction/transaction/#ddl90) |
| SQL 저장점 | O | 명시적 BEGIN 안의 SAVEPOINT, ROLLBACK TO, RELEASE |
| **쿼리 기능** | | |
| Prepared Statement | O | |
| 파라미터 바인딩 | O | |
| JOIN | O | 다른 테이블 유형과 조인 가능 |
| Subquery | O | |
| VIEW | O | |
| **객체** | | |
| SEQUENCE | O | `CREATE SEQUENCE` |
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

`AUTO_INCREMENT` 사용법은 [AUTO_INCREMENT](/kr/dbms-v2/sql/syntax/auto-increment-syntax/), upsert는
[INSERT ON DUPLICATE KEY UPDATE](/kr/dbms-v2/tables/transaction/insert-on-duplicate-key-update/)를
참고하십시오. Append는 client별 경로가 다르므로
[SDK Append matrix](/kr/dbms-v2/connect/sdk-support-scope/#append-table-type-matrix)를
정본으로 사용합니다.


## 트랜잭션과 동시 접근의 경계

명시적 `BEGIN`에서는 첫 데이터 접근 시점에 `REPEATABLE READ` 스냅샷을 고정합니다. 같은 트랜잭션의 TRANSACTION 테이블은 읽기 시점을 공유하며 자신의 변경도 조회할 수 있습니다. 저장점까지 롤백해도 읽기 시점은 바뀌지 않습니다.

여러 TRANSACTION 테이블의 변경은 같은 연결에서 하나의 트랜잭션으로 커밋하거나 롤백합니다. 커밋 응답을 받지 못했다면 새 연결에서 업무 키로 결과를 확인한 뒤 재시도하십시오.

LOG·TAG·LOOKUP·VOLATILE과의 혼합 조회는 가능합니다. 다른 테이블 타입의 쓰기는 TRANSACTION 트랜잭션에 함께 묶을 수 없습니다.

[저장점과 트랜잭션](/kr/dbms-v2/tables/transaction/transaction/#transaction-savepoints) · [잠금과 재시도](/kr/dbms-v2/tables/transaction/locking-conflict-timeout/)

## 관련 문서

- [TRANSACTION 테이블 활용](/kr/dbms-v2/tables/transaction/)
- [TRANSACTION DDL과 DML](/kr/dbms-v2/sql/syntax/)
- [SDK 기능 지원 범위](/kr/dbms-v2/connect/sdk-support-scope/)
