---
type: dbms
title: "INSERT · UPDATE · DELETE"
weight: 120
toc: true
description: "테이블 유형별로 입력과 변경에 쓰는 문장을 고르고, 적용된 행 수와 원본 보존 여부를 확인합니다."
aliases:
  - /dbms/reference/sql/syntax/dml-syntax/
  - /dbms-9.0/reference/sql/syntax/dml-syntax/
---

{{< dbms_since >}}

**데이터 조작어**(DML)는 테이블의 행을 추가·수정·삭제하는 SQL입니다. 예를 들어 새 장비를 등록하면
`INSERT`, 등록된 장비의 상태를 바꾸면 `UPDATE`, 더 이상 보관하지 않을 기록을 지우면 `DELETE`를
사용합니다.

장치 한 대의 상태를 바꾸거나, 센서의 한 구간을 보정하거나, 오래된 로그를 정리할 때
각각 필요한 조건이 다릅니다. 먼저 대상 테이블의 종류와 열을 확인하세요.

- 장치 한 대 입력은 [INSERT](#insert-into), 같은 키가 이미 있다면 [중복 키 처리](#on-duplicate-key-update)를 사용합니다.
- 여러 행을 한꺼번에 넣기 전에 [입력 오류를 검사](#적재-전-검증과-이름-매핑)할 수 있습니다.
- [UPDATE](#update)와 [DELETE](#delete)는 실행 전에 같은 범위를 조회하고
  실행 뒤에는 [영향 행 수](#dml-update-delete-affected-rows)와 실제 값을 모두 확인합니다.

## 테이블 유형별 DML 지원

| 구문 | LOG | TAG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| INSERT | O | O | O | O | O |
| INSERT SELECT | O | O | O | O | O |
| UPDATE | - | O(태그/축 조건 또는 메타데이터) | O(일반 조건식) | O(PK 조건) | O |
| DELETE | O(보존 조건/전체) | O(시간/이름 조건) | O(일반 조건식/전체) | O(PK 조건) | O |
| DELETE WHERE | - | O(태그/축 조건) | O(일반 조건식) | O(기본 키 일치) | O |
| TRUNCATE | O | - | - | - | O |

> LOG 테이블의 UPDATE는 지원하지 않습니다. 데이터 수정이 필요하면 LOOKUP 또는 VOLATILE 테이블을 사용하거나 TRANSACTION 테이블을 선택하십시오.

---

## INSERT INTO

{{< sql_syntax name="insert" >}}

```text
insert_stmt ::=
    'INSERT INTO' table_name
    [ 'METADATA' ]
    [ '(' insert_column_list ')' ]
    'VALUES' '(' value_list ')'
    [ 'ON DUPLICATE KEY UPDATE' [ 'SET' set_list ] ]

insert_column_list ::= insert_target ( ',' insert_target )*
insert_target      ::= column_name | array_column_name '[' position ']'
value_list         ::= value ( ',' value )*
set_list           ::= column_name '=' value ( ',' column_name '=' value )*
```

열 목록을 썼다면 값도 같은 순서로 지정하세요. 생략한 열에는 기본값이나
[자동 생성 번호](/kr/dbms/sql/syntax/auto-increment-syntax/)가 적용됩니다.
둘 다 없으면 NULL이 들어가며 `NOT NULL` 제약에 걸리면 입력이 실패합니다.
LOG의 `_ARRIVAL_TIME`은 생략하면 서버가 채웁니다. `METADATA`를 붙이면 TAG의 속성 정보를 입력합니다.

[테이블 정의 예시](/kr/dbms/sql/syntax/ddl-syntax/#예시)에 있는 `sensor_log`와 `sensors`를 사용합니다.

```sql
-- 기본 삽입
INSERT INTO sensor_log VALUES (1, 'sensor-01', 23.5, 'OK');

-- 컬럼 지정 삽입
INSERT INTO sensor_log (name, value) VALUES ('sensor-01', 23.5);

-- TAG 테이블 메타데이터 삽입
INSERT INTO sensors METADATA (name, location, unit)
VALUES ('sensor-01', 'building-A', 'celsius');
```

<a id="array-element-target"></a>

### 배열의 일부 위치에만 입력

Machbase DBMS 9.0에서는 `INSERT ... VALUES`의 컬럼 목록에 숫자 `ARRAY`의 위치를
지정할 수 있습니다. 위치는 0부터 셉니다. 다음은 첫 번째와 네 번째 값만 알고 있는 경우입니다.

```sql
CREATE LOG TABLE array_input (
    id INTEGER,
    channels INT32[4]
);

INSERT INTO array_input (id, channels[0], channels[3])
VALUES (1, 10, 40);
```

저장된 값은 `[10,null,null,40]`입니다. `channels[1]`과 `channels[2]`는 각각 NULL이고
배열 전체에는 값이 있습니다.

한 배열을 `channels`와 `channels[0]`으로 동시에 지정하거나 같은 위치를 두 번 쓸 수 없습니다.
배열이 아닌 열이나 범위를 벗어난 위치도 사용할 수 없습니다. `INSERT ... SELECT`와 `UPDATE SET`은
대상 열 이름 뒤에 위치를 붙이는 방식을 지원하지 않습니다.

다른 배열 입력 방식은
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)과
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms/connect/data-input-load-export/array-append/)를
참고하십시오.

### ON DUPLICATE KEY UPDATE

`INSERT ... VALUES`에서 키가 중복되면 기존 행을 갱신합니다. `INSERT ... SELECT`와
결합할 수 없습니다.

| 테이블 타입 | 중복 판단 기준 | 지원 범위 |
|---|---|---|
| TRANSACTION | PRIMARY KEY, 단일과 복합 UNIQUE INDEX | Standard Edition |
| LOOKUP | PRIMARY KEY | 지원 |
| VOLATILE | PRIMARY KEY | 지원 |
| TAG METADATA | 태그 이름 PRIMARY KEY | 지원 |
| TAG 원시 데이터, LOG | - | 미지원 |

`SET`을 생략하면 키를 제외한 열에 INSERT 입력값을 반영합니다. `SET`이 있으면 오른쪽
표현식은 키가 일치한 기존 행을 기준으로 평가합니다. LOOKUP, VOLATILE, TRANSACTION에서는
PRIMARY KEY 자체를 갱신할 수 없습니다. TAG METADATA의 tag name과 시스템 관리 컬럼은
[TAG 메타데이터](/kr/dbms/tables/tag/tag-metadata/)의 변경 규칙을 따릅니다.

```sql
-- dev-001이 이미 있으면 status만 변경하고 기존 ip 유지
INSERT INTO devices (device_id, ip, status)
VALUES ('dev-001', '192.168.1.1', 'ONLINE')
ON DUPLICATE KEY UPDATE SET status = 'ONLINE';

-- 두 번째 명령은 dev-001의 ip와 status를 모두 갱신
INSERT INTO devices (device_id, ip, status)
VALUES ('dev-001', '192.168.1.2', 'ONLINE')
ON DUPLICATE KEY UPDATE;
```

빈 `devices`에서 두 문장을 차례로 실행하면 `dev-001` 한 행만 남고
`ip`는 `192.168.1.2`, `status`는 `ONLINE`입니다.

중복을 판단할 키가 없는 테이블에서 이 구문을 쓰거나, 키를 변경하거나,
`VALUES(col)`, `EXCLUDED.col` 같은 표현을 쓰면 오류가 발생합니다. TRANSACTION의 UNIQUE 충돌 예제는
[TRANSACTION upsert](/kr/dbms/tables/transaction/insert-on-duplicate-key-update/)를 참고하십시오.

---

## INSERT SELECT

### 적재 전 검증과 이름 매핑

{{< sql_syntax name="insert-select" >}}

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 SELECT 결과를 검사하려면 `VALIDATE`를 앞에 둡니다.
이름으로 매핑할 때는 SELECT 앞에 `BY NAME`을 씁니다.
`ON ERROR IGNORE`는 거부된 대상 행을 기록하고 정상 행을 삽입합니다.
단일 `INSERT ... VALUES`에는 적용할 수 없습니다.

```text
[VALIDATE] INSERT INTO table_name [METADATA] [(column_list) | BY NAME]
[with_clause] select_stmt
[ON ERROR STOP | ON ERROR IGNORE]
```

[실습에서 거부된 행 확인하기](/kr/dbms/ingestion/validate-load/) · [오류 원인과 재입력](/kr/dbms/files/read/troubleshooting/#load-errors)

[VALIDATE](/kr/dbms/sql/syntax/validate/) · [BY NAME](/kr/dbms/sql/syntax/validate/#mapping) · [COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from)

### 기본 문법

```text
insert_select_stmt ::=
    'INSERT INTO' table_name [ 'METADATA' ]
    [ '(' column_list ')' ]
    [ with_clause ]
    select_stmt
```

SELECT 결과를 테이블에 삽입합니다. Standard Edition에서는 대상 테이블과 컬럼 목록 뒤에
`WITH` 절을 둘 수 있습니다. 문장 선두의 `WITH ... INSERT INTO ...` 형식은 지원하지
않습니다.

아래 세 가지는 **각각 빈 대상에 적용하는 다른 방법**입니다. `sensor_log_copy`는
`sensor_log`와 같은 열을 가진 LOG 테이블입니다. 세 문장을 연속으로 실행하면 같은 행이
여러 번 들어갈 수 있고, 첫 문장이 생성한 시각 때문에 두 번째 복사에서 시각이 역전될 수 있습니다.

```sql
-- 조회 결과를 다른 테이블에 복사
INSERT INTO sensor_log_copy SELECT * FROM sensor_log;

-- _arrival_time 명시 삽입 (시간 순서 보장 필요)
INSERT INTO sensor_log_copy (_arrival_time, id, name, value)
SELECT _arrival_time, id, name, value FROM sensor_log ORDER BY _arrival_time;

-- CTE 결과 삽입
INSERT INTO sensor_log_copy (id, name, value)
WITH filtered AS (
    SELECT id, name, value
    FROM sensor_log
    WHERE value >= 80
)
SELECT id, name, value FROM filtered;
```

복사 후 행 수와 시각을 대조할 때 다음 항목을 확인하세요.

- `_ARRIVAL_TIME`을 명시하지 않으면 INSERT 실행 시점의 시간이 자동 입력됩니다.
- LOG의 명시 시각 복사는 빈 대상에 오름차순으로 입력하고, 다른 입력 작업과 분리하세요.
  대상에 더 최신 시각이 있으면 원본을 정렬했더라도 역전 입력이 됩니다.
  기본 `DISK_COLUMNAR_TABLE_TIME_INVERSION_MODE=1`에서는 역전된 값을 직전 저장
  시각+1ns로 보정하고, 0에서는 거부합니다. 따라서 명시 입력이 원본 시각 보존을
  무조건 보장하지는 않습니다.
- 일반 입력 중 VARCHAR 길이를 초과한 값은 잘려서 저장될 수 있습니다.
  9.0에서 `VALIDATE`나 `ON ERROR IGNORE`를 사용하면 해당 행을 `VALUE_TOO_LONG`으로 보고합니다.
  예를 들어 `VARCHAR(2)`에 `OK`와 `ERR`를 복사하면 일반 입력은 `OK`와 `ER`를 저장합니다.
  같은 원본을 `VALIDATE INSERT`로 검사하면 2행 중 1행이 유효하고 1행이 거부됩니다.
  실제로 저장되는 행은 0개입니다. 저장 전에 UTF-8 바이트 수를 확인하세요.
- LOG/TAG 입력은 TRANSACTION 테이블 트랜잭션의 ROLLBACK 대상이 아닙니다.

---

## UPDATE

{{< sql_syntax name="update" >}}

TRANSACTION의 일반 UPDATE로 기본 키 값을 바꿀 수 있으며, 새 키에 NULL·중복 제약이 적용됩니다.

```text
update_stmt ::=
    'UPDATE' table_name 'SET' update_expr_list [ 'WHERE' predicate ]
  | 'UPDATE' table_name 'METADATA SET' update_expr_list 'WHERE' predicate

update_expr_list ::= column_name '=' value ( ',' column_name '=' value )*
```

| 테이블 | UPDATE 조건 |
|---|---|
| TRANSACTION | `WHERE` 생략 시 모든 행을 변경 |
| [LOOKUP](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/) | 기본 키 또는 일반 조건식 필요 |
| VOLATILE | 기본 키 일치 조건 필요 |
| [TAG 원시 데이터](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/) | 태그 선택자와 시간축 조건을 모두 지정 |
| TAG 메타데이터 | `METADATA`와 `WHERE`를 모두 명시 |

마지막 예제의 `site`는 현장을 구분하는 문자열 열입니다.
[기본 예시](/kr/dbms/sql/syntax/ddl-syntax/#예시)의 `devices`에 이 열이 없으면 앞의 두 문장만 사용하세요.

```sql
-- LOOKUP 테이블 레코드 수정
UPDATE devices SET status = 'OFFLINE' WHERE device_id = 'dev-001';

-- 여러 컬럼 동시 수정
UPDATE devices SET ip = '10.0.0.1', status = 'ONLINE' WHERE device_id = 'dev-002';

-- LOOKUP 일반 조건식으로 여러 행 수정
UPDATE devices SET status = 'OFFLINE' WHERE site = 'SEOUL' AND status = 'READY';

```

### TAG data UPDATE

다음 `sensors`에는 측정값 `value`와 상태 코드 `status`가 **데이터 열**로 있습니다.
태그와 BASETIME 조건을 함께 지정해 수정합니다. 이미 만들어진 롤업도 바뀌어야 하면
[영향받은 구간을 다시 집계](/kr/dbms/sql/syntax/rollup-rebuild-syntax/)하세요.

```sql
UPDATE sensors
   SET value = 101,
       status = 1
 WHERE name = 'sensor-01'
   AND time >= TO_DATE('2026-07-01', 'YYYY-MM-DD');
```

`name`(PRIMARY KEY), `time`(BASETIME), 메타데이터 컬럼은 data UPDATE의 SET 대상이 아닙니다.

### UPDATE METADATA (TAG 테이블)

이 예제에서는 `status`가 **메타데이터 열**입니다. 앞의 상태 코드 예제와 다른 정의를 씁니다.
태그별 속성만 바꾸려면 `UPDATE ... METADATA`를 사용합니다.

```sql
-- 메타데이터 조건으로 여러 행 수정
UPDATE sensors METADATA
   SET status = 'DONE'
 WHERE status = 'READY';

-- tag name 기준으로 수정
UPDATE sensors METADATA
   SET location = 'building-B'
 WHERE name = 'sensor-01';
```

---

## DELETE

{{< sql_syntax name="delete" >}}

```text
-- LOG 테이블용 삭제 (시간/행 수 기반)
delete_stmt ::=
    'DELETE FROM' table_name
    [ 'OLDEST' number 'ROWS'
    | 'EXCEPT' number ( 'ROWS' | time_unit )
    | 'BEFORE' datetime_expression ]
    [ 'WAIT' | 'NO WAIT' ]

time_unit ::= 'YEAR' | 'MONTH' | 'WEEK' | 'DAY' | 'HOUR' | 'MINUTE' | 'SECOND'
```

LOG는 가장 오래된 행부터 연속으로 삭제합니다. 임의 위치의 행만 골라 삭제할 수 없습니다.

> **삭제 예제는 하나만 선택하세요.** 첫 번째 문장은 테이블 전체를 비웁니다.
> 운영 데이터는 복원에 필요한 사본을 확보하고, 같은 삭제 범위를 사전에 조회한 뒤 실행하세요.

현재 LOG의 `BEFORE t`는 `_arrival_time <= t`인 행을 삭제합니다.
이름만 보고 경계를 제외한다고 생각하기 쉬우므로 사전 조회도 같은 비교 조건을 사용하세요.
`EXCEPT n DAY` 등의 기간은 서버 현재 시각을 기준으로 계산하며 마지막 입력 시각을
기준으로 하지 않습니다. 일반 사용자 DATETIME 컬럼의 값은 이 삭제 기준이 아닙니다.
실제 전후 결과는 [LOG 보존형 삭제](/kr/dbms/tables/log/operations-lifecycle/)에서
확인할 수 있습니다.

```sql
-- 모든 데이터 삭제
DELETE FROM sensor_log;

-- 가장 오래된 N건 삭제
DELETE FROM sensor_log OLDEST 1000 ROWS;

-- 최근 N건을 제외하고 모두 삭제
DELETE FROM sensor_log EXCEPT 10000 ROWS;

-- 최근 N일 데이터를 제외하고 모두 삭제
DELETE FROM sensor_log EXCEPT 7 DAY;

-- 특정 시각까지의 데이터 삭제 (경계 시각 포함)
DELETE FROM sensor_log BEFORE TO_DATE('2024-01-01', 'YYYY-MM-DD');
```

**9.0 삭제 경계 검사**

`DELETE ... BEFORE`의 경계가 NULL이거나 음수이면 `ERR-02040`이 발생하고 행을 삭제하지 않습니다. 숫자형 NULL도 같습니다. BASEDISTANCE의 거리에도 적용합니다.
이전 빌드에서는 NULL 경계로 전체 행이 삭제된 경우가 있습니다. 자동 정리 작업은 기준값이 없으면 SQL을 보내기 전에 중단하고, 먼저 같은 범위의 행 수를 확인하세요.

### DELETE WHERE (LOOKUP/VOLATILE 테이블)

```text
delete_where_stmt ::=
    'DELETE FROM' table_name 'WHERE' predicate
```

LOOKUP 테이블은 기본 키 또는 일반 조건식을 사용합니다. VOLATILE 테이블은 기본 키 일치 조건을
사용합니다. [LOOKUP의 조건별 삭제](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/)에서
`WHERE`를 생략하면 모든 행이 삭제됩니다. 아래 두 번째 예제는 `site` 열이 있는 경우입니다.

```sql
DELETE FROM devices WHERE device_id = 'dev-001';

-- LOOKUP 일반 조건식으로 여러 행 삭제
DELETE FROM devices WHERE status = 'EXPIRED' OR site = 'RETIRED';

-- LOOKUP 전체 삭제
DELETE FROM devices;
```

### DELETE (TAG 테이블)

```text
-- TAG 테이블: 이름 또는 시간 조건으로 삭제
delete_from_tag_where_stmt ::=
    'DELETE FROM' table_name [ 'ROLLUP' ]
    'WHERE' predicate
    -- predicate: tag_name 조건, tag_time 조건, 또는 두 조건의 AND 조합
```

시간 조건에는 `=`, `<`, `<=`, `BETWEEN`을 사용할 수 있습니다.
이름만 지정하면 해당 태그의 전체 기간, 시간만 지정하면 모든 태그의 해당 기간이 대상입니다.
`ROLLUP`을 붙인 문장은 집계 데이터의 삭제에 사용합니다.
이 방식에는 연결된 [ROLLUP](/kr/dbms/sql/syntax/rollup-syntax/)이 필요합니다.
해당 집계가 없으면 `ERR-02684`가 발생합니다. 원시 데이터를 지우지 않도록 `ROLLUP`을
임의로 빼서 실행하지 마세요.

```sql
-- TAG 이름 기준 삭제
DELETE FROM tag WHERE name = 'sensor-01';

-- TAG 이름 + 시간 기준 삭제
DELETE FROM tag WHERE name = 'sensor-01' AND time < TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- 시간 조건만으로 삭제
DELETE FROM tag WHERE time <= TO_DATE('2024-01-01', 'YYYY-MM-DD');

-- ROLLUP 데이터 삭제
DELETE FROM tag ROLLUP WHERE name = 'sensor-01';
DELETE FROM tag ROLLUP WHERE time BETWEEN TO_DATE('2024-01-01','YYYY-MM-DD') AND TO_DATE('2024-02-01','YYYY-MM-DD');
```

### DELETE FROM TAG METADATA

```text
DELETE FROM table_name METADATA [ WHERE predicate ]
```

TAG 테이블의 메타데이터 행을 삭제합니다. `WHERE`를 생략하면 모든 메타데이터가 대상입니다.
실제 데이터가 있는 태그의 메타데이터는 삭제할 수 없습니다.
아래 두 번째 문장은 `status`가 메타데이터에 있는 테이블에서만 사용합니다.

```sql
DELETE FROM sensors METADATA WHERE name = 'sensor-01';
DELETE FROM sensors METADATA WHERE status = 'STOP';
DELETE FROM sensors METADATA;  -- 모든 메타데이터 삭제 (실제 데이터 없는 태그만)
```

---

<a id="dml-update-delete-affected-rows"></a>

## UPDATE/DELETE 영향 행 수

`UPDATE`와 `DELETE`를 실행한 클라이언트는 해당 문장의 영향 행 수(affected rows)를
확인할 수 있습니다. 직접 실행과 준비된 문장 실행에 같은 기준을 적용합니다.

`UPDATE`는 `WHERE` 조건에 일치한 행 수를 반환합니다.
따라서 기존 값과 같은 값을 다시 설정해도 대상 행이 조건에 일치하면 영향 행 수에
포함됩니다. `WHERE` 절을 생략할 수 있는 테이블에서는 모든 대상 행이 일치한 것으로
계산합니다.

`DELETE`는 조건에 일치해 실제로 삭제된 행 수를 반환합니다. 같은 `DELETE`를 반복하면
첫 실행에서 행이 제거되므로 다음 실행은 `0`을 반환합니다.

```sql
CREATE LOOKUP TABLE device_state (
    id INTEGER PRIMARY KEY,
    value INTEGER
);

INSERT INTO device_state VALUES (1, 10);
INSERT INTO device_state VALUES (2, 10);

UPDATE device_state SET value = 20 WHERE id >= 1 AND id <= 2;
-- 2 row(s) updated.

UPDATE device_state SET value = 20 WHERE id >= 1 AND id <= 2;
-- 2 row(s) updated. (동일 값 반복 UPDATE)

UPDATE device_state SET value = 20 WHERE id = 999;
-- No row updated.

DELETE FROM device_state WHERE id = 1;
-- 1 row(s) deleted.

DELETE FROM device_state WHERE id = 1;
-- No row deleted.
```

첫 번째와 두 번째 UPDATE 모두 2행입니다. 세 번째 UPDATE는 일치하는 행이 없어
`No row updated.`를 반환합니다. 같은 DELETE 두 번의 결과는 각각 1행, 0행입니다.

트랜잭션에서 반환된 영향 행 수는 각 문장을 실행한 시점의 결과입니다. 이후
`ROLLBACK`하더라도 이미 반환된 영향 행 수의 의미는 바뀌지 않습니다.

---

## 관련 문서

- [DDL 문법 사전](/kr/dbms/sql/syntax/ddl-syntax/) - 테이블 생성 및 스키마 변경
- [SELECT 문법 사전](/kr/dbms/sql/syntax/select-syntax/) - 데이터 조회
- [WITH / CTE syntax](/kr/dbms/sql/syntax/cte-syntax/) - CTE를 사용한 INSERT SELECT
- [TAG data UPDATE](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-syntax/) - 태그 데이터 보정 구문
- [TAG data UPDATE의 WHERE/SET 제약](/kr/dbms/sql/syntax/dml-syntax/tag-data-update-where-set-constraints/) - 허용되는 조건과 대상 컬럼
- [LOOKUP 조건별 UPDATE](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-update-syntax/) - 일반 조건식 갱신
- [LOOKUP 조건별 DELETE](/kr/dbms/sql/syntax/dml-syntax/lookup-predicate-delete-syntax/) - 일반 조건식 삭제
- [LOAD DATA INFILE](/kr/dbms/sql/syntax/load-data-infile-syntax/) - CSV 파일 일괄 입력

## 기본값과 NULL 입력

{{< dbms_since "v9.0.0" >}}

기본값을 적용하려면 INSERT 대상에서 해당 열을 생략하세요. NULL을 직접 입력하면
NULL을 허용한 일반 열에는 NULL이 저장됩니다. `AUTO_INCREMENT` 열에는 새 번호가 붙습니다.
BOOLEAN에는 정수 0과 1도 입력할 수 있습니다.

[입력 예제](/kr/dbms/schema-design/schema-objects-definition/#schedule)
