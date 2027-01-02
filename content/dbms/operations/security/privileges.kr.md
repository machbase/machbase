---
type: dbms
title: "GRANT·REVOKE와 파일 접근 권한"
weight: 30
toc: true
description: "접속한 DB, 작업할 테이블, 읽거나 쓸 파일을 각각 확인합니다. 같은 COPY라도 입력과 출력은 다른 권한이 필요합니다."
aliases:
  - /dbms/security-access-control/privileges/
  - /dbms-9.0/security-access-control/privileges/
---

{{< dbms_since >}}

예를 들어 공장 A의 수집 앱은 대상 논리 DB의 `CONNECT`와 센서 테이블에 대한 `INSERT`가
필요합니다. 입력 결과까지 직접 대조한다면 해당 테이블의 `SELECT`도 부여합니다.
아래 예제의 사용자와 테이블은 이미 존재한다고 가정합니다.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

## 작업별 권한 확인 {#load-permissions}

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 `COPY`가 거부되면 파일에서 데이터를 읽는지 파일에 쓰는지 구분합니다.
다음은 실행 계정이 대상 DB에 접근할 수 있는 상태를 전제로 합니다.

| 작업 | 확인할 SQL 권한 | 서버에서 확인할 사항 |
|---|---|---|
| `SELECT ... FROM READ(...)` | 입력 위치의 `READ` | 로컬 파일 읽기 또는 원격 주소와 인증 경로 |
| `VALIDATE COPY`, `COPY ... FROM FILE` | 입력 위치의 `READ`와 대상 테이블의 `INSERT` | DB 서버가 실제로 읽는 파일과 옵션 |
| `VALIDATE INSERT`, `INSERT ... SELECT` | 원본 조회 권한과 대상 `INSERT`. 입력에 `READ`를 쓰면 파일 읽기 권한도 필요 | 실제 실행 계정과 현재 DB |
| `COPY (SELECT ...) TO FILE` | 원본 조회 권한과 직접 경로의 `COPY` 또는 STAGE의 `WRITE` | 서버와 실제 저장소의 쓰기 권한 |
| 파일을 다른 형식으로 변환 | 입력 `READ`와 대상에 맞는 `COPY` 또는 `WRITE` | 저장소별 인증 방식, STAGE 모드 |

