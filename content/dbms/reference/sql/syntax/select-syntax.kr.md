---
type: docs
title: 'SELECT'
weight: 10
toc: true
aliases:
  - /dbms-9.0/reference/sql/syntax/select-syntax/
---

{{< dbms_since >}}

`SELECT`는 Machbase의 다양한 테이블에서 데이터를 조회, 필터링, 집계하는 구문입니다.

## SELECT 전체 문법

```sql
query_stmt ::=
    [ with_clause ]
    select_stmt

select_stmt ::=
    'SELECT' [ hint_clause ] target_list
    [ 'FROM' table_reference_list ]
    [ 'WHERE' condition_expr ]
    [ 'LATEST ON' timestamp_column 'PARTITION BY' key_list [ tie_clause ] ]
    [ sample_clause ]
    [ 'GROUP BY' expr_list ]
    [ 'HAVING' condition_expr ]
    [ subsample_clause ]
    [ 'WITH PROVENANCE' [ 'AS' alias ] ]
    [ 'ORDER BY' sort_key [ ',' sort_key ]* ]
    [ 'SERIES BY' condition_expr ]
    [ page_clause ]
    [ 'DURATION' duration_expr ]

sort_key ::= expr [ 'ASC' | 'DESC' ] [ 'NULLS FIRST' | 'NULLS LAST' ]
page_clause ::= 'LIMIT' [ offset ',' ] row_count
              | 'LIMIT' ( row_count | 'ALL' ) [ 'OFFSET' offset ]
              | 'OFFSET' offset [ 'ROW' | 'ROWS' ] [ fetch_clause ]
              | fetch_clause [ 'OFFSET' offset [ 'ROW' | 'ROWS' ] ]
fetch_clause ::= 'FETCH' ( 'FIRST' | 'NEXT' ) [ row_count ] ( 'ROW' | 'ROWS' ) 'ONLY'

-- 집합 연산자
select_stmt 'UNION ALL' select_stmt
```

`DURATION`은 이 전체 문법에서 마지막에 작성합니다.
위 문법에 나열된 순서는 SQL 절의 작성 순서이며, 내부 실행 순서를 의미하지 않습니다.

`with_clause`는 Standard Edition에서 비재귀 CTE를 선언합니다. 전체 문법과 제한은
[WITH / CTE syntax](../cte-syntax/)를 참고하십시오.

### 시계열 조회 절

Standard Edition에서 SAMPLE BY는 LATEST 뒤, GROUP BY 앞에 작성합니다.
SUBSAMPLE은 HAVING 뒤, WITH PROVENANCE는 최종 ORDER BY 앞에 작성합니다.
시간 JOIN과 입력의 TIMESTAMP 및 WITH SOURCE는 FROM 안에서 선언합니다.
각 절의 전체 BNF와 인자 제약은 아래 레퍼런스에서 확인합니다.

