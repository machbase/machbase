---
type: dbms-v2
title: M$SYS · 스키마와 키 정보
weight: 10
toc: true
original: /kr/dbms/reference/system-catalog/meta/
description: 테이블 목록을 얻은 뒤 소유자, 테이블과 열의 ID로 관계를 확인합니다.
---

{{< v2-lookup "테이블 또는 열 검색" "예) M$SYS_INDEXES, IS_NOT_NULL" >}}

이름이 같아도 소유자가 다른 객체일 수 있습니다. 실제 앱과 같은 계정에서 조회한 결과인지 확인합니다.

{{< dbms_since >}}

메타 테이블은 `M$` 접두사를 가지며 Machbase 스키마 정보(테이블 정의, 컬럼, 인덱스, 사용자 등)를 조회합니다. DDL 명령 실행 결과가 자동으로 반영되며 읽기 전용입니다.

8.7.0 Standard Edition의 다중 데이터베이스에서는 catalog-local metadata를 조인할 때
`DATABASE_ID`, `TABLESPACE_ID`와 parent object ID를 함께 사용해야 합니다. 논리
`DATABASE_ID`와 물리 `TABLESPACE_ID`는 서로 대체할 수 없습니다. database 운영 경계는
[다중 데이터베이스 운영 가이드](/kr/dbms-v2/operations/admin/multi-database/)를
참고하십시오.

## 키와 입력 필수 컬럼 찾기 {#keys90}

{{< dbms_since "v9.0.0" >}}

새 이름으로 다음 예제를 실행합니다. `M$SYS_COLUMNS`의 세 플래그는 1이면 해당 속성이 설정된 것입니다. ID는 자동으로 채워지고 LABEL은 필수이며 NOTE는
생략할 수 있습니다.

```sql
CREATE LOOKUP TABLE doc90_device (
    id LONG PRIMARY KEY AUTO_INCREMENT, label VARCHAR(40) NOT NULL, note VARCHAR(80)
);
CREATE INDEX doc90_label ON doc90_device(label);
SELECT c.name, c.is_primary_key, c.is_not_null, c.is_auto_increment, c.nextval
FROM M$SYS_TABLES t, M$SYS_COLUMNS c
WHERE t.database_id = c.database_id AND t.id = c.table_id
  AND t.name = 'DOC90_DEVICE' AND c.name IN ('ID','LABEL','NOTE')
ORDER BY c.id;
SELECT i.name, i.rdb_kind, k.ordinal_position, k.name
FROM M$SYS_TABLES t, M$SYS_INDEXES i, M$SYS_INDEX_COLUMNS k
WHERE t.database_id = i.database_id AND t.id = i.table_id
  AND i.database_id = k.database_id AND i.table_id = k.table_id
  AND i.id = k.index_id AND t.name = 'DOC90_DEVICE'
ORDER BY i.name, k.ordinal_position;
DROP TABLE doc90_device;
```

`M$SYS_INDEXES.RDB_KIND`는 기본 키에 PRIMARY, 고유 인덱스에 UNIQUE, 일반 인덱스에 NULL을 반환합니다. 인덱스 이름 대신 이 값을 확인합니다. 복합 키 순서는 `M$SYS_INDEX_COLUMNS.ORDINAL_POSITION`으로 확인합니다.

IS_PRIMARY_KEY는 복합 키의 모든 구성 컬럼과 TAG 이름에서 1입니다. IS_NOT_NULL은 명시한 제약 외에 기본 키, TAG 이름, BASETIME,
SUMMARIZED도 포함합니다. 자동 증가 컬럼에 NULL을 보내면 번호를 생성할 수 있으며 이 속성은 저장된 값에 적용됩니다. LOOKUP의 SEQUENCE는 자동 증가
플래그를 설정하지 않습니다.

### TAG 메타 테이블 {#tag90}

```sql
SELECT t.name, x.table_id, x.meta_table_id
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x
WHERE t.database_id = x.database_id AND t.id = x.table_id;
```

