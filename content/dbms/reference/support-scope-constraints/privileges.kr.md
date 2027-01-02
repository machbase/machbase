---
type: dbms
title: 작업별 권한 확인표
weight: 70
toc: true
description: 접속, 스키마 변경, 입력과 조회 권한을 각각 필요한 대상에만 부여합니다.
aliases:
  - /dbms-9.0/reference/support-scope-constraints/privileges/
---

예를 들어 공장 A의 파일은 열리는데 적재는 거부된다면 파일을 읽는 계정과 대상 테이블의 소유자를 각각 확인하세요.
`VALIDATE`로 검사만 해도 실제 적재에 필요한 권한을 검사합니다.
[로컬 파일 적재 권한](/kr/dbms/files/read/operations/#load-access) · [계정과 권한](/kr/dbms/operations/security/)

{{< dbms_since >}}

## 권한 오류를 확인하는 순서

1. 앱이 어느 서버와 DB에 **어떤 사용자**로 연결했는지 확인합니다.
   8.7 이상 Standard는 [현재 DB 조회](/kr/dbms/sql/syntax/database-syntax/#현재-데이터베이스-확인)를 사용할 수 있습니다.
2. 데이터베이스에 접근할 수 있어도 다른 사용자의 테이블을 조회하거나 변경할 권한은 별도입니다.
   `factory_a.sys.sensor_log`는 `factory_a` DB에서 `SYS`가 소유한 `sensor_log`입니다.
3. [테이블별 지원표](/kr/dbms/reference/support-scope-constraints/table-types-type/)에서
   작업 자체가 허용되는지 확인합니다. LOG에서 일반 `UPDATE`는 권한을 더 줘도 실행할 수 없습니다.
4. 파일이 관련된 작업이라면 아래 [읽기와 쓰기 방향](#file-actions)을 구분합니다.

## 데이터베이스 권한

활성 데이터베이스는 접속하거나 `USE`로 선택할 수 있습니다.
백업을 연결하는 `MOUNT` 권한은 `MACHBASEDB`에 부여합니다. 이미 마운트한 백업을
읽는 사용자에게는 그 DB의 `USAGE`와 대상 테이블의 `SELECT`를 부여합니다.
[마운트한 백업](/kr/dbms/reference/support-scope-constraints/backup-mount/#image-type)은
읽기 전용이므로 `USE`로 전환해 쓰는 대상이 될 수 없습니다.

| 권한 | 허용하는 작업 | 기본 보유 |
|------|-------------|:--------:|
| `CONNECT` | 활성 DB 연결, `USE`, 객체 탐색 | O(MACHBASEDB 호환) |
| `CREATE` | 테이블, 뷰, 인덱스, 롤업, 테이블스페이스, 리텐션 생성 | O |
| `DROP` | 테이블, 뷰, 인덱스, 롤업, 테이블스페이스, 리텐션 삭제 | O |
| `ALTER` | 테이블 구조 변경, `ALTER SYSTEM` 실행 | X |
| `BACKUP` | `BACKUP DATABASE` 실행 | X |
| `MOUNT` | `MOUNT DATABASE` / `UMOUNT DATABASE` 실행 | X |
| `USAGE` | 마운트한 DB 탐색 | X |
| `DDL` | CREATE + DROP 묶음 (합성 권한) | — |
| `ALL` | CONNECT, CREATE, DROP, ALTER, BACKUP 일괄 부여 | — |

> "기본 보유 O"는 `CREATE USER`로 생성된 사용자의 `MACHBASEDB` 호환 기본 권한을 뜻합니다.
> 다른 논리 데이터베이스의 권한은 별도로 부여합니다.

`DDL`은 `CREATE`와 `DROP`을 묶습니다. 열 추가에는 별도 `ALTER`가 필요합니다.
데이터베이스의 `ALL`에도 다른 사용자의 테이블에서 행을 읽거나 쓰는 DML 권한,
`MOUNT`, `USAGE`와 파일 접근 권한까지 들어 있지는 않습니다.

## 테이블 권한

테이블 권한은 특정 테이블에 대한 DML 작업을 제어합니다.

| 권한 | 허용하는 작업 |
|------|-------------|
| `SELECT` | 특정 테이블 SELECT 조회 |
| `INSERT` | 특정 테이블 INSERT |
| `DELETE` | 특정 테이블 DELETE |
| `UPDATE` | 특정 테이블 UPDATE |
| `ALL` | `SELECT`, `INSERT`, `DELETE`, `UPDATE` 묶음 |

## DFQ 읽기 권한

{{< dbms_since "v9.0.0" >}}

| 권한 | 허용하는 작업 |
|---|---|
| `READ ON DIRECTORY` | 해당 서버 디렉터리와 하위 디렉터리의 로컬 파일 읽기 |
| `READ ON ENDPOINT` | 실제 접속 주소와 인증 출처 조합에 해당하는 원격 파일 읽기 |
| `READ ON STAGE` | 등록된 위치의 파일 목록·구조·내용 확인 |
| `WRITE ON STAGE` | 파일 생성·삭제, 빈 폴더 생성·삭제. [이동과 재귀 삭제](/kr/dbms/stage/privileges/#changes)에는 READ도 필요 |

Standard Edition에서 현재 데이터베이스와 사용자별로 권한을 부여합니다. VIEW에서
읽을 때도 실행 사용자의 READ 권한을 적용합니다. 권한 부여, 회수와 검증 절차는
[DFQ 파일 읽기](/kr/dbms/operations/security/privileges/#dfq-파일-읽기)를 참고하십시오.

### 파일 작업별 권한 {#file-actions}

9.0 Standard에서 입력 파일의 권한은 `READ`입니다. 출력은 직접 경로·URI에 `COPY`, [STAGE](/kr/dbms/stage/privileges/#actions)에 `WRITE`를 부여합니다. 두 권한은 서로 독립적입니다.

| 할 일 | 입력에서 확인 | 출력에서 확인 |
|---|---|---|
| 파일을 읽어 조회만 수행 | 입력 위치의 `READ` | 결과를 클라이언트에 반환 |
| `VALIDATE COPY` 또는 `COPY ... FROM FILE` | 입력 위치의 `READ` | 대상 테이블 `INSERT` |
| `VALIDATE INSERT` 또는 `INSERT ... SELECT` | 원본 테이블 `SELECT` 또는 파일 `READ` | 대상 테이블 `INSERT` |
| 조회 결과를 `COPY ... TO FILE`로 저장 | 원본 테이블 `SELECT` | 직접 경로 `COPY` 또는 STAGE `WRITE` |
| 파일을 읽어 다른 파일로 변환 | 원본 위치의 `READ` | 직접 경로 `COPY` 또는 STAGE `WRITE` |

로컬 경로는 DB 서버 프로세스에서도 읽고 쓸 수 있어야 합니다.
원격 주소는 실제 접속 주소의 스킴·호스트·포트와 인증 방식을 대조하세요.
[디렉터리와 엔드포인트의 출력 권한](/kr/dbms/sql/syntax/user-auth-syntax/#grant-copy--revoke-copy)과
[적재 검증 실습](/kr/dbms/ingestion/validate-load/)을 함께 확인합니다.

## GRANT / REVOKE 문법

아래 명령은 계정별로 다른 목적에 쓰는 예시입니다. 기존 DB와 사용자, 테이블이 필요합니다.
`GRANT CONNECT ON DATABASE factory_a`는 권한을 부여하며 명령을 실행한 세션의 DB를 바꾸지 않습니다.
`sys.sensor_data`는 **현재 DB**의 테이블입니다. 올바른 DB에서 필요한 문장만 실행합니다.

```sql
-- 데이터베이스 권한 부여
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO app_user;
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT ALL ON DATABASE factory_a TO admin_user;

-- 테이블 권한 부여
GRANT SELECT ON sys.sensor_data TO reader_user;
GRANT INSERT ON sys.sensor_data TO writer_user;

```

권한을 회수할 때만 다음 문장을 사용합니다. DB와 대상 테이블, 사용자가 맞는지 먼저 확인하세요.

```sql
-- 권한 취소
REVOKE SELECT ON sys.sensor_data FROM reader_user;
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

## 권한이 필요한 주요 작업

| 작업 | 필요 권한 종류 | 필요 권한 |
|------|-------------|---------|
| `CREATE TABLE` | 데이터베이스 | CREATE |
| `DROP TABLE` | 데이터베이스 | DROP |
| `ALTER TABLE` | 데이터베이스 | ALTER |
| `BACKUP DATABASE` | 데이터베이스 | BACKUP |
| `MOUNT DATABASE` | 데이터베이스 | MOUNT |
| 테이블 SELECT | 테이블 | SELECT |
| 테이블 INSERT | 테이블 | INSERT |
| 테이블 UPDATE | 테이블 | UPDATE |
| 테이블 DELETE | 테이블 | DELETE |
| 로컬 파일 READ | 서버 디렉터리 | READ ON DIRECTORY 및 서버 OS 읽기 권한 |
| 원격 파일 READ | 원격 엔드포인트 | READ ON ENDPOINT 및 해당 인증 출처 |

## 권한 현황 조회

```sql
SELECT NAME, USER_ID FROM M$SYS_USERS ORDER BY USER_ID;

-- 데이터베이스와 테이블의 권한 기록
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

위의 두 번째 조회는 `APP_USER`가 대상입니다. 예제의 `reader_user`를 점검한다면
조회 조건을 `READER_USER`로 바꾸세요. `DB_NAME`, `OWNER_NAME`, `TABLE_NAME`으로
대상을 대조합니다. SYS는 전체 권한 기록을, 일반 사용자는 자신의 기록을 조회합니다.
파일 읽기 권한은
[대상 계정으로 READ를 실행](/kr/dbms/operations/security/privileges/#dfq-권한-확인)해 확인합니다.

## 상세 레퍼런스

권한 모델 전체 설명과 예제는 [권한 관리](/kr/dbms/operations/security/privileges/) 섹션을 참고하십시오.

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[범위별 BACKUP·MOUNT 권한](/kr/dbms/backup/disk/#grants) · [S3 ENDPOINT](/kr/dbms/backup/s3/#endpoint) · [STAGE](/kr/dbms/backup/stage/) · [테이블 별칭 소유자](/kr/dbms/backup/mount-table/)
