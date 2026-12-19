---
type: dbms
title: "LOOKUP · 조건에 맞는 행 삭제"
weight: 40
toc: true
description: "장치 상태, 갱신 날짜, JSON 속성을 조건으로 삭제 대상을 먼저 세고 결과를 확인합니다."
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/
---

{{< dbms_since "v8.7.0" >}}

등록이 만료된 장치만 정리할 때는 `WHERE status = 'EXPIRED'`를 사용합니다.
기본 키를 모르는 경우에도 일반 열이나 JSON 값을 비교할 수 있습니다.
조건에 맞는 모든 행이 한 번에 삭제됩니다.

<a id="syntax"></a>

## 문법

```text
DELETE FROM table_name [ WHERE predicate ];
```

> **전체 삭제 주의** `WHERE`를 빼면 모든 행이 사라집니다.
> LOOKUP에는 TRANSACTION 테이블의 `ROLLBACK`을 적용할 수 없습니다.
> 복구할 수 있는 사본과 [삭제 전 건수](#운영-주의사항)를 먼저 확인하세요.

## 지원하는 조건 예

`device_lookup`에 문자열 상태, 갱신 시각, 점수, JSON 속성 열이 있다고 가정합니다.
각 예제는 별개입니다. 두 번째 예제는 `OR`를 사용하므로 날짜와 점수 중 한 조건만 맞아도 삭제합니다.

```sql
-- 일반 컬럼 조건
DELETE FROM device_lookup
WHERE status = 'EXPIRED';

-- 날짜와 범위 조건
DELETE FROM device_lookup
WHERE updated_at < TO_DATE('2026-01-01 00:00:00')
   OR score < 10;

-- JSON path 조건
DELETE FROM device_lookup
WHERE meta->'$.region' = 'kr'
  AND JSON_EXTRACT_INTEGER(meta, '$.level') < 2;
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
| WHERE 절 없는 전체 삭제 | O |

## 운영 주의사항

1. `device_lookup`의 `EXPIRED` 행 수가 폐기 대상과 일치하는지 확인합니다.

```sql
SELECT COUNT(*)
FROM device_lookup
WHERE status = 'EXPIRED';
```

2. 예상보다 많거나 0건이면 조건을 다시 확인합니다. 범위가 맞을 때만 별도로 실행합니다.

```sql
DELETE FROM device_lookup
WHERE status = 'EXPIRED';
```

3. 첫 번째 조회를 반복합니다. 동시 변경이 없다면 삭제된 행 수는 처음 센 값과 같고
   남은 대상은 0건입니다. 차이가 나면 다른 앱이 상태를 바꾸거나 새로 등록했는지 확인합니다.

[테이블 생성부터 조건별 변경과 삭제까지](/kr/dbms/tables/lookup/predicate-update-delete/)를
순서대로 실습할 수 있습니다.

## 관련 문서

- [LOOKUP 조건별 UPDATE](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/)
- [LOOKUP SQL/JSON 지원표](/kr/dbms/reference/support-scope-constraints/lookup-sql-json/)
