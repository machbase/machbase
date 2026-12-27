---
type: dbms
title: "VIEW · 자주 쓰는 조회 정의 저장"
weight: 140
toc: true
description: "같은 SELECT를 여러 문장에서 불러 쓰고, 뷰 소유자와 접속 사용자의 차이, 원본 열이 바뀌었을 때의 조치를 확인합니다."
aliases:
  - /dbms/reference/sql/syntax/view-syntax/
  - /dbms-9.0/reference/sql/syntax/view-syntax/
---

{{< dbms_since "v8.5.0" >}}

여러 화면에서 같은 열을 선택하거나 센서의 이진 데이터를 같은 방식으로 해석한다면
`SELECT`에 이름을 붙여 뷰로 저장할 수 있습니다. 저장되는 것은 조회 정의입니다.
조회할 때마다 그 정의를 원본에 적용하므로 원본 데이터가 바뀌면 결과도 바뀔 수 있습니다.

| 필요 | 선택 |
|---|---|
| 한 문장 안에서만 집계 결과에 이름 붙이기 | [WITH / CTE](/kr/dbms/sql/syntax/cte-syntax/) |
| 여러 쿼리와 사용자에게 같은 조회 정의 제공 | [CREATE VIEW](#create-view) |
| 시간축 TAG의 집계 결과를 미리 저장 | [ROLLUP](/kr/dbms/sql/syntax/rollup-syntax/) |

## CREATE VIEW

{{< sql_syntax name="view" >}}

```text
CREATE VIEW view_name AS
SELECT ...
FROM ...;
```

```text
CREATE VIEW view_name (col1, col2, ...) AS
SELECT ...
FROM ...;
```

```text
CREATE OR REPLACE VIEW view_name AS
SELECT ...
FROM ...;
```

Standard Edition에서는 VIEW 정의의 `SELECT` 앞에 비재귀 CTE를 선언할 수 있습니다.

```text
CREATE VIEW view_name AS
WITH cte_name AS (
    SELECT ...
    FROM ...
)
SELECT ...
FROM cte_name;
```

- `CREATE OR REPLACE VIEW`는 기존 VIEW 정의를 교체합니다. 교체 대상이 VIEW가 아닌 객체이면 오류를 반환합니다.
- 컬럼 리스트를 명시하면 해당 이름이 VIEW의 공식 컬럼명이 됩니다. 생략하면 alias 또는 원본 컬럼명이 사용됩니다.
- `view_name`은 `db.user.view_name` 형태의 schema-qualified 이름도 사용할 수 있습니다.

### 기본 예시

같은 이름의 객체가 없는 실습용 DB를 사용합니다. `customer`를 만든 직후에는 입력한 행이
없어서 마지막 조회도 0행입니다. `id=100`인 고객이 추가된 뒤 같은 뷰에서 이름과 도시를 읽을 수 있습니다.

```sql
CREATE LOOKUP TABLE customer (
    id INTEGER PRIMARY KEY,
    name VARCHAR(20),
    city VARCHAR(20),
    amount INTEGER
);

CREATE VIEW v_customer AS
SELECT id, name, city, amount
FROM customer;

SELECT name, city
FROM v_customer
WHERE id = 100;
```

### 컬럼 이름 명시

원본 열은 `id`와 `name`이지만 이 뷰를 읽는 쿼리에는 `cust_id`와 `cust_name`을 씁니다.

```sql
CREATE VIEW v_customer_short (cust_id, cust_name) AS
SELECT id, name
FROM customer;
```

### 기존 VIEW 정의 교체

`v_customer_amount`가 없으면 새로 만들고, 이미 있다면 정의를 통째로 교체합니다.
실행 전에 [저장한 정의](#메타-확인)와 이 뷰를 참조하는 쿼리를 확인하세요.
예제의 `amount`는 원본 값의 열 배입니다. 원본 고객 테이블의 금액은 바뀌지 않습니다.

```sql
CREATE OR REPLACE VIEW v_customer_amount AS
SELECT id, amount * 10 AS amount
FROM customer
WHERE id <= 10;
```

### CTE를 포함한 VIEW

{{< dbms_since "v8.7.0" >}}

```sql
CREATE VIEW v_customer_city_summary AS
WITH city_summary AS (
    SELECT city, COUNT(*) AS customer_count, SUM(amount) AS total_amount
    FROM customer
    GROUP BY city
)
SELECT city, customer_count, total_amount
FROM city_summary;
```

VIEW 정의에는 바인드 매개변수(`?`)를 사용할 수 없습니다. 실행할 때마다 달라지는 조건은
VIEW를 조회하는 `SELECT`에 작성합니다.

<a id="view-user-context"></a>

## VIEW 사용자 컨텍스트

{{< dbms_since "v8.7.0" >}}

Machbase 8.7.0부터 VIEW 내부에서 `CURRENT_*`와 `SESSION_*` 함수를 사용해 뷰 소유자와 접속 사용자를 구분할 수 있습니다. 다음 예제에서 `VIEW_OWNER`는 VIEW를 만들고, `VIEW_CALLER`는 부여받은
권한으로 조회합니다.

> 이 실습은 사용자를 만들고 연결을 바꿉니다. 앞의 고객 뷰 실습과 별개입니다.
> 예시 비밀번호를 실제 운영에 사용하지 마세요. 별도 실습 DB에서 이름 충돌을 확인한 뒤
> 각 `CONNECT`에 해당 계정의 실습용 접속 정보를 사용합니다. 계정 생성이나 연결 전환이
> 실패하면 멈추고 현재 사용자와 객체 소유자를 확인하세요.

```sql
CONNECT sys/manager;
CREATE USER view_owner IDENTIFIED BY 'VIEW_OWNER';
CREATE USER view_caller IDENTIFIED BY 'VIEW_CALLER';

CONNECT view_owner/VIEW_OWNER;
CREATE LOOKUP TABLE user_context_source (id INTEGER PRIMARY KEY);
INSERT INTO user_context_source VALUES (1);

CREATE VIEW v_user_context AS
SELECT CURRENT_USER() AS current_name,
       SESSION_USER() AS session_name,
       CURRENT_USER_ID() AS current_id,
       SESSION_USER_ID() AS session_id
  FROM user_context_source;

CONNECT sys/manager;
GRANT SELECT ON view_owner.v_user_context TO view_caller;

CONNECT view_caller/VIEW_CALLER;
SELECT current_name,
       session_name,
       CASE WHEN current_id <> session_id THEN 'DIFF' ELSE 'SAME' END AS id_context
  FROM view_owner.v_user_context;
```

```text
CURRENT_NAME  SESSION_NAME  ID_CONTEXT
VIEW_OWNER    VIEW_CALLER   DIFF
```

VIEW 내부의 `CURRENT_*`는 뷰 소유자를 반환하고, `SESSION_*`는 현재 접속자를 반환합니다.
일반 SQL에서는 두 계열이 같은 사용자를 반환합니다. 함수 계약은
[사용자 컨텍스트 함수](/kr/dbms/sql/functions/functions-full/#current-session-user)를 참고하십시오.

아래 정리는 방금 만든 두 계정과 두 객체에만 적용합니다. 뷰를 먼저 삭제하고
그 다음에 원본 테이블을 지웁니다. 대상이나 소유자가 다르면 중단하세요.

```sql
CONNECT view_owner/VIEW_OWNER;
DROP VIEW v_user_context;
DROP TABLE user_context_source;

CONNECT sys/manager;
DROP USER view_caller;
DROP USER view_owner;
```

## DROP VIEW

다음 중 한 문장만 사용합니다. 원본 테이블은 유지됩니다.

```text
DROP VIEW view_name;
DROP VIEW IF EXISTS view_name;
```

- `DROP VIEW IF EXISTS`는 대상이 없어도 오류 없이 통과합니다.
- 다른 VIEW가 해당 VIEW를 참조하고 있으면 삭제가 차단됩니다.
- `DROP TABLE view_name`으로 VIEW를 삭제할 수 없습니다.

## 메타 확인

machsql에서 `view_name`을 실제 뷰 이름으로 바꿉니다. `M$SYS_VIEWS`를 조회할 때는 이름이 같아도
`USER_NAME`과 `DB_NAME`이 의도한 소유자와 DB인지 먼저 확인합니다.

```sql
SHOW VIEWS;
DESC view_name;

SELECT USER_NAME, DB_NAME, VIEW_NAME, VIEW_SQL
FROM M$SYS_VIEWS
WHERE VIEW_NAME = 'V_CUSTOMER';
```

- `M$SYS_TABLES`에서 VIEW는 `TYPE = 7`로 확인할 수 있습니다.

## 지원되는 VIEW 형태

| 형태 | 지원 여부 |
|------|-----------|
| 원본 열 선택과 조건식 | O |
| 계산식, 함수, 상수, CASE | O |
| JOIN | O |
| 하위 쿼리 포함 | O |
| 뷰를 참조하는 뷰 | O |
| GROUP BY, HAVING | O |
| DISTINCT | O |
| UNION ALL | O |

## Tag / BINARY 컬럼 활용 예시

현장 장비가 보낸 한 개의 `BINARY` 프레임에서 비트, 정수, 실수로 읽은 결과를
각각 뷰 열로 제공합니다. 아래는 같은 시작 위치에서 여러 방식으로 읽는 예입니다.
장비의 프레임 규격에 맞게 위치와 길이, 배율을 조정하세요.
새 테이블이라면 `main`의 프레임이 해당 기간에 입력돼야 결과가 나옵니다.

```sql
CREATE TAG TABLE dam (
    name  VARCHAR(20) PRIMARY KEY,
    time  DATETIME BASETIME,
    frame BINARY(16)
);

CREATE VIEW damdata AS
SELECT name,
       time,
       extract_bit(frame, 0)                         AS bit0,
       extract_ulong(frame, 0, 16)                   AS u16,
       extract_float(frame, 0)                       AS f32,
       extract_scaled_double(frame, 0, 12, 0, 0.5, 0.5) AS sd12
FROM dam;

SELECT name, time, bit0, u16, f32, sd12
FROM damdata
WHERE name = 'main'
  AND time >= TO_DATE('2024-01-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')
  AND time <  TO_DATE('2024-01-01 00:01:00', 'YYYY-MM-DD HH24:MI:SS')
ORDER BY time;
```

## 제한사항

- VIEW 정의 SQL(`SELECT` 본문)은 최대 256KB까지 지원됩니다.
- VIEW는 데이터를 별도로 저장하지 않으므로, 성능은 원본 조회식과 옵티마이저 판단에 의존합니다.
- `DISTINCT`, 계산식 컬럼 기반 predicate는 full scan으로 처리될 수 있으므로 `EXPLAIN`으로 확인이 필요합니다.
- 재귀 VIEW(자기 자신을 참조하는 VIEW)는 지원하지 않습니다.

## 관련 문서

- [SELECT syntax](/kr/dbms/sql/syntax/select-syntax/) — FROM 절에서 VIEW 사용
- [WITH / CTE syntax](/kr/dbms/sql/syntax/cte-syntax/) — CTE를 포함한 VIEW 정의

## 원본 컬럼 변경

{{< dbms_since "v9.0.0" >}}

[ERR-02861](/kr/dbms/reference/error-codes/)은 뷰의 열과 원본 열이 더 이상 일치하지 않을 때 발생합니다.

1. `M$SYS_VIEWS.VIEW_SQL`에서 문제가 된 조회 정의를 확보합니다.
2. 원본의 열 이름과 타입, 순서를 확인하고 뷰 안의 `SELECT`만 수정해 먼저 실행합니다.
3. 조회가 성공하면 `CREATE OR REPLACE VIEW`로 정의를 교체합니다.
4. 기존 조회 계정으로 다시 읽고 앱이 사용하는 열 이름과 타입이 유지되는지 확인합니다.

## 중첩 VIEW를 다시 만들기 전 확인할 이름 {#nested-names}

중첩 VIEW에서 단순 열 참조와 `SELECT *`는 바로 아래 VIEW가 공개한 열 이름을 따릅니다.

```sql
CREATE LOG TABLE CHANNEL_SRC (ID INTEGER, VAL DOUBLE);
CREATE VIEW V_PUBLIC (P, Q) AS SELECT ID, VAL FROM CHANNEL_SRC;
CREATE VIEW V_CHANNEL AS SELECT * FROM V_PUBLIC;
DESC V_CHANNEL;
```

`V_CHANNEL`의 열은 `P`와 `Q`입니다. 기존 버전에서 `ID`와 `VAL`로 저장된 이름은 업그레이드나 백업 복원만으로 바뀌지 않습니다.
재생성 전 `DESC`로 확인하고 하위 VIEW부터 종속 SQL까지 점검하세요. 명시한 열 목록은 위치로 대응하므로 원본 열을 다른 열로 교체해도 열 수가 같으면 오류 없이 다른 값이 보일 수 있습니다.