| 구문 | 문법 레퍼런스 |
|---|---|
| 시간축, 시간 JOIN, TIE | [TIMESTAMP와 시계열 JOIN](../time-series-join-syntax/) |
| 그룹별 최신 행 | [LATEST ON](../latest-on-syntax/) |
| 버킷, 채움, 시간대, 기대 키 | [SAMPLE BY / FILL](../sample-fill-syntax/) |
| 원본 행 선택 | [SUBSAMPLE](../subsample-syntax/) |
| 집계 윈도 프레임 | [OVER / ROWS](../window-function-over-syntax/#rows-bnf) |
| 원본 선언과 근거 JSON | [WITH SOURCE / WITH PROVENANCE](../source-provenance-syntax/) |

### 대상 목록 (target_list)

```sql
target_list ::=
    '*'
  | target_expr ( ',' target_expr )*

target_expr ::=
    column_name [ 'AS' alias ]
  | expr [ 'AS' alias ]
  | '(' subquery ')' [ 'AS' alias ]
```

### FROM 절

```sql
table_reference_list ::=
    table_reference ( ',' table_reference )*

table_reference ::=
    table_name [ alias ]
  | '(' subquery ')' [ alias ]
  | table_name [ alias ] join_clause
  | view_name [ alias ]

join_clause ::=
    [ 'INNER' | 'LEFT' [ 'OUTER' ] | 'RIGHT' [ 'OUTER' ] ] 'JOIN' table_reference 'ON' condition_expr
  | 'CROSS JOIN' table_reference
  | time_series_join_clause
```

시간 연산 입력에는 alias 뒤 TIMESTAMP와 WITH SOURCE를 선언할 수 있습니다.
time_series_join_clause의 전체 문법은 [시계열 JOIN](../time-series-join-syntax/)을 따릅니다.

---

## FROM 절 없는 SELECT

테이블 조회 없이 상수, 산술식, 단순 함수 결과를 1행으로 반환합니다.

```sql
SELECT 1;
SELECT 'alive';
SELECT 1 + 2;
SELECT ABS(-7);
SELECT SYSDATE;
```

---

### 조건에 따라 행 수 확인하기

조건식, 날짜·기간, 정렬과 페이징은 Standard와 Cluster에서 지원합니다. 아래 EXISTS 예제는 Standard 기준입니다.

{{< dbms_since "v9.0.0" >}}

FROM을 생략하면 한 행에서 시작합니다. FALSE와 NULL은 그 행을 제외합니다. LIMIT 0과 OFFSET 1도 결과를 비웁니다.

```sql
SELECT 1 AS n;
SELECT 1 AS n WHERE TRUE;
SELECT 1 AS n WHERE FALSE;
SELECT 1 AS n WHERE NULL;
SELECT 1 AS n LIMIT 0;
SELECT 1 AS n OFFSET 1;
SELECT 1 AS n WHERE TRUE OFFSET 0 ROWS FETCH NEXT ROW ONLY;
```

입력 행이 없어도 그룹 없는 집계는 한 행을 만듭니다. 첫 조회의 COUNT는 0, SUM은 NULL입니다. 결과 자체를 제외하려면 HAVING 또는 LIMIT을 적용합니다.

```sql
SELECT COUNT(*) AS n, SUM(1) AS s WHERE FALSE;
SELECT COUNT(*) AS n WHERE FALSE LIMIT 0;
SELECT COUNT(*) AS n HAVING COUNT(*) = 1;
SELECT 1 AS n HAVING FALSE;
```

스칼라 하위 질의가 0행이면 값은 NULL입니다. 두 번째 조회는 false와 true, 마지막 두 조회는 각각 2를 반환합니다.

```sql
SELECT (SELECT 2 WHERE TRUE) AS v,
       (SELECT 3 WHERE FALSE) AS n;
SELECT EXISTS(SELECT 1 WHERE FALSE) AS a,
       NOT EXISTS(SELECT 1 OFFSET 1) AS b;
SELECT 1 AS i WHERE FALSE UNION ALL SELECT 2 AS i;
SELECT 1 AS i UNION ALL SELECT 2 AS i OFFSET 1 ROWS;
```

## WHERE 절

윈도 함수는 같은 SELECT의 `WHERE`를 통과한 행을 대상으로 계산합니다. 이전 행까지 포함한 누적합이나 전체 개수를 유지하려면 인라인 뷰에서 집계한 뒤 바깥
SELECT에서 표시할 행을 고르세요. [집계 범위와 표시 범위](../../../../time-series-sql/rows/#filter-scope)

```sql
condition_expr ::=
    expr comparison_op expr
  | expr [ 'NOT' ] 'BETWEEN' expr 'AND' expr
  | column_name [ 'NOT' ] 'IN' '(' value_list | subquery ')'
  | column_name 'RANGE' duration_spec
  | column_name [ 'NOT' ] 'SEARCH' string_literal
  | column_name 'ESEARCH' pattern_literal
  | column_name [ 'NOT' ] 'REGEXP' pattern_literal
  | expr 'IS' [ 'NOT' ] 'NULL'
  | condition_expr ( 'AND' | 'OR' ) condition_expr
  | 'NOT' condition_expr
  | '(' condition_expr ')'
  | '(' subquery ')'
```

### 주요 WHERE 연산자

| 연산자 | 설명 |
|--------|------|
| `=`, `<>`, `<`, `<=`, `>`, `>=` | 비교 연산자 |
| `BETWEEN value1 AND value2` | 범위 조건 |
| `IN (value_list)` | 값 목록 조건 |
| `IN (subquery)` | 서브쿼리 IN |
| `RANGE n unit` | 현재 시각 기준 시간 범위 조건 |
| `SEARCH 'keyword'` | 키워드 인덱스 기반 텍스트 검색 |
| `ESEARCH 'pattern%'` | 확장 텍스트 검색 (% 와일드카드) |
| `REGEXP 'pattern'` | 정규 표현식 검색 (인덱스 미사용) |
| `IS NULL` / `IS NOT NULL` | NULL 조건 |

```sql
-- BETWEEN
SELECT * FROM sensor_log WHERE value BETWEEN 10.0 AND 20.0;

-- IN
SELECT * FROM sensor_log WHERE status IN ('OK', 'WARN');

-- RANGE (현재 시각 기준 최근 1시간)
SELECT * FROM sensor_log WHERE _arrival_time RANGE 1 HOUR;

-- SEARCH (키워드 인덱스 사용)
SELECT * FROM log_table WHERE message SEARCH 'error';

-- ESEARCH (와일드카드 패턴)
SELECT * FROM log_table WHERE message ESEARCH 'timeout%';

-- REGEXP (정규식)
SELECT * FROM log_table WHERE message REGEXP 'error[0-9]+';
```

---

## GROUP BY / HAVING

```sql
'GROUP BY' expr_list [ 'HAVING' condition_expr ]
```

```sql
SELECT name, AVG(value), MAX(value), COUNT(*)
  FROM sensor_log
 GROUP BY name
HAVING AVG(value) > 50.0;
```

---

## ORDER BY

```sql
'ORDER BY' sort_key [ ',' sort_key ]*
```

```sql
SELECT name, value FROM sensor_log ORDER BY value DESC;
SELECT name, value FROM sensor_log ORDER BY name ASC, value DESC;
```

Machbase 9.0 Standard Edition에서 `LAG(id, 1) OVER (PARTITION BY topic ORDER BY id)`는 TEXT 토픽별로 ID 순서에
따라 이전 값을 구합니다. SELECT 끝의 `ORDER BY topic, id`는 조회한 결과를 정렬합니다. 윈도 안에서 `ORDER BY topic`처럼 TEXT를 정렬 키로
지정하면 `ERR-02353`이 발생합니다. [TEXT로 파티션 나누기](../window-function-over-syntax/#text-partition)

---

### NULL 위치와 여러 정렬 키 {#order90}

{{< dbms_since "v9.0.0" >}}

다음 LOOKUP 테이블은 페이징과 윈도 함수 실습에서도 사용합니다. 같은 이름이 없는지 확인하고 문장별로 실행하세요.

```sql
CREATE LOOKUP TABLE MB90_Q45S (
    id INTEGER PRIMARY KEY, v INTEGER, s VARCHAR(24)
);
INSERT INTO MB90_Q45S VALUES (1, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (2, 30, 'c');
INSERT INTO MB90_Q45S VALUES (3, 10, 'a');
INSERT INTO MB90_Q45S VALUES (4, NULL, NULL);
INSERT INTO MB90_Q45S VALUES (5, 20, 'b');
```

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS FIRST, id;
SELECT id, v FROM MB90_Q45S ORDER BY v DESC NULLS LAST, id;
```

| ORDER BY v | id |
|---|---|
| ASC NULLS FIRST | 1, 4, 3, 5, 2 |
| ASC NULLS LAST | 3, 5, 2, 1, 4 |
| DESC NULLS FIRST | 1, 4, 2, 5, 3 |
| DESC NULLS LAST | 2, 5, 3, 1, 4 |

생략하면 오름차순에서 NULL이 먼저, 내림차순에서 마지막입니다. 각 키에 따로 지정합니다. 끝에 고유한 id를 두면 같은 값끼리도 순서가 일정합니다.

```sql
SELECT id, v, s FROM MB90_Q45S
ORDER BY v DESC NULLS LAST, s ASC NULLS FIRST, id;
SELECT id FROM MB90_Q45S ORDER BY v, id;
SELECT id FROM MB90_Q45S ORDER BY v DESC, id;
```

## LIMIT

```sql
'LIMIT' [ offset ',' ] row_count
```

```sql
-- 처음 10건만 조회
SELECT * FROM sensor_log LIMIT 10;

-- 11번째부터 10건 조회
SELECT * FROM sensor_log LIMIT 10, 10;
```

---

### OFFSET, FETCH {#page90}

{{< dbms_since "v9.0.0" >}}

[위 정렬 예제](#order90)의 다섯 행에서 첫 행을 건너뛰고 두 행을 읽습니다. 처음 두 결과는 2, 3이고 괄호를 쓴 마지막 결과는 3, 4입니다.

```sql
SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id FROM MB90_Q45S ORDER BY id FETCH FIRST 2 ROWS ONLY OFFSET 1;
SELECT id FROM MB90_Q45S ORDER BY id OFFSET (2) ROWS FETCH NEXT (2) ROWS ONLY;
```

| OFFSET / FETCH | LIMIT | id |
|---|---|---|
| `FETCH FIRST ROW ONLY` | `LIMIT 1` | 1 |
| `OFFSET 1 ROW FETCH NEXT 2 ROWS ONLY` | `LIMIT 2 OFFSET 1`, `LIMIT 1,2` | 2, 3 |
| `OFFSET 3` | `LIMIT ALL OFFSET 3` | 4, 5 |
| `FETCH FIRST 0 ROWS ONLY` | `LIMIT 0` | ∅ |

수량은 0–9223372036854775807의 정수, NULL 또는 위치·이름 바인드입니다. 괄호는 한 겹까지 허용합니다. 음수, 소수, 컬럼, 계산식은 사용하지 마세요.
OFFSET NULL은 0, FETCH NULL은 제한 없음입니다. LIMIT 바인드에는 기존 규칙이 적용되므로 무제한은 LIMIT ALL로 지정합니다.

```sql
SELECT 1 OFFSET NULL FETCH NEXT NULL ROWS ONLY;
SELECT 1 FETCH FIRST 0 ROWS ONLY;
```

위 결과는 1행과 0행입니다. LIMIT과 FETCH의 병용, OFFSET 중복, WITH TIES, PERCENT는 지원하지 않습니다. 아래 페이지의 id는 (3, 5), (2,
1), (4)입니다.

```sql
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 0 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 2 ROWS FETCH NEXT 2 ROWS ONLY;
SELECT id, v FROM MB90_Q45S ORDER BY v ASC NULLS LAST, id
OFFSET 4 ROWS FETCH NEXT 2 ROWS ONLY;
```

CTE는 2, 3, 4를 남깁니다. 바깥 SELECT에서 내림차순으로 정렬하고 한 행을 건너뛰면 3입니다.

```sql
WITH c AS (
    SELECT id FROM MB90_Q45S ORDER BY id OFFSET 1 ROWS FETCH FIRST 3 ROWS ONLY
)
SELECT id FROM c ORDER BY id DESC OFFSET 1 FETCH NEXT ROW ONLY;
```

[윈도 함수](../window-function-over-syntax/#peers90)와 [SDK 예제](../../../../development-tools-integration/concepts-common/#paging90)를 마친 후 삭제하세요.

```sql
DROP TABLE MB90_Q45S;
```

## DURATION

`_arrival_time` 컬럼을 기준으로 조회 시간 범위를 지정합니다.

```sql
duration_expr ::=
    number time_unit [ ( 'BEFORE' | 'AFTER' ) number time_unit ]
  | 'FROM' datetime_expr 'TO' datetime_expr

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

```sql
-- 최근 1시간 데이터
SELECT * FROM sensor_log DURATION 1 HOUR;

-- 1일 전부터 1시간 범위
SELECT * FROM sensor_log DURATION 1 HOUR BEFORE 1 DAY;

-- 명시적 범위
SELECT * FROM sensor_log
DURATION FROM TO_DATE('2024-01-01','YYYY-MM-DD')
         TO TO_DATE('2024-01-31','YYYY-MM-DD');
```

---

## JOIN

### INNER JOIN (쉼표 방식)

```sql
SELECT t1.id, t2.name
  FROM sensor_log t1, devices t2
 WHERE t1.id = t2.device_id AND t1.value > 50;
```

### ANSI JOIN

```sql
-- INNER JOIN
SELECT t1.id, t2.name
  FROM sensor_log t1
  INNER JOIN devices t2 ON (t1.id = t2.device_id)
 WHERE t1.value > 50;

-- LEFT OUTER JOIN
SELECT t1.id, t2.location
  FROM sensor_log t1
  LEFT OUTER JOIN devices t2 ON (t1.name = t2.name);

-- RIGHT OUTER JOIN
SELECT t1.value, t2.name
  FROM sensor_log t1
  RIGHT OUTER JOIN devices t2 ON (t1.name = t2.name);
```

> FULL OUTER JOIN은 지원하지 않습니다.

---

## SERIES BY

정렬된 결과에서 조건을 연속으로 만족하는 레코드 그룹을 추출합니다.

```sql
'ORDER BY' expr 'SERIES BY' condition_expr
```

```sql
-- C2 > 1을 연속으로 만족하는 레코드 그룹 조회
SELECT c1, c2, SERIESNUM() AS grp
  FROM t1
 ORDER BY c1
 SERIES BY c2 > 1;
```

---

## SUBQUERY

```sql
-- FROM 절 서브쿼리 (인라인 뷰)
SELECT a.name, a.avg_val
  FROM (SELECT name, AVG(value) AS avg_val FROM sensor_log GROUP BY name) a
 WHERE a.avg_val > 50;

-- WHERE 절 서브쿼리
SELECT * FROM sensor_log
 WHERE value > (SELECT AVG(value) FROM sensor_log);

-- IN 절 서브쿼리
SELECT * FROM sensor_log
 WHERE name IN (SELECT name FROM devices WHERE status = 'ACTIVE');
```

> 상관 서브쿼리(외부 쿼리 컬럼을 참조하는 서브쿼리)는 지원하지 않습니다.

---

## CASE 문

```sql
-- simple CASE
CASE expr
    WHEN value1 THEN result1
    [ WHEN value2 THEN result2 ... ]
    [ ELSE default_result ]
END

-- searched CASE
CASE
    WHEN condition1 THEN result1
    [ WHEN condition2 THEN result2 ... ]
    [ ELSE default_result ]
END
```

```sql
SELECT name,
       value,
       CASE
           WHEN value >= 80 THEN 'HIGH'
           WHEN value >= 40 THEN 'MID'
           ELSE 'LOW'
       END AS level
  FROM sensor_log;
```

---

## PIVOT

인라인 뷰의 집계 결과를 행에서 열로 변환합니다.

```sql
'PIVOT' '(' aggregate_func '(' column ')' 'FOR' pivot_column 'IN' '(' value_list ')' ')'
```

```sql
SELECT *
  FROM (SELECT regtime, tagid, dvalue FROM result_d)
 PIVOT (SUM(dvalue) FOR tagid IN ('AXIS_X', 'AXIS_Y', 'AXIS_Z'));
```

---

## UNION ALL

```sql
select_stmt 'UNION ALL' select_stmt
```

두 SELECT 결과를 합칩니다. 컬럼 수와 타입이 호환되어야 합니다. `UNION` (중복 제거), `INTERSECT`, `EXCEPT`는 지원하지 않습니다.

```sql
SELECT id, name FROM table_a
UNION ALL
SELECT id, name FROM table_b;
```

---

## SAVE DATA INTO

SELECT 결과를 CSV 파일로 저장합니다.

```sql
'SAVE DATA INTO' 'file_path'
    [ 'HEADER' ( 'ON' | 'OFF' ) ]
    [ ( 'FIELDS' | 'COLUMNS' )
        [ 'TERMINATED BY' char ]
        [ 'ENCLOSED BY' char ] ]
    [ 'ENCODED BY' encoding ]
    'AS' select_stmt
```

```sql
SAVE DATA INTO '/tmp/sensor_data.csv' HEADER ON AS SELECT * FROM sensor_log;
```

---

## 관련 문서

- [WITH / CTE syntax](../cte-syntax/) - 비재귀 공통 테이블 표현식
- [힌트 사전](../select-hint-syntax/) - SELECT 쿼리 성능 최적화 힌트
- [SERIES BY](../series-syntax/) - 연속 조건 그룹화 상세 설명
- [PIVOT](../pivot-syntax/) - 행-열 변환 상세 예시
- [SEARCH/ESEARCH/REGEXP](../search-esearch-regexp-syntax/) - 텍스트 검색 상세
- [DURATION 상대 시간 표현](../../relative-time/) - 시간 범위 표현 전체 목록

## 인용 파일 경로와 DFQ

{{< dbms_since "v9.0.0" >}}

```sql
SELECT * FROM '/srv/dfq/sensor.csv' LIMIT 3;
SELECT * FROM "/srv/dfq/sensor.csv" LIMIT 3;
SELECT id,v FROM READ('/srv/dfq/sensor.csv','type.v=LONG') WHERE v>=30;
```

인용 이름은 기존 테이블과 뷰를 먼저 해석하고 정확히 없는 경우 파일 조회를 시도합니다.
관계의 SELECT 권한 오류를 파일 조회로 대체하지 않습니다. 한정된 관계 이름과 인용되지
않은 이름은 기존 SQL 관계 규칙을 따릅니다. 옵션이 필요하면 명시 [READ](../read-syntax/)를 사용합니다.