예를 들어 `/srv/dfq`의 CSV를 `SYS.ZZ_MAP`에 넣기 전에 검사한다면,
실행 계정에 [원본 디렉터리 READ와 대상 INSERT](/kr/dbms/files/read/operations/#load-access)를 부여합니다.
검사 자체는 데이터를 저장하지 않지만 실제로 넣을 권한이 필요합니다. `COPY ON DIRECTORY`만
부여하면 이 입력 작업을 수행할 수 없습니다.
[적재 검증 실습](/kr/dbms/ingestion/validate-load/)과 [반출 권한](/kr/dbms/files/export/operations/)에서
각 경로의 사용 예를 확인합니다.

<a id="privileges"></a>

## 권한 모델

| 범위 | 권한 | 용도 |
|---|---|---|
| 활성 데이터베이스 | `CONNECT` | 연결 및 `USE` |
| 활성 데이터베이스 | `CREATE`, `DROP`, `ALTER` | 객체 생성, 삭제, 변경 |
| 활성 데이터베이스 | `BACKUP` | 데이터베이스 백업 |
| 활성 데이터베이스 | `DDL` | `CREATE`와 `DROP` 묶음 |
| 활성 데이터베이스 | `ALL` | `CONNECT`, `CREATE`, `DROP`, `ALTER`, `BACKUP` |
| 마운트된 데이터베이스 | `USAGE` | 마운트된 데이터베이스 탐색 |
| 관리 데이터베이스 | `MOUNT` | `MOUNT DATABASE`, `UMOUNT DATABASE` |
| 테이블 | `SELECT`, `INSERT`, `DELETE`, `UPDATE` | 특정 테이블 DML |
| 테이블 | `ALL` | 네 가지 테이블 DML 권한 |
| 서버 디렉터리 | [`READ ON DIRECTORY`](#dfq-파일-읽기) | DFQ로 해당 디렉터리와 하위 디렉터리의 로컬 파일 읽기 |
| 원격 엔드포인트 | [`READ ON ENDPOINT`](#dfq-파일-읽기) | 허용된 접속 주소와 인증 출처로 DFQ 원격 파일 읽기 |
| STAGE | [`READ` · `WRITE`](#stage-access) | 공유 위치에서 목록 조회, 읽기, 생성, 이동, 삭제 |

데이터베이스의 `ALL`은 테이블 DML이나 `MOUNT`를 포함하지 않습니다. 테이블의 `ALL`도 데이터베이스
관리 권한을 포함하지 않습니다. 권한이 있어도 해당 테이블 타입이 지원하지 않는 DML은 실행할
수 없습니다. 예를 들어 LOG 테이블은 `UPDATE`를 지원하지 않습니다. DFQ의 `READ` 권한은
`ALL`에 포함되지 않으며 디렉터리, 엔드포인트 또는 STAGE별로 부여합니다.

<a id="grant-revoke"></a>

## GRANT / REVOKE

```sql
GRANT privilege_list ON target TO user_name;
REVOKE privilege_list ON target FROM user_name;
```

다음은 `factory_a`에 연결하여 `SYS.sensor_log`에 행을 추가하고 조회하도록 허용하는 예입니다.
바로 앞의 부여 예제를 실행했다면 다시 부여할 필요가 없습니다.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

다음은 권한 회수 예제입니다. 첫 문장은 쓰기를 중단하고 조회는 유지할 때 사용합니다.
두 번째 문장으로 DB 연결 권한도 회수할지 별도로 판단하세요.

```sql
REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM app_user;
REVOKE CONNECT ON DATABASE factory_a FROM app_user;
```

테이블은 현재 데이터베이스의 `owner.table` 또는 `database.owner.table`로 지정할 수 있습니다.
데이터베이스 전체에 `SELECT` 같은 DML 권한을 주는 구문은 지원하지 않습니다.

데이터베이스와 테이블의 권한 기록은 `M$SYS_USER_ACCESS`에서 확인합니다.
DFQ 권한의 부여와 회수는 [DFQ 파일 읽기](#dfq-파일-읽기)를 참고하십시오.

```sql
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 WHERE USER_NAME = 'APP_USER'
 ORDER BY DB_NAME, OWNER_NAME, TABLE_NAME;
```

`OWNER_NAME`과 `TABLE_NAME`이 `NULL`이면 데이터베이스 범위, 값이 있으면 테이블 범위의
기록입니다. `PRIV`는 복수 권한을 표현하는 비트 마스크이므로 화면에 나온 숫자 하나를 권한명
하나로 해석하거나 운영 스크립트에 고정하지 마십시오.

<a id="database-privileges"></a>

## 데이터베이스 권한

논리 데이터베이스는 사용자를 만든 것만으로 연결할 수 없습니다. 대상 데이터베이스에 `CONNECT`를
명시적으로 부여하고 필요한 관리 권한을 최소 단위로 추가합니다.

```sql
GRANT CONNECT ON DATABASE factory_a TO deploy_user;
GRANT DDL ON DATABASE factory_a TO deploy_user;
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

새 사용자에게 기본으로 기록되는 호환 권한은 기본 데이터베이스인 `MACHBASEDB` 범위입니다.
다른 논리 데이터베이스까지 자동으로 확장되지 않습니다.

<a id="select-insert-delete-update"></a>
<a id="database-privileges-select-insert-delete-update"></a>

### SELECT / INSERT / DELETE / UPDATE

DML 권한은 특정 테이블을 대상으로 부여합니다.

```sql
GRANT SELECT ON sys.sensor_log TO reader_user;
GRANT INSERT ON sys.sensor_log TO writer_user;
GRANT DELETE ON sys.device_config TO maint_user;
GRANT UPDATE ON sys.device_config TO maint_user;
```

`DELETE`와 `UPDATE`를 부여하기 전에는 대상 테이블 타입의 조건 제약을 함께 검토합니다.
TAG 데이터 변경은 태그와 시간 조건이 필요하고, VOLATILE 변경은 기본 키 조건이 필요합니다.

<a id="create-drop"></a>
<a id="database-privileges-create-drop"></a>

### CREATE / DROP

```sql
GRANT CREATE ON DATABASE factory_a TO deploy_user;
GRANT DROP ON DATABASE factory_a TO deploy_user;
```

`DROP`은 복구하기 어려운 변경을 허용하므로, 단순 적재와 조회 계정에는 부여하지 마십시오.
객체 소유권만으로 다른 데이터베이스에 접속할 수 있는 것은 아닙니다.

<a id="database-privileges-alter"></a>

### ALTER

```sql
GRANT ALTER ON DATABASE factory_a TO deploy_user;
```

`ALTER`는 테이블 구조와 운영 설정 변경에 영향을 줄 수 있습니다. 애플리케이션 계정과 분리한
배포와 운영 계정에만 부여하고, 변경 후 현재 설정과 스키마를 다시 조회하십시오.

<a id="database-privileges-backup"></a>

### BACKUP

```sql
GRANT BACKUP ON DATABASE factory_a TO backup_user;
```

백업 경로에 대한 Machbase 서버 프로세스 OS 계정의 쓰기 권한과 여유 공간은 SQL 권한과
별도로 필요합니다. 백업용 DB 사용자에는 DML이나 DDL 권한을 함께 주지 않는 구성을 권장합니다.

<a id="database-privileges-mount"></a>

### MOUNT

```sql
GRANT MOUNT ON DATABASE MACHBASEDB TO recovery_user;
```

MOUNT/UMOUNT는 관리 작업입니다. 마운트된 데이터베이스를 탐색할 `USAGE`와 그 안의 테이블을
읽을 `SELECT`는 별도 권한입니다. 실제 복구 절차는
[백업, 복구, 마운트](/kr/dbms/operations/admin/backup-restore-mount/)를 따르십시오.

<a id="privileges-ddl-all"></a>
<a id="database-privileges-privileges-ddl-all"></a>

### DDL / ALL 합성 권한

```sql
-- CREATE + DROP
GRANT DDL ON DATABASE factory_a TO deploy_user;

-- active database의 CONNECT, CREATE, DROP, ALTER, BACKUP
GRANT ALL ON DATABASE factory_a TO database_admin;

-- 한 테이블의 SELECT, INSERT, DELETE, UPDATE
GRANT ALL ON TABLE factory_a.sys.sensor_log TO table_admin;
```

합성 권한은 편리하지만 최소 권한 검토를 어렵게 할 수 있습니다. 자동화 계정에는 가능한 한
개별 권한을 부여하십시오.

<a id="privileges-grant-exclude"></a>

## 기본 부여 권한과 제외 권한

새 사용자는 기본 데이터베이스 `MACHBASEDB`에서 `CONNECT`, `CREATE`, `DROP`을 기본
보유합니다. 읽기 전용 계정에는 SYS가 `REVOKE DDL ON DATABASE MACHBASEDB FROM app_user;`로
기본 생성과 삭제 권한을 회수합니다. 다른 사용자의 테이블에 접근하려면 테이블 권한을
별도로 부여합니다. 다른 논리 데이터베이스에는 다음처럼 필요한 범위를 지정합니다.

```sql
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO app_user;
```

`ALTER`, `BACKUP`, `MOUNT`, `USAGE`와 DFQ의 `READ`는 업무에 필요한 범위를 지정해
별도로 부여합니다.

<a id="privileges-2"></a>

## 테이블 권한

테이블 권한은 반드시 대상 객체와 함께 관리합니다.

```sql
GRANT SELECT ON TABLE factory_a.sys.sensor_log TO reader_user;
GRANT SELECT, INSERT ON TABLE factory_a.sys.sensor_log TO ingest_user;

REVOKE INSERT ON TABLE factory_a.sys.sensor_log FROM ingest_user;
```

테이블을 삭제하면 그 테이블에 대한 권한도 정리됩니다.
장애 복구나 배포에서 같은 이름으로 다시 만들어도 기존 권한은 승계되지 않습니다. 필요한 권한을 다시 부여한 뒤 `M$SYS_USER_ACCESS`에서 확인하십시오.

<a id="checklist-diagnosis-privileges"></a>

## 권한 진단 체크리스트

사용자와 권한 현황을 다음 순서로 검토합니다.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;

SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 ORDER BY USER_NAME, DB_NAME, OWNER_NAME, TABLE_NAME;
```

- 사용하지 않는 계정이 남아 있지 않은지 확인합니다.
- 읽기 계정에 쓰기, DDL, 관리 권한이 없는지 확인합니다.
- 임시 권한은 승인된 기간이 끝나면 `REVOKE`하고 결과를 다시 조회합니다.
- 사용자를 삭제하기 전 소유 객체와 실행 중인 세션을 확인합니다.
- 숫자 `PRIV`를 해석해야 하는 감사 도구는 사용 중인 버전의 권한 정의와 함께 검증합니다.
- DFQ 권한은 [실행 계정으로 읽기 결과](#dfq-권한-확인)를 확인합니다.

## STAGE로 경로 공유 {#stage-access}

PUT·GET은 전송 중에도 권한을 재확인합니다. 권한 회수나 READ ONLY 전환으로 전송이 중단될 수 있으며 PUT은 파일 공개 직전에도 검사합니다.

[내 PC에서 PUT·GET 실습](/kr/dbms/stage/transfer/)

[개인 공간](/kr/dbms/stage/personal/)은 본인만 사용합니다. [Internal 공유와 권한 회수](/kr/dbms/stage/privileges/#share)는 인스턴스 전역에 적용됩니다.

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

{{< dbms_since "v9.0.0" >}} Standard Edition

매일 바뀌는 파일을 팀에 공개하려면 SYS가 [기준 위치를 한 번 등록](/kr/dbms/stage/manage/)합니다. 조회 담당자에게는 입력 STAGE의 READ만, 보고서 작성자에게는 별도 출력 STAGE의 WRITE를 부여합니다. 작성자가 보고서를 다시 읽으려면 출력에도 READ가 필요합니다.

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

파일을 여는 SQL이 `@SYS.PLC_DATA/…`인지 직접 경로인지 먼저 구분하세요. 권한을 회수할 때도 [명시적 부여 내역](/kr/dbms/reference/system-catalog/meta/#stage-grants)과 아래의 DIRECTORY·ENDPOINT 권한을 따로 점검합니다. [일시 중지와 회수의 차이](/kr/dbms/stage/privileges/#pause)

## DFQ 파일 읽기

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 SYS가 현재 데이터베이스의 사용자에게 DFQ 권한을 부여합니다.
조회할 데이터베이스에서 사용자의 `CONNECT` 권한과 읽을 위치의 `READ` 권한을 확인합니다.
같은 사용자에게 다른 데이터베이스에서 조회를 허용하려면 그 데이터베이스에서도 부여합니다.

### 대상을 선택하고 권한을 부여합니다

| 읽을 대상 | 필요한 권한 | 함께 확인할 항목 |
|---|---|---|
| 서버 로컬 경로 또는 `file://` URI | `READ ON DIRECTORY` | 파일을 포함하는 실제 서버 절대 디렉터리와 서버 OS 계정의 읽기 권한 |
| 공개와 익명 원격 파일 또는 사전 서명 HTTPS URL | 인증 절을 생략한 `READ ON ENDPOINT` | 실제 스킴, 호스트, 포트 |
| AWS 공유 파일 프로필로 서명하는 S3 객체 | `READ ON ENDPOINT … PROFILE '이름'` | 변환된 HTTP(S) 주소와 사용한 프로필 |
| 서버 환경변수 키로 서명하는 S3 객체 | `READ ON ENDPOINT … USING ENVIRONMENT` | 변환된 HTTP(S) 주소와 환경 키 사용 여부 |
| 서버 .netrc 계정으로 읽는 FTP(S) | `READ ON ENDPOINT … USING NETRC` | 실제 FTP(S) 주소와 호스트에 대응하는 계정 |

[실습](/kr/dbms/files/read/remote-read/)의 파일과 `DFQ_REMOTE_LAB` 계정이
준비된 경우, SYS는 다음처럼 로컬 파일과 공개 HTTP 파일을 허용합니다.

```sql
GRANT READ ON DIRECTORY '/tmp/dfq-read-lab/files' TO DFQ_REMOTE_LAB;
GRANT READ ON ENDPOINT 'http://127.0.0.1:18080' TO DFQ_REMOTE_LAB;
```

S3에는 `s3://` 문자열을 변환한 접속 주소를 사용합니다. 버킷이 호스트에 붙는
virtual 방식에서는 버킷이 포함된 호스트가 권한 대상입니다. 같은 endpoint의
`PROFILE`과 `USING ENVIRONMENT`는 별도 권한입니다. 경로와 와일드카드를 붙여
endpoint 권한의 범위를 좁힐 수 없으므로 공개할 파일 범위는 원격 서버에서도 설정합니다.
[인증 출처별 GRANT와 REVOKE 예제](/kr/dbms/files/read/operations/#endpoint-read-permissions)를 참고하십시오.

### VIEW 사용과 권한 회수

일반 사용자가 DFQ를 포함한 VIEW를 조회하려면 VIEW의 `SELECT`와 원본의 `READ`를 모두
부여합니다. 중첩 VIEW에서도 원본 파일 권한은 실제 실행 사용자로 검사합니다.
redirect가 있으면 최종 주소뿐 아니라 접속하는 각 주소에 대한 권한이 필요합니다.

위 실습의 공개 HTTP 권한은 다음과 같이 회수합니다.

```sql
REVOKE READ ON ENDPOINT 'http://127.0.0.1:18080' FROM DFQ_REMOTE_LAB;
```

인증 절을 써서 부여한 권한은 회수할 때도 같은 절과 프로필을 지정합니다. 다음 실행부터
회수한 권한을 적용하며, 이미 준비한 SQL을 다시 실행할 때도 권한을 검사합니다.
실행 중인 조회를 중지하려면 [세션 취소](/kr/dbms/files/read/operations/#remote-read-spool)를 사용합니다.

### DFQ 권한 확인 {#dfq-권한-확인}

`M$SYS_USER_ACCESS`는 데이터베이스와 테이블 권한을 표시합니다. DFQ는 권한을 부여한
데이터베이스에 대상 사용자로 접속해 같은 READ를 실행하여 확인합니다.

1. 허용한 경로 또는 URI에서 예상 행을 조회하는지 확인합니다. VIEW를 사용하는 경우
   같은 실행 계정으로 VIEW도 조회합니다.
2. 권한을 회수한 뒤 같은 SQL을 다시 실행해 `ACCESS_DENIED`를 확인합니다.
3. 승인한 주소에서 거부되면 현재 데이터베이스, URI 변환 후의 호스트와 포트, 실제 인증
   출처, redirect 목적지 순서로 대조합니다. 로컬 경로는 서버 OS 권한도 확인합니다.

[DIRECTORY 권한 문법](/kr/dbms/sql/syntax/user-auth-syntax/#서버-디렉터리-read-권한)과
[ENDPOINT 권한 문법](/kr/dbms/sql/syntax/user-auth-syntax/#read-on-endpoint)을 참고하십시오.

## GRANT COPY / REVOKE COPY

{{< dbms_since "v9.0.0" >}}

현재 데이터베이스에서 SYS가 기존 사용자에게 파일 **출력** 권한을 부여합니다.
테이블·뷰에는 조회 권한이 필요합니다. READ 입력에는 별도 READ 권한이 필요합니다.
준비된 문장도 실행마다 권한을 다시 확인합니다.

DIRECTORY는 절대 경로로 지정한 디렉터리와 그 하위에 적용됩니다. ENDPOINT는 HTTPS 스킴, 호스트,
유효 포트와 인증 출처를 비교합니다. 기본 포트는 443입니다. 경로·쿼리·호스트 패턴은 지정할 수
없습니다. 객체 키 제한은 스토리지에서 설정합니다.

아래는 입력·출력과 인증 방식별 예입니다. 실제 사용할 위치와 작업에 필요한 문장만 선택하세요.

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;
```

다음은 더 이상 필요하지 않은 권한을 **부여한 방식과 같은 조건**으로 회수하는 예입니다.

```sql
REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

[파일 반출 권한과 운영](/kr/dbms/files/export/operations/)

## DDL과 선행 커밋

{{< dbms_version_status "changed" "v9.0.0" >}}

DDL 권한 오류가 발생해도 이전 DML은 이미 커밋됐을 수 있습니다. 권한을 확인한 뒤 실제로 누락된 작업만 다시 실행하세요.

[커밋 결과 확인하기](/kr/dbms/tables/transaction/transaction/#ddl90)

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[범위별 BACKUP·MOUNT 권한](/kr/dbms/backup/disk/#grants) · [S3 ENDPOINT](/kr/dbms/backup/s3/#endpoint) · [STAGE](/kr/dbms/backup/stage/) · [테이블 별칭 소유자](/kr/dbms/backup/mount-table/)
