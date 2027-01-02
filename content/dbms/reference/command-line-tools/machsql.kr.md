---
type: dbms
title: machsql
description: 터미널에서 SQL을 실행하고 결과를 파일로 저장합니다. 서버의 SQL과 클라이언트의 내장 명령을 구분합니다.
nextstep: getting-started/quick-start
weight: 20
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/machsql/
---

{{< dbms_since >}}

## 처음 접속하기

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

설치 예제에서 서버와 클라이언트는 같은 컴퓨터를 사용합니다. 원격 접속은 서버 주소를, Cluster는
Broker의 SQL 주소를 지정하세요. `-P`는 포트이고 `-p`는 비밀번호입니다.
비밀번호 옵션을 생략하면 프롬프트에서 입력합니다.
초기 실습 환경의 계정은 `SYS`이고 초기 비밀번호는 `MANAGER`입니다.

`Mach>`가 표시되면 아래 SQL을 실행해 의도한 서버인지 확인합니다.

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

확인할 정보는 서버 빌드와 에디션 한 행입니다. `EXIT;`로 접속을 종료합니다.
테이블 생성부터 조회까지 직접 해 보려면 [10분 SQL 실습](/kr/dbms/getting-started/quick-start/)으로 이동하세요.

| 하고 싶은 일 | 바로가기 |
|---|---|
| 스크립트 실행, 결과 저장, 시간대 설정 | [접속 예시](#접속-예시) |
| 사용자별 인증서·키 사용 | [공개키 인증](#key-auth) |
| 접속할 논리 DB 지정 | [데이터베이스 선택](#논리-데이터베이스-선택) |
| 현재 테이블과 컬럼 확인 | [내장 명령](#machsql-내장-명령) |
| 파일 내용과 적재 구문 확인 | [파일 설명](#dfq-파일-설명과-도움말), [적재 도움말](#적재-도움말) |

실제 비밀번호를 명령행 이력에 남기지 마세요. 유지보수 스크립트에서는 보관 정책에 맞는 인증 방식을 사용합니다.

## 옵션 목록

```bash
machsql -h
```

| 짧은 옵션 | 긴 옵션 | 기본값 | 설명 |
|----------|---------|--------|------|
| `-s` | `--server` | 127.0.0.1 | 접속할 서버 IP 주소 |
| `-P` | `--port` | 5656 | 서버 포트 번호 |
| `-u` | `--user` | SYS | 사용자 이름 |
| `-p` | `--password` | 초기 예시 MANAGER | DB 비밀번호. 생략 시 입력 요청 |
| `-K` | `--auth-key-file` | - | 공개키 인증용 개인키 파일 경로 (8.5 이상) |
| | `--auth-sig-scheme` | - | 인증 서명 스킴. `ECDSA`, `RSA_PKCS1_V15`, `RSA_PSS` (8.5 이상) |
| `-f` | `--script` | - | 실행할 SQL 스크립트 파일 |
| `-o` | `--output` | - | 쿼리 결과를 저장할 파일 이름 |
| `-r` | `--format` | csv | 출력 파일 포맷 (`csv`, `json` 등) |
| `-z` | `--timezone` | - | 세션 시간대 지정. 고정 시차 `+0900`, `-1230` 또는 9.0에서 `UTC`, `Asia/Seoul` 등 |
| `-n` | `--nls` | - | NLS 설정 |
| `-c` | `--connstr` | - | 추가 연결 매개변수 문자열 (6.1 이상) |
| `-D` | `--database` | `MACHBASEDB` | 연결 직후 사용할 논리 데이터베이스 (8.7.0 Standard) |
| `-i` | `--silent` | - | 저작권 배너 없이 실행 |
| `-v` | `--verbose` | - | 상세 출력 |
| `-x` | `--testing` | - | 테스트 모드로 실행 |
| `-h` | `--help` | - | 옵션 목록 출력 |

## 접속 예시

짧은 옵션과 긴 옵션 중 편한 방식을 사용합니다. 아래의 비밀번호 포함 예제는 초기 설정의 격리된 실습 환경용입니다.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER
machsql --server=localhost --user=SYS --password=MANAGER
```

서버 주소와 포트를 함께 지정하는 예입니다.

```bash
machsql -s 192.168.1.10 -P 5656 -u SYS -p MANAGER
```

SQL 스크립트 경로는 `machsql`을 실행한 컴퓨터 기준입니다. 파일에 포함된 변경·삭제 명령을 확인한 뒤 실행하세요.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -f create_tables.sql
```

각기 다른 시간대로 접속하는 예입니다. 한 번에 한 명령을 실행합니다.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -z +0900
machsql -s 127.0.0.1 -u SYS -p MANAGER -z -1230
```

`query.sql`의 결과를 클라이언트의 `result.csv`에 저장합니다. 기존 파일이 있으면 덮어쓰지 않도록 다른 이름을 사용하세요.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -o result.csv -f query.sql
```

## 공개키 인증 (Machbase 8.5 이상) {#key-auth}

서버에 공개키를 등록한 사용자라면 개인키로 인증할 수 있습니다. `-K`에는 클라이언트에서만 읽을 수 있는 개인키 경로를 넣습니다. [AUTH KEY 등록](/kr/dbms/operations/security/authentication-auth-key/)에서 준비 절차를 확인합니다.

ECDSA 키를 사용하는 경우입니다.

```bash
machsql -s 127.0.0.1 -u app_user \
    -K /opt/machbase/keys/app_user_ecdsa.pem \
    --auth-sig-scheme=ECDSA
```

RSA-PSS를 사용하는 경우입니다.

```bash
machsql -s 127.0.0.1 -u app_user \
    -K /opt/machbase/keys/app_user_rsa.pem \
    --auth-sig-scheme=RSA_PSS
```

지원하는 키와 기본 서명 방식은 다음과 같습니다.

| 알고리즘 | 키 파라미터 | 기본 서명 스킴 |
|---------|-----------|--------------|
| ECDSA | P-256, P-384, P-521 | `ECDSA` |
| RSA | 2048, 3072, 4096 bits | `RSA_PKCS1_V15` |

## 추가 연결 매개변수 (6.1 이상)

`-c` 옵션으로 추가 연결 파라미터를 지정합니다.

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER -P 5656 \
    -c 'ALTERNATIVE_SERVERS=192.168.0.147:9209;CONNECTION_TIMEOUT=10'
```

환경변수로도 설정할 수 있습니다.

```bash
export MACHBASE_CONNECTION_STRING="ALTERNATIVE_SERVERS=192.168.0.148:8888;CONNECTION_TIMEOUT=3"
machsql -s 127.0.0.1 -u SYS -p MANAGER
```

`-c` 옵션이 환경변수보다 우선 적용됩니다.

## 논리 데이터베이스 선택

{{< dbms_since "v8.7.0" >}}

Standard Edition에서는 `-D` 또는 `--database`로 연결 직후 사용할
논리 데이터베이스를 지정할 수 있습니다.

```bash
machsql -s 127.0.0.1 -u app_a -D factory_a
machsql -s 127.0.0.1 -u app_a --database=factory_a
```

`-c` 연결 문자열을 사용할 때는 `DATABASE=factory_a` 또는 호환 별칭인
`DBNAME=factory_a`를 지정할 수 있습니다. `-D`와 연결 문자열의 database 값이 다르면
연결을 거부하므로 하나만 지정하거나 같은 값을 사용하십시오. 연결 후 다음 SQL로 실제
데이터베이스를 확인합니다. 이 예제에서는 `factory_a`가 선택돼야 합니다.

```sql
SELECT CURRENT_DATABASE();
SHOW CURRENT DATABASE;
```

## machsql 내장 명령

`Mach>`에서 세미콜론을 붙여 실행합니다. JDBC와 같은 드라이버로 SQL을 보낼 때는 [시스템 카탈로그](/kr/dbms/reference/system-catalog/) 조회를 이용하세요.

| 명령 | 설명 |
|------|------|
| `SHOW TABLES` | 전체 테이블 목록 출력 |
| `SHOW TABLE table_name` | 특정 테이블의 컬럼 및 인덱스 정보 출력 |
| `SHOW INDEXES` | 전체 인덱스 목록 출력 |
| `SHOW INDEX index_name` | 특정 인덱스 정보 출력 |
| `SHOW INDEXGAP` | 인덱스 생성 GAP 정보 출력 |
| `SHOW LSM` | LSM 인덱스 생성 정보 출력 |
| `SHOW TABLESPACES` | 전체 테이블스페이스 목록 출력 |
| `SHOW TABLESPACE name` | 특정 테이블스페이스 정보 출력 |
| `SHOW STORAGE` | 테이블별 디스크 사용량 출력 |
| `SHOW STATEMENTS` | 서버에 등록된 쿼리 목록 출력 |
| `SHOW USERS` | 사용자 목록 출력 |
| `SHOW LICENSE` | 라이선스 정보 출력 |
| `SHOW DATABASES` | active/mounted 데이터베이스 목록 출력 |
| `SHOW CURRENT DATABASE` | 현재 session의 데이터베이스 출력 |
| `SHOW LAST ROWID` | 가장 최근에 성공한 단일 INSERT의 ROWID 출력 |
| `SHOW LASTID` | `SHOW LAST ROWID`와 같은 명령 |
| `EXIT` | 현재 SQL 연결을 종료하고 터미널로 복귀 |

### PUT {#put}

{{< dbms_since "v9.0.0" >}} Standard Edition

PC의 단일 파일을 쓰기 가능한 STAGE로 복사합니다. `WRITE`와 `READ WRITE` 모드가 필요합니다. `@~`는 접속 계정의 개인 공간입니다.

```text
PUT <local_file> <stage_file>;
HELP PUT;
PUT ./sensor.csv @~/sensor.csv;
PUT 'C:\My Data\측정값.csv' '@~/windows.csv';
PUT 'today''s data.csv' '@~/today data.csv';
PUT file:///home/user/my%20data.csv @~/linux.csv;
```

### GET {#get}

{{< dbms_since "v9.0.0" >}} Standard Edition

STAGE에서 PC로 파일 하나를 복사합니다. READ가 필요합니다. 대상의 부모 폴더를 미리 만들고 쓰기 권한을 확인합니다. 아래 예제는 경로별로 선택해 실행합니다.

```text
GET <stage_file> <local_file>;
HELP GET;
GET @~/sensor.csv ./sensor-copy.csv;
GET '@~/windows.csv' 'C:\My Data\result.csv';
GET @~/linux.csv file:///home/user/download.csv;
```

### 경로와 실행 위치 {#transfer-paths}

- machsql을 실행한 컴퓨터의 상대·절대 경로 및 절대 `file://` URI를 사용합니다. 상대 경로는 프로세스의 작업 폴더 기준입니다. URI의 `%20`은 공백이며 일반 경로에서는 문자 그대로입니다.
- 공백이 있으면 인자를 따옴표로 감싸고 작은따옴표 자체는 두 번 씁니다. 양쪽 모두 최종 파일명까지 지정합니다. 기존 대상은 보존합니다. 폴더 일괄 전송, 와일드카드, 이어받기는 지원하지 않습니다.
- 성공하면 전송 바이트 수를 출력합니다. 취소는 Ctrl+C입니다. 프로그램에서는 [SDK](/kr/dbms/connect/stage-transfer/)를 사용합니다. [38바이트 왕복 및 -f 실행](/kr/dbms/stage/transfer/#roundtrip) · [완료 여부 확인](/kr/dbms/stage/transfer-errors/#unknown)

### 마지막 INSERT의 ROWID 확인

{{< dbms_since "v8.7.0" >}}

Standard Edition에서는 단일 `INSERT ... VALUES`를 실행한 직후 입력된 행의 ROWID를 확인할 수 있습니다.
`orders(item)`처럼 나머지 필수 열에 기본값이나 자동 번호가 있는 테이블을 사용합니다.
새 실습 환경에서는 아래처럼 별도의 테이블을 하나 만드세요. 이미 있다면 멈추고 두 문장의 이름을 함께 바꿉니다.

```sql
CREATE TRANSACTION TABLE cli_orders (
    id LONG PRIMARY KEY AUTO_INCREMENT,
    item VARCHAR(100)
);
```

생성에 성공하면 같은 `Mach>`에서 다음 두 문장을 차례로 실행하세요.
`SHOW LAST ROWID`는 `machsql`이 현재 연결에서 받은 최근 결과를 보여 주는 내장 명령입니다.

```sql
INSERT INTO cli_orders(item) VALUES('pump');
SHOW LAST ROWID;
```

```text
Last ROWID : 2048
```

2048은 예시이며 실제 행마다 달라집니다. `SHOW LASTID`도 같은 값을 출력합니다. 반환할 ROWID가 없으면 `0`이 아니라 `NULL`을
출력합니다. INSERT 실패, batch, Append, loader, `INSERT ... SELECT`, UPSERT 또는 재접속
뒤에는 이전 값을 사용하지 않습니다. SELECT와 COMMIT 같은 비 INSERT 명령은 마지막 값을
유지합니다.

자동으로 증가하는 `id`와 ROWID는 서로 다른 값입니다. 조회까지 확인하고 처음에 직접 만든
테이블만 `DROP TABLE cli_orders`로 정리하세요.

테이블별 ROWID 조건과 SDK에서 확인하는 방법은
[ROWID와 INSERT 결과 ID](/kr/dbms/sql/rowid/)를 참고하십시오.

## DESC와 PRIMARY KEY 메타데이터

예를 들어 `ACCOUNT` 테이블이 있다면 `DESC ACCOUNT;`로 구조를 확인합니다. `DESC table_name`은 컬럼과 인덱스 정보에 이어 `[ PRIMARY KEY ]` 섹션을 표시합니다. 이
섹션에서 PRIMARY KEY 이름, 컬럼 이름, key sequence를 확인할 수 있습니다. TRANSACTION,
LOOKUP 및 VOLATILE 테이블의 선언된 PK와 TAG 테이블의 `NAME`이 대상이며, 일반 LOG 테이블에는
PK 행이 표시되지 않습니다.

```sql
DESC ACCOUNT;
```

이 출력은 SELECT 결과 컬럼 메타데이터와 별개입니다. SDK에서 SELECT 결과의 PK 여부를
확인하려면 [PRIMARY KEY 메타데이터 지원 범위](/kr/dbms/connect/sdk-support-scope/#support-scope-sdk-primary-key-metadata)를
참고하십시오.

## ARRAY 표시와 DESC

{{< dbms_since "v8.7.0" >}}

Machbase DBMS 8.7.0의 `DESC`는 ARRAY 컬럼을 `INT32[3]`,
`DECIMAL(12,4)[2]`와 같은 canonical 선언으로 표시합니다. 조회 결과는
`[value,null,value]` 형식이며 소문자 `null`은 element NULL입니다. 컬럼 전체가 NULL이면
일반 SQL `NULL`로 표시합니다.

빈 실습 환경에서 `SENSOR_ARRAY`를 한 번 만듭니다. 같은 이름의 테이블이 이미 있으면
새 실습 이름으로 바꾸고 생성에 성공했을 때만 입력합니다.

```sql
CREATE LOG TABLE sensor_array (id INTEGER, channels INT32[3]);
```

```sql
INSERT INTO sensor_array (id, channels)
VALUES (1, ARRAY_SPARSE(0 => 10, 2 => 30));

DESC sensor_array;
SELECT ID, CHANNELS, ARRAY_LENGTH(CHANNELS), CHANNELS[1]
  FROM SENSOR_ARRAY
 ORDER BY ID;
```

`CHANNELS[1]`은 두 번째 원소입니다. ID 1의 배열은 `[10,null,30]`, 길이는 3이며
두 번째 값은 NULL입니다. `DESC`는 `machsql` 전용 명령입니다. SDK에서 데이터만 확인할 때는
마지막 SELECT를 사용하세요. 실습을 마치면 직접 만든 테이블만 `DROP TABLE sensor_array`로 정리합니다.

ARRAY 선언, NULL 구분과 표현식은
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)을 참고하십시오.

## Named Bind Parameter

{{< dbms_since "v8.7.0" >}}

`machsql`의 `PREPARE` SQL에는 `:name` marker를 사용할 수 있습니다. 값은 이름이 아니라
SQL에 나타난 순서대로 `$1`, `$2`, ... 변수에 지정합니다. 아래는 전용 `CLI_BIND_SENSOR` 테이블의 예입니다.
컬럼이 다른 이전 실습의 `SENSOR_DATA`와 섞이지 않도록 별도 이름을 사용합니다.

먼저 실습용 테이블을 만드세요. 이미 같은 이름으로 만든 테이블이 있다면
컬럼과 기존 ID 900의 유무부터 확인하세요.

```sql
CREATE LOG TABLE cli_bind_sensor (
    id INTEGER, name VARCHAR(64), value DOUBLE, parent_id INTEGER
);
```

다음 블록은 `machsql`의 `Mach>`에서 실행합니다. `$1` 등의 변수 대입과 `PREPARE CLEAN`은
해당 프로그램에서 처리합니다. 일반 드라이버로 실행할 때는 SDK의 매개변수 바인딩을 사용하세요.

```sql
PREPARE INSERT INTO CLI_BIND_SENSOR (ID, NAME, VALUE)
        VALUES (:id, :name, :value);
$1 := 900;
$2 := 'machsql-client';
$3 := 72.125000;
EXECUTE;
PREPARE CLEAN;
```

같은 이름이 반복되어도 각 발생 위치에 값을 지정합니다.

```sql
PREPARE SELECT ID, NAME
        FROM CLI_BIND_SENSOR
        WHERE ID = :id OR PARENT_ID = :id;
$1 := 900;
$2 := 900;
EXECUTE;
PREPARE CLEAN;
```

빈 테이블에서 각 블록을 한 번 실행했다면 `900`과 `machsql-client`가 한 행에 표시됩니다.
실습을 마친 뒤 이번에 만든 테이블만 `DROP TABLE cli_bind_sensor`로 정리합니다.

이름 문법과 발생 순서 규칙은
[Named Bind Parameter syntax](/kr/dbms/sql/syntax/named-bind-parameter-syntax/)를
참고하십시오.

## 사용 예시

**운영체제 터미널**에서 SQL 콘솔을 엽니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

**`Mach>`에서** 테이블 목록을 확인한 뒤 `sensor_data`가 있다면 구조를 조회합니다.

```sql
SHOW TABLES;
SHOW TABLE sensor_data;
EXIT;
```

**터미널에서** `report.sql`에 저장한 조회를 실행하고 결과를 CSV로 남깁니다.
`-i`는 시작 배너를 숨깁니다. 파일 생성과 반환 행 수를 모두 확인하세요.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f report.sql -o report_output.csv -i
```

## DFQ 파일 설명과 도움말

{{< dbms_since "v9.0.0" >}}

```sql
DESC '/srv/dfq/sensor.csv';
DESC '/srv/dfq/sensor.h5';
HELP READ;
HELP READ PARQUET;
HELP READ SQL;
```

DESC는 서버 파일을 열어 구조, 컬럼, 대표 조회를 설명합니다. 같은 이름의 실제 관계가 있으면
기존 DESC를 우선합니다. 내부 대상이 여럿인 파일은 목록을 확인하고 READ의 dataset, array,
target 등으로 선택합니다. HELP는 machsql에 포함된 정적 도움말이며 파일을 열지 않습니다.
자세한 [파일 탐색 절차](/kr/dbms/files/read/inspect/)와 [READ 문법](/kr/dbms/sql/syntax/read-syntax/)을 참고하십시오.

## 대형 ARRAY 화면 출력과 내보내기

{{< dbms_since "v9.0.0" >}}

DESC는 원소 타입과 선언 상한을 표시합니다. 화면에서 폭을 넘은 ARRAY는 `...`을 표시할 수
있습니다. SELECT를 SQL 파일에 저장하고 `machsql -f export_samples.sql -o samples.csv -i`로
전체 원소를 CSV에 기록합니다. FLOAT와 DOUBLE의 NaN, ±Inf, 원소 NULL과 음의 0을 보존해
재적재하려면 [machloader](/kr/dbms/reference/command-line-tools/machloader/#array-컬럼)에 같은 ARRAY 스키마를 준비합니다.
`machloader -i -I`에서 소문자 `-i`는 입력, 대문자 `-I`는 진행 출력 축소입니다.
ARRAY를 포함하는 테이블의 입력은 INSERT 경로를 사용합니다.

## 논리값 출력

{{< dbms_since "v9.0.0" >}}

BOOLEAN과 논리식은 true, false 또는 NULL로 표시됩니다. 정수 0, 1과 구분하세요. 스크립트의 각 SQL은 개별 요청으로 전송합니다.

[실행 단위](/kr/dbms/sql/syntax/#one-statement)

CSV 출력에서 NULL은 빈 필드입니다. TIME의 정밀도가 의심되면 서버에서 문자로 변환한 값과 비교합니다.

```sql
SELECT CURRENT_DATE AS d, LOCALTIME AS tm, TRUE AS b, NOW() AS ts
FETCH FIRST ROW ONLY;
SELECT LOCALTIME(9) AS clock_value,
       CAST(LOCALTIME(9) AS VARCHAR(18)) AS clock_text;
```

## 적재 도움말

{{< dbms_since "v9.0.0" >}}

터미널의 `machsql --help`는 실행 옵션을 보여 줍니다. 아래 문장은 접속 후 `Mach>`에서 SQL 구문을 확인합니다.

```sql
HELP VALIDATE;
HELP COPY;
HELP INSERT SELECT;
HELP READ CSV;
```

[VALIDATE](/kr/dbms/sql/syntax/validate/) · [COPY](/kr/dbms/sql/syntax/copy-syntax/)

## 9.0 Standard · BACKUP {#unified-backup}

[BACKUP TABLE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#rail-backup-table) · [SHOW BACKUP](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#show-backup) · [VERIFY / DROP / RECLAIM](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#manage-backup) · [MOUNT TABLE](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#mount-table) · [BACKUP POLICY](/kr/dbms/sql/syntax/backup-restore-mount-syntax/#policy)

[백업 실습](/kr/dbms/backup/first/) · [범위 선택](/kr/dbms/backup/scope/) · [자동 정책](/kr/dbms/backup/policy/)

```text
HELP BACKUP DATABASE;
HELP MOUNT TABLE;
HELP SHOW BACKUP;
HELP CREATE BACKUP POLICY;
```