`M$SYS_TAG_TABLES`는 TAG마다 한 행을 반환합니다. `M$SYS_TAG_COLUMNS`의 `COLUMN_ROLE`로 사용자 컬럼의 역할을 구별합니다. 여러 데이터베이스에서 조회할 때는 DATABASE_ID도 조인 조건에 포함합니다.

```sql
SELECT x.table_id, x.column_id, x.meta_column_id, x.column_role
FROM M$SYS_TAG_COLUMNS x
ORDER BY x.table_id, x.column_id;
```

`COLUMN_ID`는 원본 TAG 컬럼, `META_COLUMN_ID`는 내부 META 컬럼입니다. `TAG_NAME`은 센서 이름, `METADATA`는 사용자 메타 컬럼을 표시합니다. 같은 센서의 측정 행은 이름이 반복될 수 있습니다.

## 메타 테이블 목록

| 테이블 이름 | 설명 |
|------------|------|
| `M$SYS_TABLES` | 사용자가 생성한 테이블 목록과 타입 |
| `M$SYS_TABLE_PROPERTY` | 테이블에 적용된 속성 정보 |
| `M$SYS_COLUMNS` | 테이블 컬럼 정의 (타입, 길이 등) |
| `M$SYS_INDEXES` | 인덱스 정의 |
| `M$SYS_INDEX_COLUMNS` | [인덱스 구성과 순서](#keys90) |
| `M$SYS_TAG_TABLES` | [TAG와 META 테이블](#tag90) |
| `M$SYS_TAG_COLUMNS` | [원본과 META 컬럼](#tag90) |
| `M$SYS_TABLESPACES` | 테이블스페이스 목록 |
| `M$SYS_TABLESPACE_DISKS` | 테이블스페이스가 사용하는 디스크 경로 |
| `M$SYS_USERS` | 등록된 사용자 목록 |
| `M$SYS_VIEWS` | 뷰 정의 SQL 텍스트 |
| `M$SYS_USER_ACCESS` | 데이터베이스와 테이블별 사용자 권한. DFQ 읽기 권한 확인은 [DFQ 권한 확인](/kr/dbms-v2/operations/security/privileges/#dfq-권한-확인) 참고 |
| `M$RETENTION` | Retention Policy 정보 |
| `M$TABLES` | M$ 메타 테이블 자체 목록 |
| `M$COLUMNS` | M$ 메타 테이블의 컬럼 목록 |

## M$SYS_TABLES

사용자가 생성한 테이블의 목록과 타입을 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `NAME` | VARCHAR | 테이블 이름 |
| `TYPE` | INTEGER | 테이블 타입 |
| `ID` | LONG | 테이블 식별자 |
| `DATABASE_ID` | LONG | 논리 데이터베이스 식별자 |
| `TABLESPACE_ID` | LONG | 물리 tablespace 식별자 |
| `USER_ID` | INTEGER | 테이블 생성 사용자 식별자 |
| `COLCOUNT` | INTEGER | 컬럼 수 |
| `FLAG` | INTEGER | 서브 타입 (1: Tag Data, 2: Rollup, 4: Tag Meta, 8: Tag Stat) |

**TYPE 값 의미:**

| 값 | 테이블 타입 |
|----|------------|
| `0` | Log 테이블 |
| `1` | Fixed 테이블 |
| `3` | Volatile 테이블 |
| `4` | Lookup 테이블 |
| `5` | Key Value 테이블 |
| `6` | Tag 테이블 |
| `7` | View |
| `8` | TRANSACTION 테이블 |

## M$SYS_COLUMNS

테이블 컬럼의 정의를 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `NAME` | VARCHAR | 컬럼명 |
| `TYPE` | INTEGER | 컬럼 데이터 타입 |
| `TABLE_ID` | LONG | 소속 테이블 식별자 |
| `DATABASE_ID` | LONG | 논리 데이터베이스 식별자 |
| `TABLESPACE_ID` | LONG | 물리 tablespace 식별자 |
| `LENGTH` | INTEGER | 컬럼 최대 길이 |
| `PART_PAGE_COUNT` | INTEGER | 파티션당 페이지 수 |
| `MINMAX_CACHE_SIZE` | LONG | MIN-MAX 캐시 크기 |
| `DEFAULT_CLOCK` | VARCHAR(31) | {{< dbms_since "v9.0.0" >}} `CURRENT_TIMESTAMP(3)`, `CURRENT_DATE`, `LOCALTIME(6)` |
| `IS_PRIMARY_KEY` | INTEGER | {{< dbms_since "v9.0.0" >}} 기본 키 컬럼이면 1 |
| `IS_NOT_NULL` | INTEGER | {{< dbms_since "v9.0.0" >}} NULL을 허용하지 않으면 1 |
| `IS_AUTO_INCREMENT` | INTEGER | {{< dbms_since "v9.0.0" >}} 자동 증가이면 1 |
| `NEXTVAL` | LONG | [테이블별 의미](/kr/dbms-v2/tables/lookup/sequence-column/) |

## M$SYS_INDEXES

인덱스 정의를 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `NAME` | VARCHAR | 인덱스 이름 |
| `TYPE` | INTEGER | 인덱스 타입 |
| `TABLE_ID` | LONG | 소속 테이블 식별자 |
| `DATABASE_ID` | LONG | 논리 데이터베이스 식별자 |
| `TABLESPACE_ID` | LONG | 물리 tablespace 식별자 |
| `COLCOUNT` | INTEGER | 인덱스 컬럼 수 |
| `RDB_KIND` | VARCHAR | {{< dbms_since "v9.0.0" >}} PRIMARY, UNIQUE, NULL |
| `MAX_LEVEL` | INTEGER | 최대 LSM 레벨 |

## M$SYS_USERS

등록된 사용자 목록을 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `USER_ID` | INTEGER | 사용자 식별자 |
| `NAME` | VARCHAR | 사용자 이름 |
| `PWD_POLICY_LEVEL` | INTEGER | 비밀번호 정책 수준 |
| `VALID_BEFORE` | VARCHAR | 계정 유효 기간 |

## M$RETENTION

Retention Policy 정보를 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `POLICY_NAME` | VARCHAR | 정책 이름 |
| `DURATION` | LONG | 보존 기간 (초) |
| `INTERVAL` | LONG | 삭제 실행 주기 (초) |

## SQL 예제

```sql
-- 전체 테이블 목록 (타입 포함)
SELECT name, type, colcount
  FROM m$sys_tables
 ORDER BY name;

-- Tag 테이블만 조회 (type = 6)
SELECT name FROM m$sys_tables WHERE type = 6;

-- 특정 테이블의 컬럼 목록
SELECT c.name AS col_name, c.type AS col_type, c.length
  FROM m$sys_columns c
  JOIN m$sys_tables  t
    ON c.database_id = t.database_id
   AND c.tablespace_id = t.tablespace_id
   AND c.table_id = t.id
 WHERE t.name = 'SENSOR_TAG'
 ORDER BY c.id;

-- 특정 테이블의 인덱스 목록
SELECT i.name AS idx_name, i.type AS idx_type, i.colcount
  FROM m$sys_indexes i
  JOIN m$sys_tables  t
    ON i.database_id = t.database_id
   AND i.tablespace_id = t.tablespace_id
   AND i.table_id = t.id
 WHERE t.name = 'SENSOR_TAG';

-- 인덱스를 구성하는 컬럼 확인
SELECT ic.name AS col_name, ic.index_type
  FROM m$sys_index_columns ic
  JOIN m$sys_indexes i ON ic.index_id = i.id
  JOIN m$sys_tables  t ON i.table_id = t.id
 WHERE t.name = 'SENSOR_TAG';

-- 테이블스페이스 디스크 경로 확인
SELECT ts.name AS tbs_name, d.path, d.io_thread_count
  FROM m$sys_tablespace_disks d
  JOIN m$sys_tablespaces ts ON d.tablespace_id = ts.id;

-- 사용자 목록 조회
SELECT user_id, name, pwd_policy_level, valid_before
  FROM m$sys_users;

-- Retention Policy 목록
SELECT * FROM m$retention;
```

> 메타 테이블은 읽기 전용입니다. `INSERT`, `UPDATE`, `DELETE` 명령은 오류를 반환합니다. 스키마 변경은 `CREATE TABLE`, `ALTER TABLE`, `DROP TABLE` 등의 DDL 명령을 사용합니다.

## TAG 인덱스의 원본 컬럼 찾기 {#tag-join90}

{{< dbms_since "v9.0.0" >}}

MACHBASEDB에서 SYS로 실행하는 실습입니다. 내부 테이블 이름은 ID 관계로 찾습니다. 다른 소유자에게 같은 이름의 테이블이 있으면 USER_ID도 제한합니다.

```sql
CREATE LOOKUP TABLE MB90_meta_device (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    label VARCHAR(40) NOT NULL,
    note VARCHAR(80)
);
CREATE INDEX MB90_meta_label ON MB90_meta_device(label);
CREATE TAG TABLE MB90_meta_sensor (
    name VARCHAR(32) PRIMARY KEY,
    tm DATETIME BASETIME,
    value DOUBLE SUMMARIZED
) METADATA (site VARCHAR(20));
SELECT t.name, m.name
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x, M$SYS_TABLES m
WHERE t.database_id = x.database_id AND t.id = x.table_id
  AND m.database_id = x.database_id AND m.id = x.meta_table_id
  AND t.database_name = 'MACHBASEDB' AND t.name = 'MB90_META_SENSOR';
```

```sql
INSERT INTO MB90_meta_device(label) VALUES ('Temperature');
SELECT id, label, note FROM MB90_meta_device ORDER BY id;
```

자동 생성된 ID는 1이고 NOTE는 NULL입니다.

```sql
SELECT c.name, x.column_role, i.name, k.ordinal_position
FROM M$SYS_TABLES t, M$SYS_TAG_COLUMNS x, M$SYS_COLUMNS c,
     M$SYS_INDEXES i, M$SYS_INDEX_COLUMNS k
WHERE t.database_id = x.database_id AND t.id = x.table_id
  AND c.database_id = x.database_id AND c.table_id = x.table_id
  AND c.id = x.column_id
  AND i.database_id = x.database_id AND i.table_id = x.meta_table_id
  AND k.database_id = i.database_id AND k.table_id = i.table_id
  AND k.index_id = i.id AND k.col_id = x.meta_column_id
  AND t.database_name = 'MACHBASEDB' AND t.name = 'MB90_META_SENSOR'
ORDER BY c.id, i.name, k.ordinal_position;
```

| name | column_role | ordinal_position |
|---|---|---|
| NAME | TAG_NAME | 1 |
| SITE | METADATA | 1 |

시간, 측정값, 내부 관리 컬럼은 이 매핑에 포함되지 않습니다. 같은 센서 이름은 여러 행에 반복될 수 있습니다. 내부 META 키의 유일성을 측정 행에 적용하지 마세요. 복합
인덱스는 모든 컬럼의 매핑과 1부터 시작하는 순서를 확인합니다. Cluster에서 INDEX_ID가 0으로 겹칠 수 있어 DATABASE_ID와 TABLE_ID도 함께 비교합니다.

```sql
DROP TABLE MB90_meta_sensor;
DROP TABLE MB90_meta_device;
```

### 기존 프로그램에서 확인할 항목

기존 데이터 변환은 필요 없습니다. 기존 컬럼 순서와 FLAG는 유지됩니다. 명시적으로 컬럼을 선택하여 새 속성 추가에 대비하세요. Native 4.0.5의 JDBC와 ODBC는
새 속성을 읽습니다. 4.0.4에서는 기존 방식을 사용합니다. `getPrimaryKeys()`와 `SQLPrimaryKeys()`는 TAG 이름을 논리 키로 반환합니다.

| FLAG | PRIMARY KEY | NOT NULL | AUTO_INCREMENT | TAG_NAME |
|---|---|---|---|---|
| 8.x | `0x00400000` | `0x00800000` | `0x00100000` | `0x08000000` |
