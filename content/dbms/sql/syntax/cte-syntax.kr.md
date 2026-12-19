---
type: dbms
title: "WITH · 공통 테이블 표현식과 재귀 조회"
weight: 20
toc: true
description: "복잡한 조회를 단계별로 나누고, 설비 계층을 탐색한 결과에 TAG 측정값을 결합합니다."
aliases:
  - /dbms/reference/sql/syntax/cte-syntax/
  - /dbms-9.0/reference/sql/syntax/cte-syntax/
---

{{< dbms_since "v8.7.0" >}}

공통 테이블 표현식(Common Table Expression, CTE)은 한 SQL 문 안에서 `SELECT` 결과에 이름을
붙여 사용하는 기능입니다. 복잡한 인라인 뷰를 단계별로 분리하거나, 집계 결과를 다른
테이블과 조인할 때 사용합니다.

Standard Edition은 8.7.0부터 일반 CTE, 9.0부터 [재귀 CTE](#재귀-cte)를 지원합니다.
CTE 이름은 현재 SQL 문에서만 유효합니다. 다른 문장에서도 같은 정의를 사용하려면
[VIEW](/kr/dbms/sql/syntax/view-syntax/)에 저장하세요.

| 해결할 문제 | 조립 순서 |
|---|---|
| 최근 30분 평균이 80 이상인 장치 찾기 | [측정 행 선택 → 장치별 평균 → 결과 필터](#여러-cte-연결) |
| 조회한 장치별 합계를 다른 테이블에 넣기 | `INSERT INTO` → `WITH` → 최종 `SELECT` |
| 건물 아래의 센서 측정값 찾기 | [TRANSACTION 계층 탐색 → 태그 목록 → TAG 결합](#재귀-cte) |

## 지원 범위

아래 표에서 재귀 CTE 이외의 항목은 비재귀 CTE 기준입니다.


| 기능 | 지원 여부 | 설명 |
|---|:---:|---|
| 단일 비재귀 CTE | O | CTE 본문과 주 쿼리는 `SELECT`입니다. |
| 다중 CTE | O | 쉼표로 구분하며, 뒤 CTE가 앞 CTE를 참조할 수 있습니다. |
| 명시적 결과 컬럼명 | O | CTE 이름 뒤에 결과 컬럼 목록을 지정합니다. |
| 중첩 CTE | O | 바깥 CTE는 하위 `SELECT`에서 참조할 수 있습니다. |
| `INSERT SELECT` | O | `INSERT INTO ... WITH ... SELECT` 순서를 사용합니다. |
| VIEW 정의 | O | `CREATE VIEW ... AS WITH ... SELECT`를 사용합니다. |
| prepared statement | O | CTE 본문과 주 `SELECT`에서 `?` 또는 `:name`을 사용할 수 있습니다. |
| EXPLAIN | O | `EXPLAIN`, `EXPLAIN FULL`, `EXPLAIN TRACE`를 지원합니다. |
| `UNION ALL`, PIVOT | O | 기존 `SELECT`의 지원 범위와 제약을 따릅니다. |
| 테이블 유형 | O | LOG, TAG, LOOKUP, VOLATILE, TRANSACTION 테이블을 조회할 수 있습니다. |
| 재귀 CTE | O | 9.0 Standard에서 TRANSACTION 계층을 탐색한 뒤 TAG 등과 결합 |
| 구체화 제어 | X | `MATERIALIZED`, `NOT MATERIALIZED`를 지원하지 않습니다. |
| 데이터 변경 CTE | X | CTE 본문에 DML이나 DDL을 사용할 수 없습니다. |

CTE 본문에서는 JOIN, 집계 함수, `GROUP BY`, `HAVING`, `ORDER BY`, `LIMIT`, `UNION ALL`,
PIVOT을 기존 `SELECT` 규칙에 따라 사용할 수 있습니다. LOG 테이블의 `DURATION`,
`SERIES BY`, 윈도 함수와 TAG 테이블의 ROLLUP도 기존 규칙을 따릅니다.

Named parameter의 이름 규칙과 SDK별 바인딩 방법은
[Named Bind Parameter syntax](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)를 참고하십시오.

## 기본 문법

{{< sql_syntax name="with" >}}

{{< sql_syntax name="cte" >}}

### SELECT

```text
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### INSERT SELECT

```text
INSERT INTO target_table [(target_column [, ...])]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

`INSERT SELECT`에서는 `WITH` 절을 대상 테이블과 대상 컬럼 목록 뒤에 작성합니다.
다른 DBMS에서 사용하는 문장 선두의 `WITH ... INSERT INTO ...` 형식은 지원하지 않습니다.

### VIEW

```text
CREATE [OR REPLACE] VIEW view_name AS
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

### EXPLAIN

```text
EXPLAIN [FULL | TRACE]
WITH cte_name [(column_name [, ...])] AS (
    select_statement
)
[, cte_name [(column_name [, ...])] AS (select_statement) ...]
select_statement;
```

## 기본 사용법

아래에서 실제 테이블을 사용하는 예제는 현재 사용자가 다음 세 테이블을 소유한다고 가정합니다.
`NOW - 30m`처럼 현재 시각을 기준으로 제한한 예제가 0행이면 해당 기간에 원본 측정값이
있는지 확인하고 실습 데이터의 실제 시각에 맞춰 범위를 바꾸세요.

| 테이블 | 종류 | 사용 컬럼 |
|---|---|---|
| `sensor_data` | LOG | `name`, `device_id`, `time`, `value` |
| `device_info` | TRANSACTION | `device_id`, `device_name` |
| `device_summary` | LOG | `device_id`, `sample_count`, `avg_value` |

### 조회 결과에 이름 지정

```sql
WITH recent_data AS (
    SELECT name, time, value
    FROM sensor_data
    WHERE time >= NOW - 10m
)
SELECT name, time, value
FROM recent_data
ORDER BY time DESC;
```

최종 출력 순서를 보장하려면 주 `SELECT`에 `ORDER BY`를 지정합니다. CTE 본문의
`ORDER BY`만으로 바깥 결과의 순서는 보장되지 않습니다.

### 집계 결과 조인

```sql
WITH top_devices AS (
    SELECT device_id,
           AVG(value) AS avg_value
    FROM sensor_data
    WHERE time >= NOW - 1h
    GROUP BY device_id
    ORDER BY avg_value DESC
    LIMIT 10
)
SELECT d.device_id,
       d.device_name,
       t.avg_value
FROM device_info d
JOIN top_devices t
  ON d.device_id = t.device_id
ORDER BY t.avg_value DESC;
```

대량 시계열 데이터를 먼저 집계하고 결과 건수를 제한한 뒤 기준정보와 조인할 때 사용할 수
있습니다.

### 여러 CTE 연결

같은 장치에서 최근 30분 동안 70과 90을 받았다면 평균은 80입니다.
먼저 입력 행의 기간을 줄이고 평균을 구한 뒤 바깥에서 `avg_value >= 80`을 검사하면
이 장치가 결과에 남습니다. 입력 단계에서 `value >= 80`으로 걸러 버리면 90만 남아
평균이 달라집니다.

```sql
WITH recent_data AS (
    SELECT device_id, value
    FROM sensor_data
    WHERE time >= NOW - 30m
),
device_avg AS (
    SELECT device_id, AVG(value) AS avg_value
    FROM recent_data
    GROUP BY device_id
)
SELECT device_id, avg_value
FROM device_avg
WHERE avg_value >= 80;
```

`device_avg`는 앞에서 선언한 `recent_data`를 참조할 수 있습니다. 앞 CTE가 뒤 CTE를
참조하는 전방 참조는 지원하지 않습니다.

### 결과 컬럼명 지정

```sql
WITH device_stat (id, sample_count, average_value) AS (
    SELECT device_id, COUNT(*), AVG(value)
    FROM sensor_data
    GROUP BY device_id
)
SELECT id, sample_count, average_value
FROM device_stat;
```

명시한 컬럼 수는 CTE 본문의 결과 컬럼 수와 같아야 하며 컬럼명을 중복해서 지정할 수
없습니다. 컬럼 목록을 생략하면 `SELECT` alias와 인라인 뷰의 컬럼 이름 결정 규칙을
따릅니다.

## 사용할 수 있는 SQL 문맥

### 하위 SELECT

```sql
WITH active_devices AS (
    SELECT device_id
    FROM sensor_data
    WHERE time >= NOW - 1m
)
SELECT d.device_id, d.device_name
FROM device_info d
WHERE d.device_id IN (
    SELECT device_id
    FROM active_devices
);
```

바깥 `SELECT`에 선언한 CTE는 스칼라 서브쿼리, `IN (subquery)`, 인라인 뷰 등의 하위
`SELECT`에서 참조할 수 있습니다. JOIN `ON` 조건의 스칼라 서브쿼리와
`IN (subquery)` 같은 기존 `SELECT` 제약은 CTE를 사용해도 변경되지 않습니다.

### INSERT SELECT

```sql
INSERT INTO device_summary
WITH hourly_summary AS (
    SELECT device_id,
           COUNT(*) AS sample_count,
           AVG(value) AS avg_value
    FROM sensor_data
    WHERE time >= NOW - 1h
    GROUP BY device_id
)
SELECT device_id, sample_count, avg_value
FROM hourly_summary;
```

CTE는 결과 행을 만들며, 실제 입력 가능 여부와 중복 키 처리는 대상 테이블의 기존
`INSERT SELECT` 규칙을 따릅니다. CTE를 사용한다고 대상 테이블의 제약이나 원자성 범위가
변경되지는 않습니다.

### VIEW 정의

```sql
CREATE VIEW active_device_summary AS
WITH recent_data AS (
    SELECT device_id, value
    FROM sensor_data
    WHERE time >= NOW - 10m
)
SELECT device_id,
       COUNT(*) AS sample_count,
       AVG(value) AS avg_value
FROM recent_data
GROUP BY device_id;
```

VIEW에는 CTE를 포함한 `SELECT` 정의가 저장되며, 조회 시 해당 정의가 다시 해석됩니다.
`CREATE OR REPLACE VIEW`에도 같은 문법을 사용할 수 있습니다.

VIEW 정의에는 바인드 매개변수(`?`)를 사용할 수 없습니다. 실행 시마다 달라지는 조건은
VIEW를 조회하는 `SELECT`에 작성합니다.

### EXPLAIN

```sql
EXPLAIN FULL
WITH recent_data AS (
    SELECT name, time, value
    FROM sensor_data
    WHERE time >= NOW - 5m
)
SELECT *
FROM recent_data
WHERE name = 'sensor-01';
```

`EXPLAIN`, `EXPLAIN FULL`, `EXPLAIN TRACE`로 CTE가 전개된 뒤 실제 테이블에 적용되는 스캔,
필터와 JOIN 계획을 확인합니다.

### Prepared statement

CTE 본문과 주 `SELECT`에서 바인드 매개변수(`?`)를 사용할 수 있습니다.

```sql
WITH selected_data AS (
    SELECT device_id, time, value
    FROM sensor_data
    WHERE device_id = ?
)
SELECT device_id, time, value
FROM selected_data
WHERE value >= ?;
```

참조하지 않는 CTE의 바인드 매개변수도 문장의 매개변수로 등록되므로 값을 바인드해야
합니다. 같은 CTE를 여러 번 참조하더라도 원래 CTE 본문의 매개변수 개수가 참조 횟수만큼
늘어나지는 않습니다.

## 이름과 유효 범위

다중 INNER JOIN에 CTE를 사용하면 CTE의 출력 컬럼만 조인 조건에 쓸 수 있습니다. CTE 내부의 테이블 별칭은 바깥 SELECT에서 참조할 수 없습니다.
[다중 INNER JOIN에서 앞선 테이블 참조하기](/kr/dbms/sql/syntax/select-syntax/#multi-inner-join)

### 선언 순서

뒤 CTE는 앞 CTE를 참조할 수 있습니다. 비재귀 CTE의 전방 참조, 자기 참조와 CTE 간 상호 참조는 지원하지
않습니다.

### 실제 테이블과 이름이 같은 경우

한정하지 않은 이름이 CTE와 실제 TABLE 또는 VIEW에 모두 존재하면 현재 유효 범위의 CTE가
우선합니다.

```sql
WITH device_info AS (
    SELECT device_id
    FROM sensor_data
)
SELECT *
FROM device_info;
```

실제 테이블을 선택하려면 `user_name.device_info`처럼 소유자를 명시합니다. 소유자를 명시한
이름은 CTE가 아니라 실제 TABLE 또는 VIEW를 찾습니다.

### 중첩 범위

바깥 CTE는 안쪽 `SELECT`에서 참조할 수 있습니다. 안쪽 `SELECT`에 선언한 CTE는 바깥에서
참조할 수 없으며, 안쪽 CTE가 바깥 CTE와 같은 이름이면 안쪽 CTE가 우선합니다.

<a id="실행-특성과-성능"></a>

## 비재귀 CTE의 실행 특성과 성능

Machbase는 비재귀 CTE 참조를 기존 인라인 뷰 형태로 전개하여 계획합니다. CTE 결과가 임시 테이블에
구체화되거나 한 번만 평가된다고 보장하지 않습니다.

같은 비재귀 CTE를 여러 번 참조하면 각 참조가 별도로 계획되고 실행될 수 있습니다.
재귀 CTE는 각 참조가 같은 누적 결과를 독립적으로 읽습니다.

```sql
WITH recent_data AS (
    SELECT device_id, time, value
    FROM sensor_data
    WHERE time >= NOW - 1d
)
SELECT a.device_id, a.value, b.value
FROM recent_data a
JOIN recent_data b
  ON a.device_id = b.device_id
 AND a.time = b.time;
```

성능을 관리할 때는 다음 기준을 적용합니다.

- 대량 테이블을 읽는 CTE를 반복해서 참조하지 않습니다.
- 시간, TAG 이름과 키 조건 등 선택도를 높이는 조건을 CTE 본문에 가능한 한 일찍 적용합니다.
- 필터 pushdown이나 CTE 결과의 자동 재사용을 전제로 성능을 예측하지 않습니다.
- 반복 참조가 필요하면 쿼리를 분리하거나 실제 저장 객체 사용을 검토합니다.
- `EXPLAIN`으로 각 참조의 실제 실행 계획을 확인합니다.

`MATERIALIZED`와 `NOT MATERIALIZED`를 지원하지 않으므로 CTE 평가 방식을 사용자가 강제할 수
없습니다.

### CTE 확장 한도

한 SQL 문에서 CTE 전개 과정으로 생성되는 `SELECT` 단위는 최대 1,024개입니다. 이는 선언할
수 있는 CTE 이름의 개수가 아니라, 다중 참조와 연쇄 참조를 모두 전개한 `SELECT` 단위의
합계입니다.

한도를 초과하면 다음 오류가 발생합니다.

```text
CTE expansion limit exceeded
```

오류가 발생하면 반복 다중 참조 체인을 줄이거나 중간 결과를 별도 테이블 또는 VIEW로
분리합니다.

<a id="제한사항"></a>

## 비재귀 CTE 제한사항

다음 기능은 지원하지 않습니다.

- `RECURSIVE` 키워드를 생략한 자기 참조 및 CTE 간 상호 재귀
- 전방 참조
- `MATERIALIZED`, `NOT MATERIALIZED`
- 재귀 CTE 문법의 `SEARCH DEPTH FIRST`, `SEARCH BREADTH FIRST`, `CYCLE`
- 문장 선두의 `WITH ... INSERT`, `WITH ... UPDATE`, `WITH ... DELETE`, `WITH ... MERGE`
- CTE 본문의 INSERT, UPDATE, DELETE, MERGE 또는 DDL
- `UNION`, `INTERSECT`, `EXCEPT`
- CTE 본문의 `FREQUENCY`
- 사용자 정의 `CREATE ROLLUP ... AS (...)` 쿼리의 CTE

{{< dbms_version_status "changed" "v9.0.0" >}}

8.7 계열에서 제한되던 `FROM` 없는 리터럴 SELECT의 `UNION ALL`도 9.0에서는
CTE 본문에 사용할 수 있습니다. 아래는 입력 테이블 없이 두 행을 만든 다음 합계를 구합니다.
결과는 3입니다.

```sql
WITH items AS (
    SELECT 1 AS n UNION ALL SELECT 2 AS n
)
SELECT SUM(n) AS total FROM items;
```

CTE는 테이블 유형별 DML 기능을 확장하지 않습니다. LOG, TAG, LOOKUP, VOLATILE과 TRANSACTION
테이블의 조회 및 입력은 각 테이블의 기존 규칙을 따릅니다.

## 오류 확인

| 상황 | 확인할 내용 |
|---|---|
| CTE 이름 중복 | 같은 `WITH` 절에서 이름을 한 번만 선언했는지 확인합니다. |
| 컬럼 개수 불일치 | 명시한 CTE 컬럼 수와 `SELECT` 결과 컬럼 수를 맞춥니다. |
| 컬럼 이름 중복 | 명시적 컬럼 목록에서 중복 이름을 제거합니다. |
| 전방 참조 | 참조 대상 CTE를 먼저 선언합니다. |
| 자기 참조 | `WITH RECURSIVE`와 재귀 지원 조건을 확인합니다. |
| 테이블을 찾을 수 없음 | 한정 이름이 CTE가 아닌 실제 TABLE/VIEW를 찾는지 확인합니다. |
| 확장 한도 초과 | 반복 참조 체인을 줄이거나 중간 결과를 별도 객체로 분리합니다. |
| VIEW bind 오류 | VIEW 정의와 CTE에서 `?`를 제거하고 조회 시 조건으로 옮깁니다. |
| 문법 오류 | 지원 범위를 벗어난 재귀, 구체화 또는 문장 선두 `WITH ... DML` 문법인지 확인합니다. |

## 다른 DBMS에서 이전

| 원본 DBMS 기능 | Machbase에서의 처리 |
|---|---|
| 다른 DBMS의 `WITH RECURSIVE` | 아래 재귀 CTE 지원 범위에 맞게 조정합니다. |
| `MATERIALIZED` | 키워드를 제거하고 한 번 평가된다고 가정하지 마십시오. |
| `NOT MATERIALIZED` | 키워드를 제거하고 실제 계획을 `EXPLAIN`으로 확인합니다. |
| Oracle의 재귀 subquery factoring | `WITH RECURSIVE`로 바꾸고 anchor와 직접 자기 참조 1개의 재귀 term으로 구성합니다. `SEARCH`/`CYCLE`은 깊이와 경로 조건으로 대체합니다. |
| SQL Server의 `WITH ... UPDATE/DELETE/MERGE` | CTE와 DML을 분리하고 테이블별 DML 규칙을 적용합니다. |
| 재귀 CTE의 `SEARCH` 또는 `CYCLE` | 경로와 cycle 검사를 애플리케이션이나 저장 컬럼으로 처리합니다. |

## 관련 문서

- [SELECT syntax](/kr/dbms/sql/syntax/select-syntax/)
- [DML syntax](/kr/dbms/sql/syntax/dml-syntax/)
- [VIEW syntax](/kr/dbms/sql/syntax/view-syntax/)
- [집합 연산자](/kr/dbms/sql/syntax/set-operator-syntax/)
- [PIVOT syntax](/kr/dbms/sql/syntax/pivot-syntax/)
- [윈도 함수와 OVER](/kr/dbms/sql/syntax/window-function-over-syntax/)
- [쿼리 분석과 EXPLAIN](/kr/dbms/operations/tuning/performance-query-tuning/)

## 재귀 CTE

{{< dbms_since "v9.0.0" >}}

Machbase 9.0 Standard Edition에서 초기항과 재귀항이 읽는 테이블은 TRANSACTION으로 제한됩니다.
탐색 결과는 후속 일반 CTE나 최종 SELECT에서 TAG, LOG, LOOKUP, VOLATILE 테이블과 결합할 수 있습니다.

- **초기항**은 시작 행을 선택합니다. 테이블을 읽지 않는 상수 SELECT도 가능합니다.
- **재귀항**은 FROM에서 자기 자신을 직접 한 번 참조합니다. 순환이 가능하면 깊이나 경로로 탐색을 제한합니다.
- **결과 조회**에는 일반 SELECT의 입력 규칙이 적용됩니다. 후속 CTE와 최종 SELECT의 하위 질의에서도
  TAG DATA와 METADATA를 조회할 수 있습니다. VIEW, READ, 시스템 테이블과 시간 조인은 각각의 권한과 입력 조건을 따릅니다.

일반 CTE, VIEW 또는 하위 질의를 거쳐도 초기항과 재귀항의 제한은 유지됩니다.
[ERR-02392](/kr/dbms/reference/error-codes/#recursive-input)가 발생하면 계층 키를 먼저 구한 뒤 측정값을 결합합니다.

[건물별 센서 집계 실습](/kr/dbms/tables/tag/patterns-scenarios/#building-sensors)

`WITH RECURSIVE`를 명시해도 정의에 자기 참조가 없으면 일반 비재귀 CTE로 처리합니다.
이 경우 키워드만으로 입력 테이블을 TRANSACTION으로 제한하지 않습니다.
예를 들어 LOOKUP 테이블의 자기 참조 없는 정의에도 `WITH RECURSIVE`를 사용할 수 있습니다.
여러 정의를 함께 선언할 때도 각 정의가 실제로 재귀하는지에 따라 지원 조건을 적용합니다.

```sql
WITH RECURSIVE R(N) AS (
 SELECT CAST(1 AS LONG)
 UNION ALL SELECT N+1 FROM R WHERE N<5
) SELECT N FROM R ORDER BY N;
```

초기항은 1을 만들고, 재귀항은 직전에 만든 값이 5보다 작을 때만 1을 더합니다.
결과는 `1, 2, 3, 4, 5` 다섯 행입니다. 마지막 행이 5이면 다음 입력이 없어 탐색이 끝납니다.

`UNION`은 누적 결과의 모든 열이 같은 행만 중복으로 제거합니다. 같은 설비를 다시 찾아도
깊이를 열로 함께 반환하면 깊이가 달라 새 행으로 처리될 수 있습니다. 순환 가능한 계층에는
깊이나 경로 조건을 명시하세요. `UNION ALL`은 중복 행도 유지합니다.


| 항목 | 현재 범위 |
|---|---|
| 재귀 구조 | 초기항과 자기 자신을 직접 한 번 참조하는 재귀항을 UNION 또는 UNION ALL로 연결 |
| 혼합 CTE | 같은 WITH RECURSIVE에 비재귀 CTE와 재귀 CTE를 함께 정의 가능 |
| 여러 참조 | 같은 재귀 CTE의 누적 결과를 독립적으로 읽음 |
| 정수 | 반복 중 범위 축소를 피하도록 LONG/ULONG으로 승격. ID 참조의 타입도 일치시킴 |
| DECIMAL | 초기항의 정밀도와 소수 자릿수를 유지하고 재귀 값도 같은 타입으로 CAST |
| 문자열 경로 | 초기항과 재귀항에 충분한 VARCHAR 폭을 지정. 긴 경로는 비용과 잘림 여부 확인 |
| 재귀 UNION의 누적 중복 제거 | 정수, 실수, DECIMAL, DATETIME, VARCHAR, BINARY, IP |
| 재귀 UNION의 제외 타입 | TEXT/CLOB/BLOB/JSON/ARRAY/VECTOR는 명시 오류 |
| UNION ALL의 결과 열 | 누적 중복 제거 없음. 원래 쿼리의 타입 제약을 적용하며 큰 값과 NULL은 실제 결과로 확인 |

상호 재귀와 외부 행을 참조하는 재귀 정의는 지원하지 않습니다. 재귀항 안에는 집계, 윈도,
정렬, LIMIT, 하위 쿼리를 넣을 수 없습니다. `SEARCH`, `CYCLE`, `MAXRECURSION`과
Cluster Edition의 재귀 실행도 지원하지 않습니다. 최종 SELECT에서는 집계·정렬과
대표 경로를 고르는 `NOT EXISTS` 등을 사용할 수 있습니다.

실습 도구에서 지정한 깊이 0~4는 그 예제의 값입니다. SQL 실행 중의 반복 횟수나
[CTE 전개 한도](#cte-확장-한도)와는 별개입니다.

[재귀 SQL 실습](/kr/dbms/ai-search/recursive-sql/)

### 결과 재사용과 읽기 시점

재귀 결과는 문장 실행 중 처음 필요할 때 생성됩니다. 각 참조는 같은 결과를 독립적으로 읽습니다.
준비된 SQL을 다시 실행하면 결과를 새로 생성합니다. 동적 PIVOT의 열 목록을 구하는 별도 준비 쿼리와도 공유하지 않습니다.

자동 커밋에서는 문장 안의 첫 TRANSACTION 스캔이 정한 읽기 시점을 재사용합니다.
명시적 트랜잭션에서는 기존 읽기 시점과 자신의 변경이 유지됩니다.
TAG에는 별도의 가시성 규칙이 적용되므로 같은 트랜잭션에서 다시 조회할 때 계층은 그대로여도
새 측정값이 보일 수 있습니다. 하나의 SQL도 여러 저장소에 걸친 원자적 스냅샷을 보장하지 않습니다.

### 여러 테이블을 결합할 때

- `ERR-02132`가 발생하면 ON에 스칼라 하위 질의나 `IN (SELECT ...)`가 있는지 확인합니다.
  INNER JOIN의 필터는 WHERE로 옮기고, LEFT JOIN의 오른쪽 입력은 일반 CTE에서 먼저 필터링합니다.
- `ERR-02101`이 발생하면 TAG만 나머지 두 입력을 연결하는지 확인합니다.
  세 입력의 키가 같은 의미라면 INNER JOIN에서 계층과 센서 목록을 먼저 연결하고 TAG를 결합합니다.
- 재귀 정의 안의 `UNION`과 달리 여러 최종 SELECT를 합칠 때는 `UNION ALL`을 사용합니다.
  중복 제거가 필요하면 합친 결과에 `SELECT DISTINCT`를 적용합니다.
