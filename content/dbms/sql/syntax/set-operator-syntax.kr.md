---
type: dbms
title: "UNION ALL · 조회 결과 이어 붙이기"
weight: 60
toc: true
description: 여러 SELECT 결과를 합친 뒤 전체를 정렬하고 반환할 행 수를 제한합니다.
aliases:
  - /dbms/reference/sql/syntax/set-operator-syntax/
  - /dbms-9.0/reference/sql/syntax/set-operator-syntax/
---

{{< dbms_since "v8.5.0" >}}

여러 설비에서 같은 형식으로 들어온 행을 하나의 목록으로 만들 때 `UNION ALL`을 사용합니다.
두 결과를 **열의 위치 순서대로 아래에 이어 붙이고 중복 행도 그대로** 둡니다.
설비 번호를 기준으로 두 테이블의 다른 열을 옆에 붙일 때는
[JOIN](/kr/dbms/sql/syntax/select-syntax/)을 사용하세요.

일반 SELECT는 `UNION ALL`을 지원합니다. `UNION`, `INTERSECT`, `EXCEPT`를 쓸 수 없습니다.
[재귀 CTE](/kr/dbms/sql/syntax/cte-syntax/#재귀-cte)의 초기항과 재귀항을 연결할 때는
`UNION`과 `UNION ALL`을 모두 사용할 수 있습니다.

## UNION ALL

{{< sql_syntax name="union-all" >}}

두 쿼리의 결과를 중복 제거 없이 합칩니다.

```text
select_stmt UNION ALL select_stmt
```

```sql
SELECT i1, i2 FROM table_1
UNION ALL
SELECT c1, c2 FROM table_2;
```

### 같은 값이 들어온 두 행

{{< dbms_version_status "changed" "v9.0.0" >}}

9.0에서는 `FROM`을 생략한 리터럴 조회도 결합할 수 있습니다.
기존 버전에서는 각 SELECT에 입력 테이블을 지정하세요.

```sql
SELECT 1 AS n UNION ALL SELECT 1 AS n;

SELECT DISTINCT n
FROM (SELECT 1 AS n UNION ALL SELECT 1 AS n);
```

첫 쿼리는 1을 두 행으로, 두 번째는 중복을 제거해 한 행으로 반환합니다.
두 번째처럼 여러 열을 선택하면 `DISTINCT`는 선택한 열의 조합 전체를 비교합니다.

## 사용 조건

두 `SELECT` 문은 다음 조건을 모두 만족해야 합니다.

1. **컬럼 수가 동일**해야 합니다.
2. **컬럼 타입이 같거나 호환 가능**해야 합니다.

조건 중 하나라도 불일치하면 오류가 반환됩니다.

### 타입 호환 규칙

| 조합 | 호환 여부 | 결과 타입 |
|------|-----------|-----------|
| 부호 있는 정수 ↔ 부호 없는 정수 | X | 오류 |
| 정수 ↔ 실수 | O | 실수 타입 |
| 문자 타입 (다른 길이) | O | 문자 타입 |
| IPv6 ↔ IPv4 | X | 오류 |

- 결과 컬럼명은 좌측 쿼리의 컬럼명을 따릅니다.

## 예시

```sql
-- 두 테이블의 데이터를 합치기
SELECT id, name FROM active_devices
UNION ALL
SELECT id, name FROM inactive_devices;

-- 서로 다른 기간의 통계를 합치기
SELECT 'Q1' AS quarter, SUM(value) AS total FROM sales WHERE month BETWEEN 1 AND 3
UNION ALL
SELECT 'Q2' AS quarter, SUM(value) AS total FROM sales WHERE month BETWEEN 4 AND 6;

-- 세 쿼리 결합
SELECT name, time, value FROM sensor_a WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD')
UNION ALL
SELECT name, time, value FROM sensor_b WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD')
UNION ALL
SELECT name, time, value FROM sensor_c WHERE time > TO_DATE('2024-01-01', 'YYYY-MM-DD');
```

### 전체에서 상위 두 행 선택 {#union-tail}

{{< dbms-path "전체 결과에서 두 행 선택" "세 입력 30, 10, 20" "UNION ALL" "내림차순 30, 20, 10" "LIMIT 2 → 30, 20" >}}

9.0 Standard에서는 마지막 `ORDER BY`와 일반 `LIMIT`이 합친 결과 전체에 적용됩니다. 정렬할 때 첫 SELECT의 열 이름 또는 열 번호를 사용합니다.

```sql
SELECT 30 AS V
UNION ALL SELECT 10 AS V
UNION ALL SELECT 20 AS V
ORDER BY V DESC LIMIT 2;
```

세 행을 합쳐 내림차순으로 정렬한 뒤 30과 20을 반환합니다. [출처 추적을 함께 쓰는 경우의 제한](/kr/dbms/sql/syntax/source-provenance-syntax/#union-provenance)도 확인하세요.

## 주의사항

- `UNION ALL`은 중복 행을 제거하지 않습니다. 중복 제거가 필요하면 `UNION ALL` 결과를 서브쿼리로 감싸고 `DISTINCT`나 `GROUP BY`를 적용합니다.
- 9.0에서 `FROM` 없는 각 조회는 조건을 적용하기 전 한 행으로 시작합니다. [행 수 계산](/kr/dbms/sql/syntax/select-syntax/#from-절-없는-select)을 참고하세요.
- 두 결과의 이름이 달라도 위치가 같으면 같은 열에 들어갑니다. 이름을 쓰는 바깥 쿼리에서는 왼쪽 SELECT의 열 이름을 사용하세요.
- `ORDER BY`가 없으면 행 순서를 보장하지 않습니다. 이전 버전에서도 전체를 정렬하려면 아래처럼 바깥 쿼리를 사용할 수 있습니다.

```sql
-- 정렬이 필요한 경우
SELECT * FROM (
    SELECT id, name, time FROM log_a
    UNION ALL
    SELECT id, name, time FROM log_b
) ORDER BY time DESC;
```

## 관련 문서

- [SELECT syntax](/kr/dbms/sql/syntax/select-syntax/) — SELECT 기본 문법
- [WITH / CTE syntax](/kr/dbms/sql/syntax/cte-syntax/) — CTE에서 UNION ALL 사용
- [VIEW syntax](/kr/dbms/sql/syntax/view-syntax/) — UNION ALL을 포함한 VIEW 생성
