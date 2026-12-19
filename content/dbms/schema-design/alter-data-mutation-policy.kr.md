---
type: dbms
title: 데이터 보정·삭제와 롤백 정책
weight: 30
toc: true
description: 테이블별 UPDATE·DELETE·TRUNCATE 조건을 대조하고 커밋 시점과 실패 시 복구 범위를 정합니다.
nextstep: schema-design/table-types-patterns-type-anti
aliases:
  - /dbms/data-modeling-table-design/alter-data-mutation-policy/
  - /dbms-9.0/data-modeling-table-design/alter-data-mutation-policy/
---

{{< dbms_since >}}

센서의 잘못된 값을 고칠 때는 **특정 관측의 정정**, **설비 속성의 변경**, **보존 기간이 지난 이력의 삭제**를 구분합니다.
같은 장비의 작업이라도 수정하는 대상과 되돌릴 수 있는 범위는 다릅니다.

> **일괄 삭제 전 확인** · 9.0 Standard에서 TRANSACTION 테이블의 `TRUNCATE`는
> 앞선 DML을 커밋하고 전체 삭제를 확정합니다. 롤백이 필요하면 같은 연결의 명시적 트랜잭션에서
> `DELETE`를 사용한 뒤 [커밋을 일으키는 DDL](/kr/dbms/tables/transaction/transaction/#ddl90)을 실행하기 전에 결과를 확인하세요.

{{< dbms-path "변경 절차" "대상 행 조회" "복구 원본 확인" "변경 범위 결정" "수정·삭제" "행 수와 집계 대조" >}}

## 테이블 타입별 데이터 변경 지원 범위

| 테이블 타입 | UPDATE | DELETE | TRUNCATE |
|------------|--------|--------|----------|
| TAG | Standard의 DATA 보정: 태그 선택 조건과 BASETIME 조건 필요 | `BEFORE`, 태그/축 조건 또는 전체 삭제 | X |
| LOG | X | `BEFORE`, `OLDEST`, `EXCEPT`, 전체 삭제 | O |
| TRANSACTION | O | O | O |
| VOLATILE | 기본 키 조건 | 기본 키 일치 또는 전체 삭제 | X |
| LOOKUP | WHERE 필수, 기본 키 변경 불가 | 일반 조건식 또는 전체 삭제 | X |

LOG 테이블은 적재한 이벤트를 수정하지 않는 구조입니다. 수정이 잦은 상태와 설정 정보는
VOLATILE, LOOKUP 또는 TRANSACTION 테이블에 저장하십시오.

## 변경 단위와 실패 처리

| 작업 | 모델에서 정할 사항 |
|---|---|
| 현재 설정값 갱신 | 키, 허용 값과 동시 변경자 처리 |
| 잘못된 계측값 보정 | 태그와 시간 범위, 보정 사유와 ROLLUP 재계산 |
| LOG 이벤트 정정 | 원본을 남기고 보정 이벤트로 연결할지 결정 |
| 기준 키 교체 | 참조하는 데이터의 전환 순서와 중간 실패 처리 |
| 기간 삭제 | 보관 기준 시각, 삭제 범위와 필요한 백업 |

TRANSACTION의 여러 DML은 명시적 트랜잭션으로 묶을 수 있습니다. LOOKUP과 VOLATILE의
변경과 LOG 및 TAG 입력이 그 트랜잭션에 함께 참여한다고 가정하지 마십시오. 예를 들어
TAG 이력을 저장한 뒤 VOLATILE 캐시 갱신이 실패하면 이력은 남아 있을 수 있습니다.
캐시 재구성이나 재시도 절차가 필요합니다. Append의 트랜잭션 참여는 API와 대상 유형에
따라 다르므로 [SDK 지원 범위](/kr/dbms/connect/sdk-support-scope/)에서 확인합니다.

여러 행을 변경하기 전에는 같은 조건으로 건수와 대표 행을 조회합니다. 이 사전 조회가
행을 잠그거나 이후 변경 범위를 고정하는 것은 아니므로, 동시 입력과 갱신이 있다면 작업
시간대와 대상 범위를 함께 통제합니다. 실행 결과의 영향 행 수와 변경 후 값도 확인합니다.

<a id="policy-update"></a>

## UPDATE 정책

### TRANSACTION, VOLATILE, LOOKUP

- TRANSACTION은 일반 관계형 `UPDATE`와 트랜잭션을 지원합니다.
- VOLATILE은 기본 키 일치 조건으로 대상을 지정합니다. [값 변경 예제](/kr/dbms/tables/volatile/data-input-mutation/#volatile-primary-key-update)에서 새 값을 직접 지정하는 경우와 기존 값을 더하는 경우를 구분하세요.
- LOOKUP은 일반 조건식을 사용할 수 있지만 기본 키 컬럼 자체는 바꿀 수 없습니다.

LOOKUP UPDATE에는 WHERE 조건이 필요합니다. LOOKUP과 VOLATILE의 기본 키를 바꾸려면
삭제와 새 키 입력을 별도 문장으로 처리해야 하므로, 원본 보관과 참조 전환 순서를 먼저
정합니다. 이 두 문장을 묶어 롤백할 필요가 있다면 TRANSACTION 모델을 검토합니다.

LOOKUP의 지원 조건과 표현식은
[LOOKUP 조건부 UPDATE](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)를
참고하십시오.

<a id="policy-update-policy-tag-data-update"></a>
<a id="policy-update-distinction-tag-data-update-metadata"></a>
<a id="policy-update-tag-data-update-where-set-standard-only"></a>

### TAG data UPDATE

TAG의 실제 시계열 데이터와 메타데이터는 서로 다른 구문으로 수정합니다.

| 대상 | 구문 | 핵심 제약 |
|------|------|-----------|
| 시계열 데이터 | `UPDATE tag_table SET ... WHERE ...` | 태그 선택 조건과 BASETIME 조건이 모두 필요 |
| 메타데이터 | `UPDATE tag_table METADATA SET ...` | TAG 메타데이터 전용 구문 사용 |

TAG data UPDATE는 Standard Edition의 논리 TAG 테이블에서 지원합니다. 태그 이름,
BASETIME, 메타데이터 컬럼은 `SET` 대상이 될 수 없습니다. 해당 구간을 이미 집계했다면 원본 보존 여부와
[ROLLUP_REBUILD가 지원하는 계층](/kr/dbms/tables/rollup/rollup-rebuild/)을 확인한 뒤 다시 계산하세요.

TAG DATA의 SET 우변은 기존 행 컬럼을 참조할 수 없습니다. 따라서
`SET value = value + 1`처럼 일괄 가산하는 방식으로 보정하지 않습니다. 계산한 보정값을
상수나 매개변수로 전달하고, 필요한 범위를 한정합니다. 여러 번 보정한 이력을 남겨야 하면
현재 값만 덮어쓰지 말고 변경 전후 값과 사유를 별도 이력으로 저장합니다.

태그 이름과 시간 조건, 값 표현식은 아래 문법에서 확인하세요.

- [TAG data UPDATE](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/)
- [TAG data UPDATE WHERE/SET 제약](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/)
- [TAG 메타데이터](/kr/dbms/tables/tag/tag-metadata/)

LOG 테이블은 `UPDATE`를 지원하지 않습니다.

<a id="policy-delete"></a>

## DELETE 정책

### TRANSACTION, VOLATILE, LOOKUP

- TRANSACTION은 일반 `WHERE` 조건으로 삭제할 수 있습니다.
- VOLATILE은 기본 키 조건으로 삭제하거나 조건 없이 전체 행을 삭제할 수 있습니다.
- LOOKUP은 일반 조건식으로 삭제하거나 `WHERE` 없이 전체 행을 삭제할 수 있습니다.

LOOKUP의 지원 조건은
[LOOKUP 조건부 DELETE](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)를
참고하십시오.

### LOG

LOG는 임의의 일반 `WHERE` 조건 대신 로그 보존형 삭제 구문을 사용합니다.
`OLDEST`, `EXCEPT`, `BEFORE` 또는 전체 삭제 중 목적에 맞는 형식을 선택합니다. 정확한 구문과
실행 예제는 [LOG 데이터 생명주기](/kr/dbms/tables/log/operations-lifecycle/)를 참고하십시오.

<a id="condition-tag-kv-delete-before"></a>

### TAG/KV

TAG/KV는 `BEFORE`로 오래된 데이터를 정리하거나, 태그 이름과 축 조건을 사용해 대상을
지정합니다. `BEFORE` 시각은 현재보다 과거여야 합니다. 실행 구문은
[TAG 데이터 정리](/kr/dbms/tables/tag/operations-lifecycle/)를 참고하십시오.

수동 보존 삭제를 반복해야 한다면
[Retention Policy](/kr/dbms/operations/admin/policy-data-retention/)를
사용하십시오.

<a id="delete-tag-metadata"></a>
<a id="policy-delete-delete-tag-metadata"></a>

### TAG 메타데이터

TAG 메타데이터는 `DELETE FROM table_name METADATA` 형식으로 삭제합니다. 대상 중 실제
데이터가 있는 태그가 하나라도 있으면 문장 전체가 실패합니다.

상세 조건은 [TAG 메타데이터](/kr/dbms/tables/tag/tag-metadata/)를 참고하십시오.

<a id="policy-truncate"></a>

## TRUNCATE 정책

{{< dbms_version_status "changed" "v9.0.0" >}}

TRANSACTION에서 **행 두 건을 삭제한 뒤 취소**하는 경우를 생각해 보세요.
8.7에서는 트랜잭션 안에서 `TRUNCATE`를 실행한 직후 0건, `ROLLBACK` 뒤 2건입니다.
9.0에서 같은 절차를 실행하면 두 번 다 0건입니다. [DELETE와 TRUNCATE 비교 실습](/kr/dbms/tables/transaction/transaction/#ddl-lab)과
[버전 이전 안내](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)에서 확인하세요.

`TRUNCATE TABLE`은 LOG와 TRANSACTION에서만 지원합니다. 스키마와 인덱스 정의는
유지하고 모든 행을 제거합니다.

| 항목 | TRUNCATE | DELETE |
|------|----------|--------|
| 대상 | 테이블 전체 | 타입에 따라 전체 또는 조건 지정 |
| `WHERE` | 불가 | 지원 범위 안에서 가능 |
| TRANSACTION 롤백 · 8.7 | 가능 | 가능 |
| TRANSACTION 롤백 · 9.0 | 불가. 삭제 확정 | 커밋 전까지 가능 |

삭제 전 백업과 재입력 경로를 확인하십시오. TAG는 지원되는 `BEFORE` 또는 태그/축 조건을,
VOLATILE과 LOOKUP의 전체 삭제는 조건 없는 `DELETE`를 사용합니다.

LOG에서 삭제한 원본은 TRANSACTION의 `ROLLBACK`으로 되살릴 수 없습니다. 이미 확정한 변경은
이후 ROLLBACK으로 되돌릴 수 없습니다. 또한 삭제와 물리 디스크 공간 반환은 같은 시점의
작업이라고 가정하지 말고 저장 사용량과 해당 테이블의 정리 상태를 확인합니다.
