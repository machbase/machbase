---
type: dbms
title: "사용자와 권한 · USER, AUTH KEY, GRANT"
weight: 200
toc: true
description: "계정 생성과 인증, 데이터베이스 연결, 대상 테이블의 권한, 파일 읽기와 내보내기에 필요한 권한을 구분합니다."
aliases:
  - /dbms/reference/sql/syntax/user-auth-syntax/
  - /dbms-9.0/reference/sql/syntax/user-auth-syntax/
---

{{< dbms_since >}}

센서 수집 앱에서 DB 연결은 되는데 저장이 거부되면 연결한 DB와 대상 테이블의 권한을 각각 확인하세요.
파일이 입력이나 출력에 쓰이면 파일을 처리하는 서버의 접근 권한도 필요합니다.

| 작업 | 확인할 항목 |
|---|---|
| 새 계정으로 로그인 | [계정과 비밀번호 정책](#create-user), [AUTH KEY](#auth-key) |
| 위치를 이름으로 공유 | [GRANT READ, WRITE ON STAGE](/kr/dbms/sql/syntax/stage-syntax/#grant) · [파일 권한 비교](/kr/dbms/stage/privileges/#actions) |
| 다른 공장의 DB에 값 기록 | 활성 DB의 `CONNECT`와 대상 테이블의 [INSERT](#grant-revoke) |
| 서버의 파일을 읽어 적재 | [디렉터리 READ](#서버-디렉터리-read-권한)와 테이블 `INSERT` |
| HTTP·S3 원본 조회 | [원격 주소와 인증 방식별 READ](#read-on-endpoint) |
| 조회 결과를 파일로 저장 | 원본 `SELECT`와 출력 위치의 [COPY](#grant-copy--revoke-copy) |

사용자명과 비밀번호, 키, 파일 경로는 구문을 보여 주는 예입니다.
같은 이름을 여러 번 생성하거나 권한을 주자마자 회수하지 않도록 필요한 문장만 골라 사용하세요.

---

<a id="create-drop-alter-user"></a>

## CREATE USER

{{< sql_syntax name="create-user" >}}

```text
create_user_stmt ::=
    'CREATE USER' user_name 'IDENTIFIED BY' password
    [ 'PASSWORD POLICY' ( 'NONE' | 'LOW' | 'HIGH' ) ]
    [ 'WITH AUTH KEY' '(' auth_key_spec ')' ]
  | 'CREATE USER' user_name 'WITH AUTH KEY' '(' auth_key_spec ')'

auth_key_spec ::=
    "key='" pem_public_key "',"
    "valid_before='" YYYY-MM-DD "',"
    "comment='" text "'"
```

사용자명은 저장 시 대문자로 변환됩니다. 비밀번호를 지정할 때만 `PASSWORD POLICY`를 함께 쓸 수 있습니다.
아래 첫 번째와 세 번째는 `app_user`를 만드는 서로 다른 예제입니다.
기존 계정에 공개키만 등록하려면 [AUTH KEY 추가](#auth-key-추가)를 사용합니다.

```sql
-- 기본 사용자 생성
CREATE USER app_user IDENTIFIED BY 'App#1234';

-- 비밀번호 정책 지정
CREATE USER ops_user IDENTIFIED BY 'Ops@Strong1' PASSWORD POLICY HIGH;

-- AUTH KEY와 함께 생성 (공개키 기반 인증)
CREATE USER app_user IDENTIFIED BY 'App#1234'
WITH AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\nMFkw...(생략)...==\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='initial key'
);
```

### 비밀번호 정책

| 정책 | 설명 |
|------|------|
| `NONE` | 강도 제약 없음. 만료일 없음 |
| `LOW` | 최소 10자, 영문자와 특수문자 포함. 연속 숫자와 키보드 패턴 제한 |
| `HIGH` | LOW 규칙 + 최근 24개 비밀번호 재사용 금지 + 90일 자동 만료 |

`ENABLE_CASE_SENSITIVE_PASSWORD`로 대소문자를 구분하는 경우 LOW와 HIGH에서 대문자와
소문자가 모두 필요합니다. 설정 뒤 [정책 수준과 만료일](/kr/dbms/operations/security/account/#비밀번호-정책)을 확인하세요.

---

## DROP USER

```text
drop_user_stmt ::= 'DROP USER' user_name
```

`SYS` 사용자는 삭제할 수 없습니다. 해당 사용자가 생성한 테이블이 남아 있으면 오류가 발생합니다.

다른 관리자 세션이 사용자를 삭제해도 기존 활성 세션은 즉시 종료되지 않습니다. 새 접속은
실패하며 기존 세션은 로그인 시점의 사용자명과 ID를 유지합니다. 운영 절차는
[계정 관리](/kr/dbms/operations/security/account/#drop-user-active-session)를,
확인 함수는 [사용자 컨텍스트 함수](/kr/dbms/sql/functions/functions-full/#current-session-user)를
참고하십시오.

```sql
DROP USER old_user;
```

---

## ALTER USER

```text
-- 비밀번호 변경
alter_user_pwd_stmt ::=
    'ALTER USER' user_name 'IDENTIFIED BY' new_password
    [ 'PASSWORD POLICY' ( 'NONE' | 'LOW' | 'HIGH' ) ]
```

정책만 단독으로 변경하는 구문은 허용되지 않습니다. 정책을 변경할 때는 반드시 새 비밀번호를 함께 지정해야 합니다.

```sql
-- 비밀번호 변경
ALTER USER app_user IDENTIFIED BY 'NewPass#456';

-- 비밀번호와 정책 동시 변경
ALTER USER app_user IDENTIFIED BY 'NewPass#456' PASSWORD POLICY HIGH;
```

---

## CONNECT

```text
user_connect_stmt ::= 'CONNECT' user_name '/' password
```

현재 도구를 종료하지 않고 다른 사용자로 재연결합니다.
아래는 생성 직후의 형식입니다. 위에서 암호를 바꾼 경우 새 비밀번호를 사용하세요.
재연결 후 [현재 사용자](/kr/dbms/sql/functions/functions-full/#current-session-user)와
[현재 DB](/kr/dbms/sql/syntax/database-syntax/#현재-데이터베이스-확인)를 확인합니다.

```sql
CONNECT app_user/App#1234;
```

---

<a id="grant-revoke"></a>

## GRANT / REVOKE

{{< sql_syntax name="grant" >}}

{{< sql_syntax name="revoke" >}}

다음 문법은 데이터베이스와 테이블 권한에 적용합니다. 파일 조회는
[디렉터리 READ](#서버-디렉터리-read-권한)와 [엔드포인트 READ](#read-on-endpoint)의
별도 문법을 사용합니다.

```text
grant_stmt  ::= 'GRANT'  priv_list 'ON' object_ref 'TO'   user_name
revoke_stmt ::= 'REVOKE' priv_list 'ON' object_ref 'FROM' user_name

priv_list  ::= priv_value ( ',' priv_value )*
object_ref ::= 'DATABASE' database_name
             | [ 'TABLE' ] [ [ database_name '.' ] owner_name '.' ] table_name
```

### 테이블 권한

```sql
-- 테이블에 대한 DML 권한
GRANT SELECT ON sensor_log TO reader;
GRANT SELECT, INSERT ON sys.sensor_log TO writer;
GRANT ALL ON sys.sensor_log TO app_user;

-- 권한 회수
REVOKE INSERT ON sys.sensor_log FROM writer;
REVOKE ALL ON sys.sensor_log FROM app_user;
```

테이블 권한에는 `SELECT`, `INSERT`, `DELETE`, `UPDATE`, `ALL`이 있습니다. `ALL`은 해당 테이블의 DML에 적용합니다.

### 데이터베이스 권한 (Machbase 8.5 이상)

```sql
-- DDL 권한 (CREATE + DROP)
GRANT DDL ON DATABASE factory_a TO deploy_user;

-- 개별 DDL 권한
GRANT CONNECT ON DATABASE factory_a TO app_user;
GRANT CREATE ON DATABASE factory_a TO create_user;
GRANT DROP   ON DATABASE factory_a TO drop_user;
GRANT ALTER  ON DATABASE factory_a TO ops_user;

-- 운영 권한
GRANT BACKUP ON DATABASE factory_a TO backup_user;
GRANT MOUNT  ON DATABASE MACHBASEDB TO mount_user;
GRANT USAGE  ON DATABASE factory_a_backup TO report_user;

-- 해당 활성 DB의 CONNECT, CREATE, DROP, ALTER, BACKUP
GRANT ALL ON DATABASE factory_a TO admin_user;

-- 권한 회수
REVOKE BACKUP ON DATABASE factory_a FROM backup_user;
```

활성 DB에 부여하는 `DDL`은 `CREATE`와 `DROP`을 묶습니다.
`ALL`은 `CONNECT`, `CREATE`, `DROP`, `ALTER`, `BACKUP`을 포함합니다.
마운트 작업의 `MOUNT`와 마운트한 DB를 조회하는 데 필요한 `USAGE`는 별도로 확인합니다.

### 데이터베이스 권한이 필요한 작업

| 작업 | 필요한 권한 |
|------|------------|
| TABLE, VIEW, INDEX, ROLLUP, TABLESPACE, RETENTION 생성 | `CREATE` 또는 `DDL` |
| 위 객체 삭제 | `DROP` 또는 `DDL` |
| ALTER SYSTEM | `ALTER` |
| BACKUP DATABASE | `BACKUP` |
| MOUNT/UMOUNT DATABASE | `MOUNT` |

### 사용자 생성 시 기본 권한

새 사용자는 기본 데이터베이스 `MACHBASEDB`에 `CONNECT`, `CREATE`, `DROP`을 기본
보유합니다. 다른 사용자 소유 테이블을 사용하려면 해당 테이블에 DML 권한을 부여합니다.
다른 논리 데이터베이스의 `CONNECT`, 관리 권한과 DFQ `READ`도 필요한 범위에 별도로 부여합니다.

---

<a id="auth-key"></a>

## AUTH KEY 관리

{{< dbms_since "v8.5.0" >}} Cluster Edition 지원.

{{< dbms_since "v8.5.3" >}} Standard Edition 지원.

AUTH KEY는 서버의 인증 요청에 서명하는 방식으로 로그인할 때 등록하는 공개키입니다.
아래 `key=` 자리에는 공개키만 사용합니다. 개인키 파일은 인증을 수행할 클라이언트가 보관합니다.

예시 ID 3을 그대로 사용하지 말고 먼저 [등록 목록](#auth-key-조회)에서 사용자와 키 ID를 대조하세요.
새 키로 별도 연결이 되는지 확인한 뒤 이전 키를 비활성화하고, 더 쓰지 않을 때 삭제합니다.
[키 교체 순서](/kr/dbms/operations/security/authentication-auth-key/#키-롤오버)를 참고하세요.

### 지원 알고리즘

| 알고리즘 | 지원 파라미터 | 서명 스킴 |
|---------|-------------|----------|
| ECDSA | P-256, P-384, P-521 | ECDSA |
| RSA | 2048, 3072, 4096 bits | RSA_PKCS1_V15, RSA_PSS |

### 키 파일 생성 (openssl)

두 방식 중 사용할 것만 선택합니다. 기존 키가 덮어써지지 않도록 같은 이름의 파일이 없는
디렉터리에서 실행하세요. 마지막 줄은 ECDSA 공개키 예입니다. RSA를 택했다면 공개키 경로도 바꿉니다.

```bash
# ECDSA P-256 키 생성
openssl ecparam -name prime256v1 -genkey -noout -out app_user.key
openssl ec -in app_user.key -pubout -out app_user.pub
chmod 600 app_user.key

# RSA 2048-bit 키 생성
openssl genrsa -out app_user_rsa.key 2048
openssl rsa -in app_user_rsa.key -pubout -out app_user_rsa.pub
chmod 600 app_user_rsa.key

# PEM을 SQL 인라인 형식으로 변환 (줄바꿈을 \n으로)
awk '{printf "%s\\n", $0}' app_user.pub
```

### AUTH KEY 추가

```text
alter_user_add_auth_key_stmt ::=
    'ALTER USER' user_name 'ADD AUTH KEY' '(' auth_key_spec ')'

auth_key_spec ::=
    "key='" pem_public_key "',"
    "valid_before='" YYYY-MM-DD "',"
    "comment='" text "'"
```

```sql
ALTER USER app_user ADD AUTH KEY (
    key='-----BEGIN PUBLIC KEY-----\nMFkw...(omitted)...==\n-----END PUBLIC KEY-----\n',
    valid_before='2047-12-31',
    comment='primary key'
);
```

추가된 키는 즉시 활성 상태(`ACTIVATED=1`)로 등록됩니다.

### AUTH KEY 활성화 / 비활성화

```text
alter_user_activate_key_stmt   ::= 'ALTER USER' user_name 'ACTIVATE AUTH KEY ID'   key_id
alter_user_deactivate_key_stmt ::= 'ALTER USER' user_name 'DEACTIVATE AUTH KEY ID' key_id
```

```sql
ALTER USER app_user DEACTIVATE AUTH KEY ID 3;
ALTER USER app_user ACTIVATE AUTH KEY ID 3;
```

### AUTH KEY 유효기간 변경

```text
alter_user_alter_key_stmt ::=
    'ALTER USER' user_name 'ALTER AUTH KEY ID' key_id
    "VALID_BEFORE='" YYYY-MM-DD "'"
```

```sql
ALTER USER app_user ALTER AUTH KEY ID 3 VALID_BEFORE='2048-06-30';
```

### AUTH KEY 삭제

```text
alter_user_drop_key_stmt ::=
    'ALTER USER' user_name 'DROP AUTH KEY ID' key_id
```

```sql
ALTER USER app_user DROP AUTH KEY ID 3;
```

### AUTH KEY 조회

```sql
SELECT key_id, user_name, key_algo, key_param, activated, valid_before, comment
  FROM V$USER_AUTH_KEYS
 WHERE user_name = 'APP_USER'
 ORDER BY key_id;
```

`V$USER_AUTH_KEYS` 주요 컬럼: `KEY_ID`, `USER_NAME`, `KEY_ALGO`, `KEY_PARAM`, `ACTIVATED`, `VALID_AFTER`, `VALID_BEFORE`, `COMMENT`, `PUBKEY`

---

## 관련 문서

- [사용자 관리 가이드](/kr/dbms/operations/security/account/) - 사용자 운영 절차 및 예시
- [시스템/세션 관리 문법](/kr/dbms/sql/syntax/system-session-alter-syntax/) - ALTER SYSTEM, ALTER SESSION

## 서버 디렉터리 READ 권한

{{< dbms_since "v9.0.0" >}}

```sql
GRANT READ ON DIRECTORY '/srv/dfq' TO analyst;
REVOKE READ ON DIRECTORY '/srv/dfq' FROM analyst;
```

SYS가 현재 DB에서 기존 사용자에게 지정한 절대 경로 아래의 일반 파일을 읽도록 허용합니다.
서버 OS에서도 파일을 읽을 수 있어야 합니다. VIEW를 조회할 때는 실행 사용자의 권한을 검사합니다.
회수한 권한은 다음 실행과 새로 여는 파일부터 적용합니다. 이미 열린 질의는 계속될 수 있습니다.
[경로, 다중 파일, 플랫폼의 제약](/kr/dbms/files/read/operations/)을 함께 확인합니다.

## 원격 ENDPOINT READ 권한 {#read-on-endpoint}

{{< dbms_since "v9.0.0" >}}

```text
GRANT READ ON ENDPOINT 'scheme://host[:port]'
    [PROFILE 'profile_name' | USING ENVIRONMENT | USING NETRC] TO user_name

REVOKE READ ON ENDPOINT 'scheme://host[:port]'
    [PROFILE 'profile_name' | USING ENVIRONMENT | USING NETRC] FROM user_name
```

SYS가 쓰기 가능한 현재 활성 데이터베이스의 기존 사용자에게 원격 주소와 인증 출처를
묶어 허용합니다.
인증 절을 생략하면 서버 자격증명 없는 요청을 허용합니다. S3는 `s3://`가 변환된
실제 HTTP(S) 주소를 권한에 지정합니다. 생략한 포트는 해당 스킴의 기본 포트를 적용합니다.
스킴, 호스트, 포트를 지정하고 경로, query, fragment, 계정 정보는 포함하지 않습니다.
회수할 때 부여에 사용한 인증 종류와 프로필을 지정합니다.

VIEW를 조회할 때는 실행 사용자의 권한을 검사합니다. 권한은 현재 데이터베이스에
적용하며, 회수 후에는 준비된 SQL도 다음 실행에서 다시 검사합니다.

[인증 출처별 예제와 VIEW 실행 권한](/kr/dbms/files/read/operations/#endpoint-read-permissions)을 참고하십시오.

## GRANT COPY / REVOKE COPY

{{< dbms_since "v9.0.0" >}}

직접 경로에는 SYS가 현재 DB의 사용자에게 COPY를 부여합니다. STAGE 출력에는 [WRITE ON STAGE](/kr/dbms/sql/syntax/stage-syntax/#grant)를 사용합니다. 테이블·뷰에는 조회 권한이 필요합니다. READ 입력에는 별도 READ 권한이 필요합니다. 준비된 문장도 실행마다 권한을 다시 확인합니다.

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

```sql
GRANT READ ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON DIRECTORY '/srv/export' TO exporter;
GRANT COPY ON ENDPOINT 'https://upload.example:443' TO exporter;
GRANT COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' TO exporter;
GRANT COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT TO exporter;

REVOKE READ ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON DIRECTORY '/srv/export' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://upload.example:443' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://sensor-archive.s3.ap-northeast-2.amazonaws.com:443' PROFILE 'archive-writer' FROM exporter;
REVOKE COPY ON ENDPOINT 'https://storage.example:9443' USING ENVIRONMENT FROM exporter;
```

[권한과 운영](/kr/dbms/files/export/operations/)

## BACKUP / MOUNT · 9.0 Standard {#backup-rights}

[범위별 BACKUP·MOUNT 권한](/kr/dbms/backup/disk/#grants) · [S3 ENDPOINT](/kr/dbms/backup/s3/#endpoint) · [STAGE](/kr/dbms/backup/stage/) · [테이블 별칭 소유자](/kr/dbms/backup/mount-table/)
