---
type: dbms-v2
title: "테이블 만들기와 변경·삭제"
weight: 110
toc: true
description: "CREATE TABLE에서 열의 역할과 제약을 정하고 ALTER로 변경할 때 기존 행과 종속 객체에 미치는 영향을 확인합니다."
original: /kr/dbms/reference/sql/syntax/ddl-syntax/
---

{{< dbms_since "v8.5.0" >}} 8.5 계열에서는 테이블 타입을 생략한 `CREATE TABLE`이 LOG 테이블을 만듭니다. 이후 버전과 공유하는 SQL에서는 테이블 타입을 명시하세요. [DDL 레퍼런스](/kr/dbms-8.5/sql-reference/ddl/)를 참고하세요.

테이블을 처음 만들 때는 [테이블 유형](#테이블-유형)을 고르고 열 정의 뒤에 메타데이터, 자동 롤업,
테이블 속성, 테이블스페이스를 필요한 순서로 붙입니다. 기존 객체를 변경할 때는
[스키마 변경 체크리스트](/kr/dbms-v2/operations/admin/checklist-schema-alter/)로
사용 중인 앱과 의존 객체부터 확인하세요.

| 하려는 작업 | 사용할 DDL | 실행 후 확인 |
|---|---|---|
| 새 테이블 생성 | [CREATE TABLE](#create-table) | 열 이름과 순서, 타입, 기본 키 |
| 열 추가·변경·삭제 | [ALTER TABLE](#alter-table) | 변경 전 행과 새로 입력한 행의 값 |
| 정의를 남기고 모든 행 삭제 | [TRUNCATE TABLE](#truncate-table) | 대상은 그대로 있고 행이 0개인지 확인 |
| 테이블 자체 삭제 | [DROP TABLE](#drop-table) | 삭제할 대상과 연관 객체를 사전에 확인 |

일반 사용자는 현재 데이터베이스의 [작업별 권한](/kr/dbms-v2/operations/security/privileges/#database-privileges)이
필요합니다. 예를 들어 `GRANT CREATE ON DATABASE database_name TO user_name;`은 생성 권한을,
`GRANT DDL ON DATABASE database_name TO user_name;`은 생성과 삭제 권한을 부여합니다.
변경에는 `ALTER` 권한을 별도로 확인하세요.

> **실행 전 주의** 9.0에서 DDL을 실행하면 앞선 작업이 [먼저 커밋](#ddl과-선행-커밋)될 수 있습니다.
> 예제는 문장별로 독립적입니다. 운영 테이블과 이름이 겹치지 않는 실습용 DB를 사용하고,
> `DROP`이나 `TRUNCATE`는 필요한 데이터와 정의를 백업한 뒤에만 실행하세요.

## CREATE TABLE

{{< sql_syntax name="create-table" >}}

```text
create_table_stmt ::=
    'CREATE' [ table_type ] 'TABLE' ['IF NOT EXISTS'] table_name
    '(' column_def ( ',' column_def )* [ ',' table_primary_key ] ')'
    [ 'METADATA' '(' meta_column ( ',' meta_column )* ')' ]
    [ 'WITH ROLLUP' [ '(' start_unit ')' ] [ 'EXTENSION' ] ]
    [ table_property_list ]
    [ 'TABLESPACE' tablespace_name ]

table_type ::= 'LOG' | 'TAG' | 'VOLATILE' | 'LOOKUP' | 'TRANSACTION' | 'TXN'
-- table_type을 생략하면 TRANSACTION 테이블이 생성됩니다.

table_primary_key ::= 'PRIMARY KEY' '(' column_name ( ',' column_name )* ')'

column_def ::= column_name column_type
               [ 'PROPERTY' '(' column_property_list ')' ]
               [ column_role ] [ 'NOT NULL' ] [ 'DEFAULT' value ]

column_role ::= 'PRIMARY KEY' [ 'AUTO_INCREMENT' ]
              | 'AUTO_INCREMENT' [ 'PRIMARY KEY' ]
              | column_axis | 'SUMMARIZED'

meta_column ::= column_name column_type
                [ 'INDEX' '(' json_path ( ',' json_path )* ')' ]
                [ 'LOWER LIMIT' | 'UPPER LIMIT' ] [ 'NOT NULL' ]

decimal_type ::= ( 'DECIMAL' | 'NUMERIC' | 'DEC' | 'FIXED' | 'NUMBER' )
                 [ '(' precision [ ',' scale ] ')' ]

array_type ::= ( 'SHORT' | 'INT16' | 'USHORT' | 'UINT16'
               | 'INTEGER' | 'INT' | 'INT32' | 'UINTEGER' | 'UINT32'
               | 'LONG' | 'INT64' | 'ULONG' | 'UINT64'
               | 'FLOAT' | 'DOUBLE' | decimal_type )
             '[' cardinality ']'

column_axis ::= 'BASETIME' | 'BASE TIME' | 'BASE DISTANCE' | 'BASEDISTANCE'

column_property_list ::=
    ( 'MINMAX_CACHE_SIZE' '=' number
    | 'PART_PAGE_COUNT'   '=' number
    | 'PAGE_VALUE_COUNT'  '=' number
    | 'MAX_CACHE_PART_COUNT' '=' number
    | 'SEQUENCE' '=' number )
    ( ',' column_property_list )*

table_property_list ::=
    ( 'TAG_PARTITION_COUNT'           '=' number
    | 'TAG_DATA_PART_SIZE'            '=' number
    | 'TAG_STAT_ENABLE'               '=' ( '0' | '1' )
    | 'TAG_DUPLICATE_CHECK_DURATION'  '=' number
    | 'VARCHAR_FIXED_LENGTH_MAX'      '=' number )
    ( ',' table_property_list )*
```

위 문법은 열 속성의 위치를 보여 줍니다. 조합은 테이블과 타입에 따라 달라집니다.

- `PROPERTY`는 타입 직후에 둡니다. `PRIMARY KEY`, 축, `SUMMARIZED`는 서로 다른 열에 지정합니다.
- 자동 번호를 붙이는 열에는 [AUTO_INCREMENT의 타입과 키 제약](/kr/dbms-v2/sql/syntax/auto-increment-syntax/)을 적용합니다.
- `CREATE TABLE`의 숫자 배열과 두 인자를 명시한 `DECIMAL(p,s)` 선언에는 `DEFAULT`를 붙일 수 없습니다.
  [배열 열 추가](#array-add-column-지원-범위) 때 쓰는 `DEFAULT`와 구분하세요.
- TAG의 `WITH ROLLUP (SEC)`는 [초·분·시간 집계](/kr/dbms-v2/tables/rollup/create-delete-rollup/)를 자동으로 만듭니다.
  롤업 설정은 메타데이터 뒤, `TAG_PARTITION_COUNT` 같은 테이블 속성 앞에 둡니다.

테이블 수준 기본 키는 Standard Edition의 TRANSACTION 테이블에 적용합니다. 테이블마다 기본 키 하나를 정의할 수 있습니다. `PRIMARY KEY (B, A)` 또는 `CREATE PRIMARY KEY INDEX`로 최대 16열을 지정하며 선언 순서를 유지합니다. 모든 키 열은 NULL이 아니어야 하고 키 조합은 고유해야 합니다. 열 수준과 테이블 수준의 기본 키 선언을 함께 사용할 수 없습니다. 복합 기본 키에는 `AUTO_INCREMENT`를 사용할 수 없습니다.

### 테이블 유형

{{< dbms_version_status "changed" "v8.7.0" >}} 타입을 생략한 `CREATE TABLE`은 8.5에서는 LOG 테이블을 만들고, 8.7.0부터는 TRANSACTION
테이블을 만듭니다. 여러 버전에서 LOG 테이블을 만드는 스크립트에는 `CREATE LOG TABLE`을 사용하세요.

| 키워드 | 설명 |
|--------|------|
| (없음) | **TRANSACTION 테이블** - 관계형 데이터와 트랜잭션 지원 |
| `LOG` | **LOG 테이블** - 시계열 로그 데이터. 추가(INSERT) 중심, 일반 UPDATE 불가 |
| `TAG` | **TAG 테이블** - 태그 이름과 시간축(`BASETIME`) 또는 거리축(`BASEDISTANCE`), 측정값을 저장 |
| `LOOKUP` | **LOOKUP 테이블** - 메모리 상주. PRIMARY KEY 필수. DML 전체 지원 |
| `VOLATILE` | **VOLATILE 테이블** - 메모리 상주. 서버 재시작 시 데이터 소멸. PRIMARY KEY 선택 |
| `TRANSACTION`, `TXN` | **TRANSACTION 테이블** - 전체 이름과 축약형은 같은 테이블을 생성 |

9.0에서 유형을 생략한 `CREATE TABLE`, `CREATE TRANSACTION TABLE`, `CREATE TXN TABLE`은 모두 TRANSACTION
테이블을 생성합니다. TRANSACTION 테이블은 Standard Edition에서 사용할 수 있습니다.
LOG 테이블을 만들 때는 `CREATE LOG TABLE`을 사용합니다.

`DECIMAL`은 모든 테이블 유형에서 사용할 수 있습니다. precision은 `1~65`, scale은 `0~30`이며
scale은 precision보다 클 수 없습니다. 자세한 내용은 [DECIMAL과 NUMERIC](/kr/dbms-v2/sql/types/decimal-numeric-fixed-point/)을 참고하십시오.

Machbase DBMS 9.0의 `ARRAY`는 숫자 요소 타입 뒤에 `1..65536` 범위의 최대 원소 수를
지정합니다. 지원 타입과 테이블별 제약은
[숫자 ARRAY 타입](/kr/dbms-v2/sql/types/array/)을 참고하십시오.

### 예시

한 유형만 골라 실행해도 됩니다. 이미 `tag`가 있으면 `IF NOT EXISTS`는 생성을 건너뜁니다.
원하는 열과 타입이 있는지 machsql의 `DESC tag;`로 확인하세요.

```sql
-- LOG 테이블 생성: LOG 키워드를 명시합니다.
CREATE LOG TABLE sensor_log (
    id      INTEGER,
    name    VARCHAR(64),
    value   DOUBLE,
    status  VARCHAR(20)
);

-- 시간축 TAG 테이블. SUMMARIZED는 롤업 대상 열에 지정
CREATE TAG TABLE tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- TAG 테이블 + 메타데이터 + 프로퍼티
CREATE TAG TABLE sensors (
    name     VARCHAR(40) PRIMARY KEY,
    time     DATETIME BASETIME,
    value    DOUBLE SUMMARIZED
) METADATA (
    location VARCHAR(100),
    unit     VARCHAR(20)
) TAG_PARTITION_COUNT = 4;

-- LOOKUP 테이블 (PRIMARY KEY 필수)
CREATE LOOKUP TABLE devices (
    device_id  VARCHAR(40) PRIMARY KEY,
    ip         IPV4,
    status     VARCHAR(20)
);

-- VOLATILE 테이블
CREATE VOLATILE TABLE cache_data (
    id    INTEGER PRIMARY KEY,
    value DOUBLE
);

-- TRANSACTION 테이블의 고정소수점 열
CREATE TRANSACTION TABLE invoice (
    id      LONG PRIMARY KEY,
    amount  DECIMAL(18,2),
    tax     NUMERIC(18,4)
);

-- IF NOT EXISTS 사용
CREATE TAG TABLE IF NOT EXISTS tag (
    name  VARCHAR(40) PRIMARY KEY,
    time  DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);

-- NOT NULL 제약 조건
CREATE TABLE required_value (
    c1 INTEGER NOT NULL,
    c2 VARCHAR(200)
);
```

### 사전 정의 시스템 컬럼

시스템 컬럼은 다음과 같이 제공됩니다.

| 컬럼 | 타입 | 설명 |
|------|------|------|
| `_ARRIVAL_TIME` | DATETIME | LOG 테이블에서만 제공. 레코드가 삽입된 시각이며 `DURATION` 조회 기준 |
| `_RID` | LONG | LOG 테이블과 TAG 테이블의 내부 데이터 테이블에서 제공. 레코드 고유 식별자이며 사용자가 직접 지정 불가 |

---

## DROP TABLE

{{< sql_syntax name="drop-table" >}}

```text
drop_table_stmt ::= 'DROP TABLE' [ 'IF EXISTS' ] table_name [ 'CASCADE' ]
```

테이블 정의와 모든 행, 인덱스가 삭제됩니다. `IF EXISTS`는 테이블이 없을 때의 오류만 피합니다.
TAG에서 `CASCADE`는 연결된 [롤업도 삭제](/kr/dbms-v2/tables/tag/create-alter-drop/#tag-테이블-삭제)할 수 있습니다.
다른 세션이 테이블을 조회 중이면 삭제가 실패할 수 있으므로 [잠금 상태](#ddl-동시성과-잠금)를 확인합니다.

다음 예제를 실행하면 아래 `ALTER TABLE`과 `TRUNCATE TABLE`에 필요한 `sensor_log`가 사라집니다.
해당 실습을 마친 후에만 실행하세요.

```sql
DROP TABLE sensor_log;
```

---

## ALTER TABLE

{{< sql_syntax name="alter-add" >}}

{{< sql_syntax name="alter-drop" >}}

{{< sql_syntax name="rename" >}}

`ALTER TABLE`은 테이블의 스키마를 변경합니다. 사용할 수 있는 하위 구문은 테이블 타입에 따라
다릅니다. TRANSACTION 테이블은 `ADD COLUMN`, `DROP COLUMN`, `RENAME COLUMN`, `RENAME TO`를
지원합니다. TAG 메타데이터 컬럼은 `METADATA ADD COLUMN`과 `METADATA DROP COLUMN`을
사용합니다.

### ADD COLUMN

```text
alter_table_add_stmt ::=
    'ALTER TABLE' table_name [ 'METADATA' ] 'ADD COLUMN'
    '(' column_name column_type [ 'LOWER LIMIT' | 'UPPER LIMIT' ]
        [ 'DEFAULT' value ] [ 'PROPERTY' '(' column_property_list ')' ] ')'
```

위치가 다른 `PROPERTY`에 주의하세요. `ADD COLUMN`에서는 기본값 뒤에 지정합니다.
`LOWER LIMIT`과 `UPPER LIMIT`은 TAG의 한계값 메타데이터에만 사용합니다.
아래 `product_master`와 `sensor_tag`는 별도로 준비한 TRANSACTION 및 TAG 테이블입니다.
`sensor_log`를 대상으로 한 예제는 앞의 [LOG 테이블](#예시)에 데이터를 넣기 전에도 확인할 수 있습니다.
`sensor_log`를 방금 삭제했다면 `CREATE LOG TABLE`부터 다시 실행하세요.

```sql
-- 컬럼 추가
ALTER TABLE sensor_log ADD COLUMN (quality FLOAT);

-- TRANSACTION 컬럼 추가
ALTER TABLE product_master ADD COLUMN (stock_qty INTEGER DEFAULT 0);

-- 기본값과 함께 추가
ALTER TABLE sensor_log ADD COLUMN (flag INTEGER DEFAULT 0);
ALTER TABLE sensor_log ADD COLUMN (tag_ip IPV4 DEFAULT '192.168.0.1');

-- ARRAY 컬럼과 DEFAULT 추가
ALTER TABLE sensor_log
    ADD COLUMN (channels INT32[3] DEFAULT [1, NULL, 3]);

-- TAG METADATA ARRAY 컬럼 추가
ALTER TABLE sensor_tag METADATA
    ADD COLUMN (limits DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);
```

`DECIMAL(p)[n]` ARRAY에서 scale을 생략하면 0으로 처리합니다. ARRAY DEFAULT의 요소 수는
선언 상한 이내여야 합니다. 잘못된 요소 타입, cardinality, precision,
scale, 중첩과 다차원 선언 또는 상한을 넘는 DEFAULT는 컬럼을 일부 생성하지 않고 문장
전체를 실패시킵니다.

#### ARRAY ADD COLUMN 지원 범위

| Edition | 테이블 또는 컬럼 영역 | 지원 | 기존 행에 명시한 DEFAULT |
|---|---|:---:|---|
| Standard | LOG | O | 적용 |
| Standard | VOLATILE | O | 적용 안 됨. 배열 전체가 NULL |
| Standard | LOOKUP | O | 적용 |
| Standard | TRANSACTION | O | 적용 |
| Standard | TAG METADATA | O | 적용 |
| Standard | TAG DATA 일반 컬럼 | X | - |
| Cluster | LOG | O | 적용 |
| Cluster | 그 외 테이블 또는 TAG METADATA | X | - |

`DEFAULT`를 생략하면 지원되는 모든 테이블에서 기존 행의 새 배열 열 전체가 NULL입니다.
`[NULL]`처럼 값이 NULL인 요소가 하나 든 배열과 구분하세요. TAG DATA 일반 ARRAY 컬럼은 `CREATE TABLE`에서 선언할 수 있지만 ALTER로
추가할 수 없습니다. 요소 타입과 NULL 판정은
[숫자 ARRAY 타입](/kr/dbms-v2/sql/types/array/)을 참고하십시오.

### DROP COLUMN

```text
alter_table_drop_stmt ::=
    'ALTER TABLE' table_name [ 'METADATA' ]
    'DROP COLUMN' '(' column_name ')'
```

열을 삭제하면 그 열의 기존 값도 사라집니다. 위에서 추가한 열만 골라 삭제합니다.

```sql
ALTER TABLE sensor_log DROP COLUMN (quality);
ALTER TABLE product_master DROP COLUMN (stock_qty);
ALTER TABLE sensor_log DROP COLUMN (channels);
ALTER TABLE sensor_tag METADATA DROP COLUMN (limits);
```

### RENAME COLUMN

```text
alter_table_column_rename_stmt ::=
    'ALTER TABLE' table_name 'RENAME COLUMN' old_column_name 'TO' new_column_name
```

```sql
ALTER TABLE sensor_log RENAME COLUMN status TO device_status;
ALTER TABLE product_master RENAME COLUMN name TO product_name;
```

### MODIFY COLUMN

```text
alter_table_modify_stmt ::=
    'ALTER TABLE' table_name 'MODIFY COLUMN'
    ( '(' column_name 'VARCHAR' '(' new_size ')' ')'
    | column_name ( 'NOT NULL' [ 'CHECK' | 'NOCHECK' ] | 'NULL'
                  | 'SET' 'MINMAX_CACHE_SIZE' '=' value ) )
```

아래 길이 확장과 MINMAX 예제는 LOG 테이블 대상입니다. 기존 VARCHAR의 길이를 늘릴 수
있지만 줄이거나 다른 타입을 VARCHAR로 바꿀 수는 없습니다. LOG의 새 길이는 최대
32,767바이트입니다. MINMAX_CACHE_SIZE는 LOG의 지원되는 고정 길이 컬럼에 적용하며,
VARCHAR와 TEXT 같은 가변 길이 컬럼에는 적용할 수 없습니다.

LOG에서 옵션 없는 NOT NULL은 기존 행도 검사합니다. NOCHECK는 그 검사를 생략할 뿐,
기존 NULL을 채워 주는 옵션은 아닙니다. NULL은 해당 제약을 해제합니다.
TAG에는 이 범위를 일괄 적용하지 말고
[TAG 컬럼 변경](/kr/dbms-v2/tables/tag/create-alter-drop/)의 별도 제약을 확인하세요.
TRANSACTION 테이블은 `MODIFY COLUMN`을 지원하지 않습니다.

```sql
-- VARCHAR 길이 확장 (줄이기 불가)
ALTER TABLE sensor_log MODIFY COLUMN (name VARCHAR(128));

-- NOT NULL 추가
ALTER TABLE sensor_log MODIFY COLUMN id NOT NULL;

-- NOT NULL 해제
ALTER TABLE sensor_log MODIFY COLUMN id NULL;

-- MINMAX_CACHE_SIZE 변경
ALTER TABLE sensor_log MODIFY COLUMN id SET MINMAX_CACHE_SIZE = 10240;
```

### RENAME TO

```text
alter_table_rename_stmt ::=
    'ALTER TABLE' table_name 'RENAME TO' new_name
```

```sql
-- TRANSACTION 테이블에서 지원
ALTER TABLE product_master RENAME TO product_catalog;
```

### ADD / DROP RETENTION

Retention 연결과 해제 문법은 [RETENTION syntax](/kr/dbms-v2/sql/syntax/retention-syntax/)를 참고하십시오.

---

## TRUNCATE TABLE

{{< sql_syntax name="truncate" >}}

```text
truncate_table_stmt ::= 'TRUNCATE TABLE' table_name
```

모든 행을 지우고 테이블 정의는 남깁니다. 다른 세션에서 테이블을 조회 중이면 오류가 발생할 수 있습니다.
9.0의 TRANSACTION 테이블에서 삭제를 취소해야 할 가능성이 있다면 트랜잭션 안에서
[DELETE](/kr/dbms-v2/sql/syntax/dml-syntax/#delete)를 사용합니다.

```sql
TRUNCATE TABLE sensor_log;
```

---

## CREATE INDEX

인덱스 타입, 테이블별 지원 범위, JSON path와 속성은 [INDEX syntax](/kr/dbms-v2/sql/syntax/index-syntax/)를
참고하십시오.

---

## DROP INDEX

삭제 문법과 제약은 [INDEX syntax](/kr/dbms-v2/sql/syntax/index-syntax/#drop-index)를 참고하십시오.

---

## CREATE TABLESPACE

```text
create_tablespace_stmt ::=
    'CREATE TABLESPACE' tablespace_name 'DATADISK' datadisk_list

datadisk_list ::= data_disk ( ',' data_disk )*

data_disk ::= disk_name
    '(' 'DISK_PATH' '=' '"' path '"'
        [ ',' 'PARALLEL_IO' '=' number ]
    ')'
```

```sql
-- 단일 디스크 테이블스페이스
CREATE TABLESPACE tbs1 DATADISK disk1 (DISK_PATH="tbs1_disk1");

-- 병렬 I/O 설정
CREATE TABLESPACE tbs2 DATADISK disk1 (DISK_PATH="tbs2_disk1", PARALLEL_IO = 5);

-- 다중 디스크
CREATE TABLESPACE tbs3
  DATADISK disk1 (DISK_PATH="tbs3_d1", PARALLEL_IO = 10),
           disk2 (DISK_PATH="tbs3_d2"),
           disk3 (DISK_PATH="tbs3_d3");
```

---

## DROP TABLESPACE

```text
drop_tablespace_stmt ::= 'DROP TABLESPACE' tablespace_name
```

```sql
DROP TABLESPACE tbs1;
```

테이블스페이스에 생성된 객체가 있으면 삭제할 수 없습니다.

---

## CREATE ROLLUP

기본, 조건부, custom ROLLUP 문법은 [ROLLUP syntax](/kr/dbms-v2/sql/syntax/rollup-syntax/)를 참고하십시오.

---

## DROP ROLLUP

삭제 문법은 [ROLLUP syntax](/kr/dbms-v2/sql/syntax/rollup-syntax/#drop-rollup)를 참고하십시오.

---

## ALTER ROLLUP

시작, 중지, 강제 실행과 주기 변경은 [ROLLUP syntax](/kr/dbms-v2/sql/syntax/rollup-syntax/#alter-rollup)를
참고하십시오.

---

## CREATE RETENTION

생성 문법과 테이블 연결은 [RETENTION syntax](/kr/dbms-v2/sql/syntax/retention-syntax/)를 참고하십시오.

---

## DROP RETENTION

삭제 문법과 연결 해제 순서는 [RETENTION syntax](/kr/dbms-v2/sql/syntax/retention-syntax/#drop-retention)를
참고하십시오.

---

<a id="ddl-concurrency"></a>

## DDL 동시성과 잠금

Machbase 8.7.0 Standard Edition은 서로 독립적인 객체의 DDL을 객체 단위로 조정합니다. 따라서
같은 데이터베이스에서 서로 다른 이름의 LOG, TAG, VOLATILE, LOOKUP, TRANSACTION 테이블을
생성하거나 변경하는 DDL은 동시에 진행될 수 있습니다.

| Edition | 독립 객체의 DDL | 충돌 범위 | 충돌 시 대기 설정 |
|---------|-----------------|-----------|-------------------|
| Standard | 동시에 진행 가능 | 동일 객체와 직접 관련된 객체 | `DDL_LOCK_TIMEOUT` |
| Cluster | 기존 정책에 따라 직렬화 | 카탈로그 범위 | `DDL_LOCK_TIMEOUT`을 제공하지 않음 |

독립 객체의 DDL이 동시에 시작되더라도 메타데이터 처리나 스토리지 I/O 같은 공통 작업을 공유할
수 있습니다. 따라서 클라이언트 수에 비례한 처리량 향상이나 모든 DDL의 동시 완료를 보장하지는
않습니다.

### 충돌하는 객체

| 동시 실행 상황 | 동작 |
|----------------|------|
| 이름이 서로 다른 독립 테이블 | 테이블 유형과 관계없이 동시에 진행할 수 있음 |
| 동일 객체 또는 동일 이름의 객체 | 한 DDL만 진행하고 다른 DDL은 대기하거나 오류 반환 |
| 테이블 변경 및 삭제 DDL과 해당 테이블의 인덱스 DDL | 서로 관련된 객체로 처리 |
| 뷰 DDL과 뷰가 참조하는 테이블의 변경 및 삭제 DDL | 서로 관련된 객체로 처리 |
| TAG 테이블 변경 및 삭제 DDL과 해당 Rollup 또는 Retention DDL | 서로 관련된 객체로 처리 |
| `DROP VIEW`, `CREATE OR REPLACE VIEW`, 시스템 범위 DDL | 더 넓은 범위에서 직렬화될 수 있음 |

테이블 유형이 달라도 같은 테이블 이름은 하나의 이름 공간을 사용합니다. 예를 들어 같은 이름으로
LOG 테이블과 TAG 테이블을 동시에 생성하면 둘 중 하나만 생성됩니다.

### DDL 잠금 대기 시간

Standard Edition에서는 `DDL_LOCK_TIMEOUT`으로 충돌한 DDL 잠금을 기다릴 시간을 초 단위로
설정합니다.

| 값 | 동작 |
|---:|------|
| `0` | 기다리지 않고 즉시 `ERR-02031: Resource busy (<object>)` 반환 |
| 양수 | 지정한 시간까지 기다린 후 잠금을 얻지 못하면 `ERR-02031` 반환 |

오류 메시지의 괄호에는 대표 충돌 객체가 표시됩니다. 넓은 범위에서 충돌한 DDL은 객체 이름 대신
`DDL`로 표시될 수 있습니다.

기본값은 `0`이고 설정 범위는 `0`~`1000000`입니다. 현재 세션의 값을 변경하려면 다음 문을
실행합니다.

```sql
ALTER SESSION SET DDL_LOCK_TIMEOUT = 10;
```

하나의 DDL이 여러 잠금 단계를 거치더라도 대기 시간은 단계마다 다시 시작되지 않습니다. 잠금을
얻은 뒤에는 객체와 의존 관계를 다시 확인하므로, 선행 DDL의 결과에 따라 `already exists`,
`table not found` 같은 일반 SQL 오류가 반환될 수 있습니다.

`DDL_LOCK_TIMEOUT`은 DDL 잠금을 기다리는 시간만 제한하며 SQL 전체 실행 시간을 제한하지
않습니다. 실행 중인 DDL은 시작 시점의 값을 계속 사용하고, `ALTER SESSION`으로 변경한 값은
다음 DDL부터 적용됩니다. 8.7.0에서 이 설정을 추가해도 커밋 방식은 달라지지 않았습니다.
9.0의 [선행 커밋](#ddl과-선행-커밋)은 잠금 대기 설정과 별개입니다.

| 설정 | 단위 | 제한 대상 |
|------|------|-----------|
| `DDL_LOCK_TIMEOUT` | 초 | Standard Edition의 DDL 잠금 대기 |
| `SESSION_QUERY_TIMEOUT_SEC` / `QUERY_TIMEOUT` | 초 | 쿼리 실행 및 응답 대기 |
| `TRANSACTION_BUSY_TIMEOUT_MS` | ms | {{< dbms_version_status "unsupported" "v9.0.0" >}} 8.7에서 재시도 가능한 TRANSACTION 쓰기 충돌의 대기 시간입니다. |

---

## 관련 문서

- [테이블 유형](/kr/dbms-v2/schema-design/) - LOG, TAG, LOOKUP, VOLATILE, TRANSACTION 테이블 특성 및 사용 가이드
- [TAG 테이블 롤업](/kr/dbms-v2/tables/rollup/create-delete-rollup/) - 롤업 생성 및 운영 가이드
- [GRANT/REVOKE](/kr/dbms-v2/sql/syntax/user-auth-syntax/#grant-revoke) - DDL 실행에 필요한 권한 부여
- [ALTER SESSION](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#alter-session) - 현재 세션의 DDL 잠금 대기 시간 설정
- [스키마 변경 체크리스트](/kr/dbms-v2/operations/admin/checklist-schema-alter/) - 운영 중 DDL 실행과 충돌 대응

## DDL과 선행 커밋

{{< dbms_version_status "changed" "v9.0.0" >}}

CREATE, ALTER, DROP, TRUNCATE 외에도 인덱스, VIEW, 계정, GRANT, REVOKE, 데이터베이스, 테이블스페이스 및 지원되는
ROLLUP·RETENTION DDL에는 선행 커밋이 적용됩니다. DELETE로 지운 TRANSACTION 행은 롤백할 수 있지만 TRUNCATE는 확정됩니다.

[커밋 결과 확인하기](/kr/dbms-v2/tables/transaction/transaction/#ddl90)

## 날짜와 시간 기본값

{{< dbms_since "v9.0.0" >}}

| 타입 | DEFAULT 예 |
|---|---|
| BOOLEAN | `TRUE`, `FALSE` |
| DATE | `CURRENT_DATE`, `UTC_DATE()` |
| TIME | `LOCALTIME`, `UTC_TIME(3)` |
| DATETIME | `CURRENT_TIMESTAMP`, `NOW()` |
| TIMESTAMP WITHOUT TIME ZONE | `LOCALTIMESTAMP`, `UTC_TIMESTAMP()` |

기본값을 적용할 컬럼은 INSERT 목록에서 생략합니다. 명시적인 NULL은 기본값으로 바뀌지 않습니다. 시간대 없는 TIMESTAMP에는 상수 DEFAULT를 사용할 수
없습니다. [예제](/kr/dbms-v2/schema-design/schema-objects-definition/#schedule)

## 준비와 실행의 경계

{{< dbms_version_status "changed" "v9.0.0" >}}

`SQLPrepare`와 `MachPrepare`는 커밋하지 않습니다. 객체와 권한 검사는 실행까지 미뤄질 수 있습니다. 트랜잭션 밖에서 준비해도 실행할 때 BEGIN이 열려 있으면 `SQLExecute`, `MachExecute`와 직접 실행에 선행 커밋이 적용됩니다.

ALTER SESSION, ALTER SYSTEM, EXPLAIN, 백업·복원, MOUNT·UMOUNT, 인덱스 완료 대기, 트랜잭션 제어문에는 이 규칙을 적용하지 않습니다. 각
명령의 실행 조건과 에디션별 제약은 유지됩니다.

[실패 단계별 복구](/kr/dbms-v2/tables/transaction/transaction/#ddl-outcome)

### 기존 행과 새 행의 현재 시각

Standard Edition의 빈 실습용 DB에서 실행합니다. 첫 번째 행에는 모든 기본값을 적용하고
두 번째 행은 `created_at`에 NULL을 직접 넣습니다. 같은 트랜잭션 안에서 결과를 비교합니다.
`DEFAULT SYSDATE`도 사용할 수 있습니다.
`STATEMENT_TIMESTAMP()`, `CLOCK_TIMESTAMP()`와 임의의 산술식은 동적 기본값으로 지정할 수 없습니다.

```sql
CREATE TRANSACTION TABLE MB90_audit_clock (
    id INTEGER PRIMARY KEY,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP(3),
    local_day DATE DEFAULT CURRENT_DATE,
    local_tm TIME(6) DEFAULT LOCALTIME(6)
);
BEGIN;
INSERT INTO MB90_audit_clock(id) VALUES (1);
INSERT INTO MB90_audit_clock(id, created_at) VALUES (2, NULL);
SELECT id, created_at = CURRENT_TIMESTAMP(3) AS same_ts,
       local_day = CURRENT_DATE AS same_day,
       local_tm = LOCALTIME(6) AS same_tm
FROM MB90_audit_clock ORDER BY id;
COMMIT;
```

| ID | SAME_TS | SAME_DAY | SAME_TM | 이유 |
|---:|---|---|---|---|
| 1 | 참 | 참 | 참 | 생략한 열은 같은 기준 시각에서 계산 |
| 2 | NULL | 참 | 참 | `created_at`을 직접 NULL로 지정 |

다음은 한 번의 `INSERT ... SELECT`에서 두 행의 기본 시각을 비교하는 별도 실습입니다.

```sql
CREATE TRANSACTION TABLE MB90_ck45 (
    id INTEGER PRIMARY KEY, ts DATETIME DEFAULT NOW()
);
INSERT INTO MB90_ck45(id) SELECT 1 UNION ALL SELECT 2;
SELECT COUNT(*), COUNT(DISTINCT ts) FROM MB90_ck45;
DROP TABLE MB90_ck45;
```

INSERT SELECT 결과는 2행, 서로 다른 시각은 1개입니다. 별도 Execute 호출에 같은 기준값이 필요하면 명시적 트랜잭션을 사용합니다.

```sql
ALTER TABLE MB90_audit_clock ADD COLUMN (
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO MB90_audit_clock(id) VALUES (3);
SELECT id, created_at, updated_at FROM MB90_audit_clock ORDER BY id;
SELECT c.name, c.default_clock
FROM M$SYS_COLUMNS c, M$SYS_TABLES t
WHERE t.id = c.table_id AND t.database_id = c.database_id
  AND t.name = 'MB90_AUDIT_CLOCK' AND c.default_clock IS NOT NULL
ORDER BY c.id;
DROP TABLE MB90_audit_clock;
```

기존 두 행에는 ALTER 시점의 값이 한 번 저장됩니다. 3번 행은 INSERT 시점입니다. 재시작이나 UPDATE로 재계산되지 않습니다.
`M$SYS_COLUMNS.DEFAULT_CLOCK`은 기본식 이름과 정밀도를 표시합니다.
