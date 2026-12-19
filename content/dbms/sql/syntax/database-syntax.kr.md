---
type: dbms
title: "DATABASE · 생성, 선택, 삭제"
weight: 220
toc: true
description: "접속 중인 인스턴스에서 논리 데이터베이스를 선택하고 다른 데이터베이스의 테이블 이름과 권한을 확인합니다."
aliases:
  - /dbms/reference/sql/syntax/database-syntax/
  - /dbms-9.0/reference/sql/syntax/database-syntax/
---

{{< dbms_since "v8.7.0" >}}

Standard Edition에서 같은 서버를 쓰는 공장 A와 B를 서로 다른 논리 데이터베이스로 나눌 수 있습니다.
서버 인스턴스의 물리 저장소를 만들거나 삭제하는 `machadmin -c`, `machadmin -d`와 구분하세요.

| 목적 | 문장 | 실행 후 확인 |
|---|---|---|
| 공장 A의 논리 DB 생성 | `CREATE DATABASE factory_a` | [DB 목록](#현재-데이터베이스-확인)에 이름이 있는지 확인 |
| 현재 연결에서 공장 A를 선택 | `USE factory_a` | `CURRENT_DATABASE()` 결과가 `FACTORY_A` |
| 연결을 바꾸지 않고 공장 A의 로그 읽기 | `SELECT * FROM factory_a.sys.sensor_log` | 지정한 소유자의 테이블인지 확인 |
| 쓰기 작업 일시 제한 | `ALTER DATABASE factory_a READ ONLY` | 조회 가능한 상태와 변경 대상 DB 대조 |

전체 실습은 [공장별 논리 DB 운영](/kr/dbms/operations/admin/multi-database/)에서 진행합니다.
아래는 서로 다른 명령의 예시입니다.

## CREATE DATABASE

{{< sql_syntax name="database" >}}

```text
create_database_stmt ::=
    'CREATE DATABASE' ['IF NOT EXISTS'] database_name
```

`CREATE DATABASE`는 현재 인스턴스에 활성 논리 데이터베이스를 만듭니다.
새 데이터베이스의 기본 접근 모드는 `READ WRITE`입니다. 사용자와 인증 정보는
인스턴스 전체에서 공유하며, 테이블, 뷰, 인덱스와 객체 권한은 데이터베이스별로 관리합니다.

```sql
CREATE DATABASE factory_a;
CREATE DATABASE IF NOT EXISTS factory_b;
```

## ALTER DATABASE

```text
alter_database_stmt ::=
    'ALTER DATABASE' database_name ( 'READ ONLY' | 'READ WRITE' )
```

`READ ONLY` 데이터베이스는 조회할 수 있지만 쓰기 DML, append와 변경 DDL을 실행할 수
없습니다. 실행 중인 쓰기 작업을 정리한 뒤 모드를 바꾸세요.
첫 문장은 쓰기 제한에 사용하고, 두 번째는 작업을 마친 뒤 쓰기를 다시 허용할 때 실행합니다.

```sql
ALTER DATABASE factory_a READ ONLY;
ALTER DATABASE factory_a READ WRITE;
```

## DROP DATABASE

```text
drop_database_stmt ::=
    'DROP DATABASE' ['IF EXISTS'] database_name
    [ 'RESTRICT' | 'CASCADE' | 'FORCE' | 'CASCADE FORCE' | 'FORCE CASCADE' ]
```

> **삭제 전에 확인할 항목** `MACHBASEDB`와 현재 연결에서 선택한 데이터베이스는 삭제할 수 없습니다.
> `USE MACHBASEDB` 등으로 다른 활성 DB를 선택하고 `CURRENT_DATABASE()`로 전환을 확인하세요.
> 대상의 백업이 실제로 읽히는지 확인하고 해당 DB에 쓰는 앱과 작업을 정리합니다.

| 옵션 | 삭제 범위와 주의점 |
|---|---|
| `RESTRICT` | 객체나 사용하는 참조가 남아 있으면 삭제하지 않음 |
| `CASCADE` | 대상의 객체, 메타데이터, DB별 권한도 정리 |
| `FORCE` | 종료 가능한 세션, 실행 문장, 커서, 작업 참조를 정리. 연결 중인 앱에 영향 |
| `CASCADE FORCE` 또는 `FORCE CASCADE` | 객체와 참조를 모두 정리 |

삭제가 실패하면 남은 객체와 연결을 확인하세요. 원인을 모르는 상태에서 옵션을 추가해
반복 실행하면 참조 중인 데이터까지 잃을 수 있습니다.

## USE

```text
use_database_stmt ::= 'USE' ['DATABASE'] database_name
```

`USE`와 `USE DATABASE`는 현재 연결의 데이터베이스만 전환합니다.
진행 중인 트랜잭션이 있거나 마운트한 읽기 전용 백업을 선택하면 실패합니다.
아래 두 문장을 모두 실행했다면 현재 연결에서 마지막에 선택한 DB는 `FACTORY_B`입니다.

```sql
USE factory_a;
USE DATABASE factory_b;
```

## 현재 데이터베이스 확인

```sql
SELECT CURRENT_DATABASE();
SELECT DATABASE();
SELECT CURRENT_CATALOG;
SHOW CURRENT DATABASE;
SHOW DATABASES;
```

애플리케이션에서는 `CURRENT_DATABASE()`로 실제 DB를 확인합니다.
연결 옵션으로 초기 DB를 지정했거나 연결 풀에서 연결을 다시 빌린 경우에도
첫 쿼리 전에 확인하면 다른 DB에 쓰는 실수를 줄일 수 있습니다. `SHOW` 예제는 machsql에서 실행합니다.

## 객체 이름

테이블, view와 DML 대상은 다음 형식으로 지정할 수 있습니다.

```text
table_name                         -- 현재 DB, 현재 사용자
owner.table_name                   -- 현재 DB, 지정 owner
database_name.owner.table_name    -- 지정 DB, 지정 owner
```

두 부분 이름은 항상 `소유자.테이블`입니다. `factory_a.sensor_log`는 현재 DB에서
`factory_a`라는 사용자가 소유한 테이블을 가리킵니다. 다른 DB를 지정하려면
`factory_a.sys.sensor_log`처럼 세 부분을 모두 적습니다. 다음 예제에는 두 테이블이 이미 있어야 합니다.

```sql
SELECT * FROM factory_a.sys.sensor_log;
INSERT INTO factory_b.app.orders VALUES (1, 'ready');
```

다른 활성 DB를 직접 참조하려면 대상 DB의 `CONNECT`와 테이블에 필요한 DML 권한이
모두 필요합니다. 인덱스 이름, `LOAD DATA` 대상 등은 구문별 이름 제한을 따릅니다.

## 권한 구문과 database 범위

DB 권한과 테이블 권한은 서로 별개입니다. 아래 마지막 `REVOKE`는 `app_a`의 연결 권한을
회수할 때만 사용합니다.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_a;
GRANT CREATE, ALTER ON DATABASE factory_a TO deployer;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_a;
REVOKE CONNECT ON DATABASE factory_a FROM app_a;
```

마운트한 DB를 조회하려면 해당 DB의 `USAGE`와 테이블의 `SELECT`가 모두 필요합니다.
`MOUNT DATABASE`와 `UMOUNT DATABASE`를 실행하는 운영 권한은 [USER/AUTH 문법](/kr/dbms/sql/syntax/user-auth-syntax/#grant-revoke)과
[다중 데이터베이스 운영 가이드](/kr/dbms/operations/admin/multi-database/)를
참조하십시오.

## BACKUP/RESTORE와의 관계

논리 DB를 복원하려면 [단일 논리 DB 백업](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#restore)을 사용합니다.
여러 활성 DB가 포함된 인스턴스 전체 이미지는 단일 논리 DB로 마운트하거나 복원할 수 없습니다.
[테이블 백업을 마운트해서 확인](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#mount-database)할 때도
대상과 이미지 종류를 먼저 확인하세요.
