---
type: dbms-v2
title: LOOKUP의 JSON 조회·변경 범위
weight: 50
toc: true
original: /kr/dbms/reference/support-scope-constraints/lookup-sql-json/
description: 기준 정보에 담긴 속성을 읽고 변경할 때 경로 추출과 행 선택 규칙을 구분합니다.
---

{{< dbms_since >}}

온도계의 식별자 `sensor_id`로 행을 찾고 장치마다 다른 경보 설정을 `config JSON`에
저장한다고 가정합니다. **행을 고르는 키**와 **문서 안에서 값을 찾는 경로**는 역할이 다릅니다.

| 확인할 항목 | 선택 |
|---|---|
| 온도계 TEMP-01 한 대의 설정 | 일반 열 `sensor_id`를 기본 키로 사용 |
| 설정 안의 경보 단계가 3 이상 | `JSON_EXTRACT_INTEGER(config, '$.level') >= 3`으로 숫자 비교 |
| 같은 경보 단계의 장치를 자주 검색 | 단계 값을 별도 숫자 열로 분리하고 [일반 인덱스](/kr/dbms-v2/tables/lookup/json-column-query/#lookup-json-design-criteria) 검토 |
| 여러 설정을 바꾸다가 모두 취소할 수 있어야 함 | [TRANSACTION 테이블](/kr/dbms-v2/reference/support-scope-constraints/rdb/) 검토 |

[LOOKUP JSON 실습](/kr/dbms-v2/tables/lookup/json-column-query/)에서 `TEMP-01`의
단계는 3이고 상한은 90.0입니다. 문서에서 값을 꺼낼 수 있어도 그 경로 자체를 기본 키나
경로별 인덱스로 지정할 수는 없습니다.

## 지원 현황

| 기능 | 지원 | 비고 |
|------|:---:|------|
| **기본 CRUD** | | |
| INSERT | O | 일반 INSERT 사용 |
| SELECT | O | 기본 키(PK) 조건과 일반 검색 조건 모두 사용 가능 |
| UPDATE (PK 조건) | O | 기본 키로 대상 행을 직접 찾음 |
| DELETE (PK 조건) | O | 기본 키로 대상 행을 직접 찾음 |
| UPDATE (일반 검색 조건) | O | 8.7부터. 조건에 맞는 기본 키를 모아 모든 대상 행 갱신 |
| DELETE (일반 검색 조건) | O | 8.7부터. 조건에 맞는 기본 키를 모아 모든 대상 행 삭제 |
| **JSON 기능** | | |
| JSON 타입 컬럼 | O | 일반 컬럼으로 생성, 저장, 조회, 갱신 가능 |
| JSON path query (`$.key`) | O | `->`, `JSON_EXTRACT_*`, `JSON_TYPEOF`, `JSON_IS_VALID` 사용 가능 |
| JSON PK | X | JSON 컬럼은 primary key로 선언할 수 없음 |
| JSON path index | X | 별도 JSON path index는 지원하지 않음 |
| **기타** | | |
| 명시적 트랜잭션 (`BEGIN`/`COMMIT`/`ROLLBACK`) | X | 각 DML은 개별 문장 단위로 반영되며 여러 문장을 함께 롤백할 수 없음 |
| Prepared Statement | O | 기본 키 조건과 일반 검색 조건에서 매개변수 바인딩 지원 |
| Append API | △ | SDK의 LOOKUP 지원과 [중복 키 처리 설정](/kr/dbms-v2/tables/lookup/data-input-mutation/#중복-키-처리)을 따름 |


## 경로가 없을 때와 값이 비었을 때

같은 장치의 설정에서 경보 단계가 보이지 않는다면 먼저 `config IS NULL`을 확인합니다.
문서가 있을 때 `JSON_TYPEOF(config, '$.level')`의 결과로 단계를 구분하세요.

| 설정 | 해석 | 확인 결과 |
|---|---|---|
| SQL NULL | 설정 문서 자체가 없음 | `config IS NULL`이 참 |
| `{"unit":"celsius"}` | 문서에 level 경로가 없음 | 문자열 `None` |
| `{"level":null}` | 경로는 있고 값은 JSON null | 문자열 `Null` |

실제 단계를 0으로 지정한 경우에는 숫자 0을 읽을 수 있습니다.
누락된 설정에 기본값을 대입하기 전에 [JSON 경로와 연산자](/kr/dbms-v2/sql/functions/operators-json/)의
반환 규칙을 확인하세요.

<a id="정본"></a>

## 값을 바꾸기 전 확인

`UPDATE`에는 `WHERE`가 필요하고, `DELETE`에서 `WHERE`를 생략하면 전부 삭제됩니다.
일반 조건은 여러 장치에 적용될 수 있습니다. [같은 조건으로 건수 확인](/kr/dbms-v2/tables/lookup/predicate-update-delete/) 후
변경하고 대상 키와 변경값을 다시 조회하세요. 문법은 [DML](/kr/dbms-v2/sql/syntax/dml-syntax/)을 참고하세요.
