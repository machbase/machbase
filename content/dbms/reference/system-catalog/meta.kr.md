---
type: dbms
title: "M$SYS · 테이블, 인덱스와 STAGE 정의"
weight: 10
toc: true
description: DB와 소유자를 확인한 뒤 실제 입력 열, 복합 키 순서, TAG의 속성과 보존 정책을 조회합니다.
nextstep: reference/system-catalog/virtual
aliases:
  - /dbms-9.0/reference/system-catalog/meta/
---

{{< dbms-lookup "테이블 또는 열 검색" "예) M$SYS_INDEXES, IS_NOT_NULL" >}}

수집기가 `SENSOR_TAG`에서 열을 찾지 못했다면 접속한 DB와 테이블 소유자부터 확인합니다.
다른 DB에 같은 이름의 표가 있거나, 앱과 운영자가 서로 다른 계정으로 조회할 수 있습니다.
다음은 9.0에서 **정의만 읽는** 예제입니다. `SENSOR_TAG`를 실제 테이블 이름으로 바꾸세요.

```sql
SELECT database_name, user_id, name, type
FROM m$sys_tables
WHERE name = 'SENSOR_TAG'
ORDER BY database_id, user_id;
```

| 결과 | 다음 확인 |
|---|---|
| 0행 | 현재 DB, 객체 이름과 조회 권한을 확인합니다. 아직 실습 테이블을 만들지 않았으면 0행이 정상입니다. |
| 같은 이름이 여러 행 | `DATABASE_NAME`과 `USER_ID`로 대상을 좁힙니다. 다른 소유자의 동명 테이블을 섞지 마세요. |
| TYPE이 6 | TAG의 관측 컬럼과 현재 속성의 위치를 [메타 테이블 연결](#tag90)에서 구분합니다. |
| ID 열에 값을 넣어야 할지 모름 | [키와 자동 번호](#keys90) 또는 [기존 테이블 조회](#read-existing-keys)에서 확인합니다. |

{{< dbms_since >}}

`M$` 메타 테이블은 DDL을 반영하는 읽기 전용 목록입니다.
8.7부터 Standard에서 여러 데이터베이스를 사용할 때는 두 목록에 공통으로 제공되는
`DATABASE_ID`, `TABLESPACE_ID`와 상위 객체 ID를 함께 대조합니다.
논리 DB와 물리 테이블스페이스의 번호를 서로 대체할 수 없습니다.
[다중 데이터베이스의 접속 범위](/kr/dbms/operations/admin/multi-database/)에서 현재 DB를 확인하세요.

## 키와 입력 필수 컬럼 찾기 {#keys90}

{{< dbms_since "v9.0.0" >}}

`M$SYS_COLUMNS`의 세 플래그는 1이면 해당 속성이 설정된 것입니다.
아래는 **테이블과 인덱스를 만들고 같은 테이블을 삭제하는 독립 실습**입니다.
기존 DB를 점검 중이라면 [읽기 전용 예제](#read-existing-keys)로 이동하세요.
`DOC90_DEVICE`와 `DOC90_LABEL`이 없는 실습 DB에서 순서대로 실행하고,
생성 단계가 실패하면 `DROP TABLE`을 실행하지 마세요.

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

| 열 | 기본 키 | NOT NULL | 자동 번호 | 입력할 때 |
|---|---:|---:|---:|---|
| `ID` | 1 | 1 | 1 | 번호를 발급받으려면 생략 |
| `LABEL` | 0 | 1 | 0 | 이 정의에는 기본값이 없으므로 반드시 전달 |
| `NOTE` | 0 | 0 | 0 | 생략 가능 |

`IS_NOT_NULL`은 저장될 값에 대한 제약입니다. 자동 번호, 기본값과 현재 시각 기본값의 유무까지 확인해야
애플리케이션에서 어떤 열을 생략할 수 있는지 결정할 수 있습니다.

`M$SYS_INDEXES.RDB_KIND`는 기본 키에 PRIMARY, 고유 인덱스에 UNIQUE, 일반 인덱스에 NULL을 반환합니다. 인덱스 이름 대신 이 값을 확인합니다. 복합 키 순서는 `M$SYS_INDEX_COLUMNS.ORDINAL_POSITION`으로 확인합니다.

IS_PRIMARY_KEY는 복합 키의 모든 구성 컬럼과 TAG 이름에서 1입니다. IS_NOT_NULL은 명시한 제약 외에 기본 키, TAG 이름, BASETIME,
SUMMARIZED도 포함합니다. 자동 증가 컬럼에 NULL을 보내면 번호를 생성할 수 있으며 이 속성은 저장된 값에 적용됩니다. LOOKUP의 SEQUENCE는 자동 증가
플래그를 설정하지 않습니다.

### 기존 테이블에서 열의 역할 확인하기 {#read-existing-keys}

다음 조회는 비슷한 이름의 테이블을 구분하면서 사용자 컬럼의 속성만 보여 줍니다.
필요할 때는 위에서 확인한 DB 이름과 소유자 조건도 추가하세요.

```sql
SELECT t.database_name, t.user_id, t.name AS table_name,
       c.id, c.name AS column_name, c.is_primary_key, c.is_not_null,
       c.is_auto_increment, c.nextval
FROM m$sys_tables t JOIN m$sys_columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'SENSOR_TAG'
  AND c.name NOT IN ('_ARRIVAL_TIME','_RID')
ORDER BY t.database_id, t.user_id, c.id;
```

예를 들어 이름, 시간, `SUMMARIZED` 측정값으로 구성된 TAG에서는 이름에만 `IS_PRIMARY_KEY=1`,
세 컬럼 모두 `IS_NOT_NULL=1`이 표시됩니다. 이름과 시각이 다른 관측 행의 수는 여기서 알 수 없습니다.

#### 자동 번호와 재시작

`NEXTVAL`만 보고 다음에 저장될 ID를 확정하지 마세요.
메타데이터를 읽어도 번호는 예약되지 않습니다. 특히 TRANSACTION에서는 행이 이미 있어도
표시된 `NEXTVAL`이 0일 수 있습니다.

| 자동 번호 사용 예 | 1·2번을 입력하고 서버를 정상 재시작한 뒤 | 다음 입력 ID |
|---|---|---:|
| [LOOKUP](/kr/dbms/tables/lookup/create-alter-drop/#create-lookup-auto-increment) | 기존 2행 유지 | 3 |
| [VOLATILE](/kr/dbms/tables/volatile/create-alter-drop/) | 정의는 유지, 데이터는 0행 | 1 |
| [TRANSACTION](/kr/dbms/tables/transaction/create-alter-drop/) | 확정한 2행 유지 | 3 |

위 표는 다른 입력이 없는 독립 실습의 결과입니다. 운영 서버에서 확인하려고 재시작하지 마세요.
실제로 할당된 값은 [삽입 결과 ID](/kr/dbms/sql/rowid/)로 확인하세요.

### TAG 메타 테이블 {#tag90}

```sql
SELECT t.name, x.table_id, x.meta_table_id
FROM M$SYS_TABLES t, M$SYS_TAG_TABLES x
WHERE t.database_id = x.database_id AND t.id = x.table_id;
```

`M$SYS_TAG_TABLES`는 TAG 테이블당 한 행입니다. 센서를 100개 등록했다고 여기에 100행이
생기지는 않습니다. 센서마다 등록된 위치나 단위는 [TAG METADATA](/kr/dbms/tables/tag/tag-metadata/#metadata-query-tag)에서 확인합니다.
아래 `COLUMN_ROLE`로는 사용자 컬럼의 역할을 구분합니다. 여러 DB를 조회할 때는 `DATABASE_ID`도 함께 확인하세요.

```sql
SELECT x.table_id, x.column_id, x.meta_column_id, x.column_role
FROM M$SYS_TAG_COLUMNS x
ORDER BY x.table_id, x.column_id;
```

`COLUMN_ID`는 원본 TAG 컬럼, `META_COLUMN_ID`는 내부 META 컬럼입니다. `TAG_NAME`은 센서 이름, `METADATA`는 사용자 메타 컬럼을 표시합니다. 같은 센서의 측정 행은 이름이 반복될 수 있습니다.

| 찾는 항목 | 기준이 되는 열 |
|---|---|
| 원본 TAG와 등록 정보의 연결 | `M$SYS_TAG_TABLES`의 `DATABASE_ID`, `TABLE_ID`, `META_TABLE_ID` |
| 센서 이름과 사용자 속성 분리 | `M$SYS_TAG_COLUMNS`의 `COLUMN_ROLE`, `COLUMN_ID`, `META_COLUMN_ID` |
| 속성 인덱스의 원본 열 | `META_TABLE_ID`와 `META_COLUMN_ID`로 인덱스의 `TABLE_ID`와 `COL_ID`를 연결. [전체 예제](#tag-join90) 참조 |

`M$SYS_TAG_COLUMNS`에는 `DATABASE_ID`와 `TABLE_ID`도 있습니다.
테이블이 다른데 `COLUMN_ID`만 같은 경우에는 같은 컬럼으로 볼 수 없습니다.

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
| [M$SYS_STAGES](#stages) | STAGE 정의와 실효 권한 |
| [M$SYS_STAGE_GRANTS](#stage-grants) | STAGE별 권한 부여 내역 |
| [M$SYS_STAGE_USAGE](#stage-usage) | 관리형 저장 공간 사용량 |
| `M$SYS_VIEWS` | 뷰 정의 SQL 텍스트 |
| `M$SYS_USER_ACCESS` | 데이터베이스와 테이블별 사용자 권한. DFQ 읽기 권한 확인은 [DFQ 권한 확인](/kr/dbms/operations/security/privileges/#dfq-권한-확인) 참고 |
| `M$RETENTION` | Retention Policy 정보 |
| `M$TABLES` | M$ 메타 테이블 자체 목록 |
| `M$COLUMNS` | M$ 메타 테이블의 컬럼 목록 |

### 메타 테이블 자체의 컬럼 이름 확인

스키마 이름을 잘못 입력했는지 확인할 때는 `M$TABLES`와 `M$COLUMNS`에서 **메타 테이블의 구조**를 읽습니다.
`M$SYS_TABLES`와 `M$SYS_COLUMNS`는 사용자가 만든 업무 테이블의 정의를 읽을 때 사용하세요.

```sql
SELECT t.name AS view_name, c.id, c.name AS column_name
FROM m$tables t JOIN m$columns c
  ON c.database_id = t.database_id
 AND c.tablespace_id = t.tablespace_id
 AND c.table_id = t.id
WHERE t.name = 'M$SYS_INDEX_COLUMNS'
  AND c.name IN ('TABLE_ID','INDEX_ID','COL_ID','ORDINAL_POSITION','NAME')
ORDER BY c.id;
```

이 쿼리의 결과는 다섯 열의 **이름**입니다. 실제 테이블에서 만든 인덱스가 다섯 개라는 의미는 아닙니다.

| 메타 테이블 목록 | 알아볼 수 있는 항목 |
|---|---|
| `M$TABLES` | `NAME`, `TYPE`, `DATABASE_ID`, `TABLESPACE_ID`, `DATABASE_NAME`, `ID`, `USER_ID`, `COLCOUNT`, `FLAG` |
| `M$COLUMNS` | `NAME`, `TYPE`, `DATABASE_ID`, `TABLESPACE_ID`, `ID`, `LENGTH`, `PRECISION`, `SCALE`, `TABLE_ID`, `FLAG` |
| `M$COLUMNS`의 추가 항목 | `PART_PAGE_COUNT`, `PAGE_VALUE_COUNT`, `MINMAX_CACHE_SIZE`, `MAX_CACHE_PART_COUNT`, `NEXTVAL`, `EMBEDDING_SPACE`. 일부 열은 빌드와 타입에 따라 의미가 다릅니다. |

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
| `DATABASE_NAME` | VARCHAR | 해당 논리 데이터베이스 이름 |
| `COLCOUNT` | INTEGER | 관리용 숨김 열을 포함할 수 있는 컬럼 수 |
| `FLAG` | INTEGER | 서브 타입 (1: Tag Data, 2: Rollup, 4: Tag Meta, 8: Tag Stat) |

`COLCOUNT`로 `INSERT` 값의 개수를 정하지 마세요. 이름·시각·측정값 세 열을 직접 선언한 TAG도
내부 `_RID`가 포함돼 `COLCOUNT`가 4로 보일 수 있습니다.

**TYPE 값과 테이블 유형**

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
| `ID` | INTEGER | 해당 테이블 안의 컬럼 식별자. 인덱스의 `COL_ID`와 비교 |
| `LENGTH` | INTEGER | 컬럼 최대 길이 |
| `PRECISION` | INTEGER | DECIMAL 등의 전체 자릿수 |
| `SCALE` | INTEGER | 소수점 아래 자릿수 |
| `FLAG` | INTEGER | 컬럼 속성 플래그. 키와 NULL 허용은 명시적인 속성 열을 우선 확인 |
| `PAGE_VALUE_COUNT` | INTEGER | 페이지당 값 수 |
| `MAX_CACHE_PART_COUNT` | INTEGER | 캐시할 수 있는 파티션 수 관련 설정 |
| `EMBEDDING_SPACE` | VARCHAR | VECTOR 지원 빌드의 임베딩 공간 이름 |
| `PART_PAGE_COUNT` | INTEGER | 파티션당 페이지 수 |
| `MINMAX_CACHE_SIZE` | LONG | MIN-MAX 캐시 크기 |
| `DEFAULT_CLOCK` | VARCHAR(31) | {{< dbms_since "v9.0.0" >}} `CURRENT_TIMESTAMP(3)`, `CURRENT_DATE`, `LOCALTIME(6)` |
| `IS_PRIMARY_KEY` | INTEGER | {{< dbms_since "v9.0.0" >}} 기본 키 컬럼이면 1 |
| `IS_NOT_NULL` | INTEGER | {{< dbms_since "v9.0.0" >}} NULL을 허용하지 않으면 1 |
| `IS_AUTO_INCREMENT` | INTEGER | {{< dbms_since "v9.0.0" >}} 자동 증가이면 1 |
| `NEXTVAL` | LONG | [테이블별 의미](/kr/dbms/tables/lookup/sequence-column/) |

## M$SYS_INDEXES

인덱스 정의를 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `NAME` | VARCHAR | 인덱스 이름 |
| `TYPE` | INTEGER | 인덱스 타입 |
| `TABLE_ID` | LONG | 소속 테이블 식별자 |
| `DATABASE_ID` | LONG | 논리 데이터베이스 식별자 |
| `TABLESPACE_ID` | LONG | 물리 tablespace 식별자 |
| `ID` | LONG | 해당 인덱스의 식별자 |
| `COLCOUNT` | INTEGER | 인덱스 컬럼 수 |
| `PART_VALUE_COUNT` | INTEGER | 파티션당 값 수 |
| `KEY_COMPRESS` | INTEGER | 키 압축 설정 |
| `PAGE_SIZE` | INTEGER | 인덱스 페이지 크기 |
| `MAX_KEYWORD_SIZE` | SHORT | KEYWORD 인덱스의 키워드 길이 설정 |
| `BITMAP_ENCODE` | SHORT | BITMAP 인덱스의 인코딩 설정 |
| `RDB_KIND` | VARCHAR | {{< dbms_since "v9.0.0" >}} PRIMARY, UNIQUE, NULL |
| `MAX_LEVEL` | INTEGER | 최대 LSM 레벨 |

## M$SYS_INDEX_COLUMNS

복합 키에서 `ORDINAL_POSITION`이 1인 열이 첫 번째입니다. `COL_ID`는 원본 테이블의 열 식별자라
인덱스 키의 순서와 다를 수 있습니다. 예를 들어 원본 순서가 `a, b`이고 키를 `(b, a)`로 정의했다면
첫 번째 키는 `b`입니다.

| 컬럼 | 타입 | 확인할 내용 |
|---|---|---|
| `DATABASE_ID` | LONG | 논리 DB 구분 |
| `TABLESPACE_ID` | LONG | 물리 테이블스페이스 구분 |
| `TABLE_ID` | LONG | 인덱스가 걸린 테이블 |
| `INDEX_ID` | LONG | `M$SYS_INDEXES.ID`에 해당하는 인덱스 |
| `INDEX_TYPE` | INTEGER | 인덱스 종류 |
| `COL_ID` | INTEGER | `M$SYS_COLUMNS.ID`에 해당하는 열 |
| `NAME` | VARCHAR | 구성 컬럼 이름 |
| `TYPE` | INTEGER | 구성 컬럼 타입 |
| `ORDINAL_POSITION` | SHORT | 인덱스 안에서 1부터 시작하는 순서 |

한 인덱스가 여러 열에 걸리면 구성 열별로 한 행씩 나옵니다. `INDEX_ID` 하나로만 연결하면
다른 DB나 테이블의 동명 컬럼이 섞일 수 있습니다. [다중 DB 예제](#catalog-index-join)를 사용하세요.

### 테이블스페이스와 저장 위치

| 메타 테이블 | 확인할 열과 의미 |
|---|---|
| `M$SYS_TABLESPACES` | `NAME`, `ID`, `DISK_COUNT`로 이름과 테이블스페이스 번호, 연결된 디스크 수 확인 |
| `M$SYS_TABLESPACE_DISKS` | `TABLESPACE_ID`를 위의 `ID`에 연결. `ID`, `NAME`, `PATH`, `IO_THREAD_COUNT`, `VIRTUAL_DISK_COUNT`로 디스크별 구성 확인 |
| `M$SYS_TABLE_PROPERTY` | `ID`, `NAME`, `VALUE`로 테이블별 속성 확인. 서버 공통값은 [V$PROPERTY](/kr/dbms/reference/system-catalog/virtual/#vproperty)에서 확인 |

## M$SYS_USERS

등록된 사용자 목록을 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `USER_ID` | INTEGER | 사용자 식별자 |
| `NAME` | VARCHAR | 사용자 이름 |
| `PWD_POLICY_LEVEL` | INTEGER | 비밀번호 정책 수준 |
| `VALID_BEFORE` | VARCHAR | 계정 유효 기간 |

### 뷰와 계정의 접근 범위

| 메타 테이블 | 구분할 항목 |
|---|---|
| `M$SYS_VIEWS` | `DB_NAME`·`USER_NAME`·`VIEW_NAME`으로 대상 뷰를 식별하고 `VIEW_SQL`에서 원본 객체 확인 |
| `M$SYS_USER_ACCESS` | `DATABASE_ID`·`DB_NAME`과 `USER_NAME`·`OWNER_NAME`·`TABLE_NAME`으로 부여받은 계정과 소유자를 구분. `PRIV`는 권한 정보 |

특정 사용자가 테이블을 읽는 권한과 서버 측 파일을 읽는 권한은 별도입니다.
파일 경로와 원격 주소 권한은 [DFQ 권한 확인](/kr/dbms/operations/security/privileges/#dfq-권한-확인)을 참고하세요.
조회 결과를 전달할 때는 계정 이름과 뷰 정의에 들어 있는 업무 정보를 가리세요.

## M$SYS_STAGES {#stages}

{{< dbms_since "v9.0.0" >}} Standard Edition

인스턴스에서 실행 계정에 보이는 [STAGE](/kr/dbms/stage/)입니다. CAN_READ와 CAN_WRITE는 DB 권한입니다. 저장소 연결과 접근 가능 여부는 따로 확인하세요.

| 컬럼명 | 타입 | 설명 |
|---|---|---|
| `STAGE_ID` | LONG | 등록 식별자. 같은 이름으로 다시 등록하면 변경 |
| `OWNER_ID` | LONG | 소유자 ID |
| `OWNER_NAME` | VARCHAR | STAGE 소유자 |
| `NAME` | VARCHAR | STAGE 이름 |
| `PROVIDER` | VARCHAR | 저장소 종류. 예를 들어 LOCAL 또는 S3 |
| `ACCESS_MODE` | VARCHAR | READ ONLY 또는 READ WRITE |
| `LOCATION` | VARCHAR | 등록한 기준 위치. SYS와 소유자만 확인 가능 |
| `PROFILE` | VARCHAR | S3 프로필 이름. SYS와 소유자만 확인 가능 |
| `CAN_READ` | INTEGER | 현재 실행 계정의 읽기 가능 여부 |
| `CAN_WRITE` | INTEGER | 현재 실행 계정의 쓰기 가능 여부 |
| `COMMENT` | VARCHAR | 등록할 때 입력한 설명 |
| `CREATED_TIME` | DATETIME | 생성 시각 |
| `MODIFIED_TIME` | DATETIME | 마지막 변경 시각 |
| `ENABLED` | INTEGER | 활성 상태. 0이면 SYS도 파일 접근 불가 |
| `STAGE_TYPE` | VARCHAR | USER, INTERNAL, EXTERNAL |

```sql
SELECT OWNER_NAME, NAME, STAGE_TYPE, PROVIDER, ENABLED, ACCESS_MODE, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES ORDER BY OWNER_NAME, NAME;
```

[파일 작업](/kr/dbms/stage/privileges/#changes) 전에 쓸 수 있는 STAGE를 찾습니다. 이 중 `CAN_READ=0`인 위치에서도 파일 삭제가 가능하지만 이름 변경에는 READ도 필요합니다.

```sql
SELECT OWNER_NAME, NAME, PROVIDER, CAN_READ
FROM M$SYS_STAGES WHERE CAN_WRITE = 1 ORDER BY OWNER_NAME, NAME;
```

## M$SYS_STAGE_GRANTS {#stage-grants}

{{< dbms_since "v9.0.0" >}} Standard Edition

명시적으로 부여한 권한마다 한 행을 반환합니다. SYS와 소유자는 해당 STAGE의 모든 부여 내역을, 다른 사용자는 자신이 받은 권한만 봅니다. 소유자 자격으로 사용하는 권한은 별도 행이 없습니다.

| 컬럼명 | 타입 | 설명 |
|---|---|---|
| `STAGE_ID` | LONG | 권한을 부여한 STAGE의 식별자 |
| `OWNER_NAME` | VARCHAR | STAGE 소유자 |
| `STAGE_NAME` | VARCHAR | STAGE 이름 |
| `GRANTOR_NAME` | VARCHAR | 권한을 부여한 계정 |
| `GRANTEE_NAME` | VARCHAR | 권한을 받은 계정 |
| `PRIVILEGE` | VARCHAR | 명시적으로 부여한 READ 또는 WRITE |
| `GRANTED_TIME` | DATETIME | 권한 부여 시각 |

```sql
SELECT S.OWNER_NAME, S.NAME, S.ENABLED, S.ACCESS_MODE,
       G.GRANTEE_NAME, G.PRIVILEGE
FROM M$SYS_STAGES S JOIN M$SYS_STAGE_GRANTS G
  ON S.STAGE_ID = G.STAGE_ID
WHERE S.OWNER_NAME = 'SYS' AND S.NAME = 'REPORTS'
ORDER BY G.GRANTEE_NAME, G.PRIVILEGE;
```

[첫 실습](/kr/dbms/stage/quick-start/) 직후에는 ANALYST의 READ와 WRITE가 각각 한 행입니다. 모드를 READ ONLY로 바꿔도 WRITE 기록은 남습니다. `CAN_WRITE`는 이 조회를 실행하는 계정 기준이므로 ANALYST의 실효 권한은 ANALYST로 접속해서 확인하세요.

## M$SYS_STAGE_USAGE {#stage-usage}

{{< dbms_since "v9.0.0" >}} Standard Edition

```sql
SELECT OWNER_ID, USED_BYTES, RESERVED_BYTES, USER_QUOTA, TOTAL_QUOTA
FROM M$SYS_STAGE_USAGE ORDER BY OWNER_ID;
```

모든 열은 LONG입니다. OWNER_ID는 소유자 ID, 나머지는 순서대로 사용량·예약량·사용자 한도·전체 한도(바이트)입니다. SYS는 소유자별, 일반 계정은 자신의 합계만 봅니다. [관리형 저장 공간](/kr/dbms/stage/usage/)

## M$RETENTION

Retention Policy 정보를 조회합니다.

| 컬럼명 | 타입 | 설명 |
|--------|------|------|
| `USER_ID` | INTEGER | 정책 소유자의 ID |
| `POLICY_NAME` | VARCHAR | 정책 이름 |
| `DURATION` | LONG | 보존 기간 (초) |
| `INTERVAL` | LONG | 삭제 실행 주기 (초) |

`DURATION`과 `INTERVAL`은 SQL 구문에도 쓰입니다. 아래처럼 **큰따옴표**로 컬럼 이름을 감싸세요.
따옴표를 생략하면 `ERR-02010`이 발생할 수 있습니다.

```sql
SELECT policy_name, "DURATION", "INTERVAL" FROM m$retention ORDER BY policy_name;

SELECT database_name, table_name, policy_name, state, last_deleted_time
FROM v$retention_job
ORDER BY database_name, table_name;
```

예를 들어 `DURATION=86400`, `INTERVAL=60`은 1일간 보존하고 1분 간격으로 정리하는 정책입니다.
첫 조회에 정책이 있어도 두 번째 조회에 해당 테이블이 없으면 연결 여부부터 점검하세요.
작업이 `WAITING`이고 `LAST_DELETED_TIME`이 NULL이면 아직 첫 처리를 기다릴 수 있습니다.
[LOG의 보관 정책 실습](/kr/dbms/tables/log/operations-lifecycle/#retention-log-policy)으로 두 결과를 비교하세요.

## SQL 예제

아래 예제에서 테이블 이름과 연결 계정을 실제 대상에 맞추세요.
같은 이름의 객체가 여러 개라면 이 페이지 첫 조회에서 DB 이름과 소유자를 구분한 뒤 진행합니다.
컬럼 목록에는 숨김 열이 포함될 수 있으므로 입력 대상만 보려면 [사용자 열 조회](#read-existing-keys)를 참고하세요.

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

```

<a id="catalog-index-join"></a>

### 같은 이름의 테이블이 있을 때 인덱스 구성 확인

```sql
SELECT t.database_name, t.user_id, t.name AS table_name,
       i.name AS index_name, k.name AS column_name,
       k.index_type, i.rdb_kind, k.ordinal_position
FROM m$sys_tables t
JOIN m$sys_indexes i
  ON i.database_id = t.database_id
 AND i.tablespace_id = t.tablespace_id
 AND i.table_id = t.id
JOIN m$sys_index_columns k
  ON k.database_id = i.database_id
 AND k.tablespace_id = i.tablespace_id
 AND k.table_id = i.table_id
 AND k.index_id = i.id
WHERE t.name = 'SENSOR_TAG'
ORDER BY t.database_id, t.user_id, i.name, k.ordinal_position;
```

9.0의 `RDB_KIND`가 NULL이어도 일반 인덱스가 있을 수 있습니다.
TAG 원본의 메타 속성 인덱스가 목적이면 [META 테이블 연결](#tag-join90)을 확인하세요.

### 저장소·사용자·정책 목록

```sql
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
