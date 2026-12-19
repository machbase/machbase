---
type: dbms
title: "LOOKUP · 조건에 맞는 행 수정"
weight: 30
toc: true
description: "현장별 장치 상태 변경, 기존 값에 점수 더하기, JSON 속성 변경에 필요한 WHERE와 SET을 조합합니다."
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/lookup-predicate-update-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/lookup-predicate-update-syntax/
---

{{< dbms_since "v8.7.0" >}}

같은 현장의 장치 상태를 한꺼번에 바꿀 수 있습니다. `WHERE`에 기본 키를 지정하면
한 행을 선택하고, 일반 조건식을 쓰면 일치하는 모든 행을 바꿉니다.

<a id="syntax"></a>

## 문법

```text
UPDATE table_name
   SET column_name = expression [, column_name = expression ...]
 WHERE predicate;
```

LOOKUP의 `UPDATE`에는 `WHERE`가 필요합니다. 생략하면 `ERR-02190` 오류가 발생합니다.
이 오류가 나면 조건 누락과 테이블 유형을 먼저 확인하세요. 8.7.0부터 LOOKUP은
기본 키 이외의 열에도 조건을 걸 수 있습니다.

## 지원하는 조건 예

아래 `device_lookup`에는 현장과 상태, 점수, 메모, JSON 속성이 있다고 가정합니다.
첫 예제는 서울의 대기 장치에만 적용됩니다. 다른 현장의 대기 장치와 서울의 가동 장치는 남겨 둡니다.

```sql
-- 일반 컬럼 조건
UPDATE device_lookup
SET status = 'ACTIVE'
WHERE site = 'SEOUL' AND status = 'READY';

-- 범위와 문자열 조건
UPDATE device_lookup
SET score = score + 10
WHERE score BETWEEN 10 AND 80
  AND note LIKE 'sensor-%';

-- JSON path 조건
UPDATE device_lookup
SET meta = JSON_SET(meta, '$.state', 'active')
WHERE meta->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(meta, '$.level') >= 3;
```

`SET` 오른쪽에서 현재 행의 값을 참조할 수 있습니다. 아래 예제는 A와 B 그룹의
기존 점수에 1씩 더합니다. 같은 작업을 한 번 더 실행하면 다시 1이 더해지므로,
통신이 끊기면 저장된 점수부터 확인한 뒤 재시도하세요.

```sql
UPDATE device_lookup
SET score = score + 1
WHERE group_name IN ('A', 'B');
```

## 지원 조건 범위

| 조건 | 지원 |
|------|:---:|
| `pk_col = value` | O |
| `non_pk_col = value` | O |
| `<`, `<=`, `>`, `>=`, `<>` | O |
| `BETWEEN` | O |
| `IN`, `NOT IN` | O |
| `LIKE`, `NOT LIKE` | O |
| `AND`, `OR`, `NOT` | O |
| `IS NULL`, `IS NOT NULL` | O |
| `TO_DATE(...)` 날짜 조건 | O |
| JSON `->`, `JSON_EXTRACT_*`, `JSON_IS_VALID` | O |

## 제약

- 기본 키는 `SET`에서 변경할 수 없습니다.
- 조건에 맞는 행이 여러 개이면 모두 갱신됩니다. 실행 전에 같은 조건으로 행 수와 값을 확인합니다.
- JSON path 문자열은 작은따옴표(`'$.key'`)로 작성합니다. 큰따옴표는 SQL 식별자로 해석됩니다.
- 숫자 JSON 값을 비교할 때는 `JSON_EXTRACT_INTEGER`, `JSON_EXTRACT_DOUBLE` 같은 타입별 함수를 권장합니다.

## 관련 문서

- [테이블 생성부터 조건별 변경 결과까지](/kr/dbms/tables/lookup/predicate-update-delete/)
- [LOOKUP 조건별 DELETE](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)
- [LOOKUP SQL/JSON 지원표](/kr/dbms/reference/support-scope-constraints/lookup-sql-json/)
