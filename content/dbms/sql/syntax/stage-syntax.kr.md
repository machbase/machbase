---
type: dbms
title: STAGE · 위치와 권한, 파일 관리
weight: 234
toc: true
description: "STAGE를 등록·변경·삭제하고 파일을 찾거나 사용자 권한을 부여·회수하는 SQL 문법을 확인합니다."
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[파일 목록 문법](#list) · [PREFIX · AFTER · LIMIT](#list-options) · [반환 컬럼](#list-columns) · [목록 조회 오류](#list-errors)

관리 명령에는 `SYS.PLC_DATA`처럼 객체 이름을 씁니다. 파일을 열 때는 `'@SYS.PLC_DATA/part-01.csv'`처럼 `@`와 상대 경로를 포함한 SQL
문자열을 씁니다. [센서 CSV 실습](/kr/dbms/stage/quick-start/)에서 실행 순서와 결과를 확인하세요.

| 작업 | 명령 | 실행 계정 |
|---|---|---|
| 등록·모드 변경 | [CREATE](#create) · [ALTER SET](#alter) | SYS |
| 소유한 객체 관리 | [ALTER RENAME](#alter) · [DROP](#drop) · [GRANT](#grant) · [REVOKE](#revoke) | SYS 또는 소유자 |
| 등록 정보 확인 | [SHOW](#show) · [DESC](#desc) | 해당 계정의 공개 범위 |
| 파일 목록 조회 | [LIST](#list) | READ 권한 필요 |
| 파일과 폴더 변경 | [ALTER STAGE … FILE / DIRECTORY](#file-actions) | [작업별 권한](/kr/dbms/stage/privileges/#changes) |
| 디렉터리 탐색과 SQL 집계 | [SELECT · DESC](#directory-select) · [READ 옵션](#directory-options) | READ 권한 필요 |

이 페이지의 예제는 명령별로 선택해서 실행하세요. `REPORTS`와 `ANALYST`는 실습에서 준비한 출력용 STAGE와 사용자입니다. `REVOKE`, `ALTER`,
`DROP`은 기존 설정을 바꿉니다.

## 이름과 경로 표기 {#notation}

구문에서 `[ ]`는 생략 가능한 부분입니다. `{ }` 안에서는 `|`로 구분된 항목 중 하나를 선택합니다. 대괄호, 중괄호와 세로줄은 입력하지 않습니다.

| 쓰는 곳 | 표기 예 | 해석 |
|---|---|---|
| `DESC`, `LIST`, `ALTER`, `DROP`, `GRANT`, `REVOKE` | `SYS.PLC_DATA` | 현재 논리 DB의 SYS 소유 객체 |
| `PREFIX`, `AFTER` | `'logs/part-01.csv'` | 기준 위치 아래의 상대 경로 |
| `READ()`, `COPY`, `VALIDATE COPY` | `'@SYS.PLC_DATA/part-01.csv'` | STAGE와 파일을 함께 지정 |

- STAGE 이름과 소유자에는 따옴표를 쓰지 않습니다. 영문자, 숫자, `_`, `$`를 사용하며 숫자로 시작할 수 없습니다. 파일 경로는 대소문자를 구분합니다.
- ANALYST에게 SYS 소유의 PLC_DATA를 공유해도 `LIST STAGE PLC_DATA`는 ANALYST 소유의 이름을 찾습니다. 공유받은 위치는 `LIST STAGE SYS.PLC_DATA`로 확인합니다.
- 등록·변경·해제와 권한 변경은 DDL입니다. 실행 전에 진행 중인 트랜잭션을 정리하세요. DDL 직전의 변경은 암묵적으로 커밋될 수 있으며 저장점이 남아 있으면 DDL이 거부됩니다.

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```text
CREATE STAGE [IF NOT EXISTS] [owner.]name
    LOCATION 'root'
    [PROFILE 'server-profile']
    [READ ONLY | READ WRITE]
    [COMMENT 'text'];
```

```sql
CREATE STAGE IF NOT EXISTS PLC_DATA
    LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

| 항목 | 의미와 생략 시 동작 |
|---|---|---|
| `IF NOT EXISTS` | 같은 소유자의 동명 STAGE가 있으면 정의와 권한을 그대로 유지 |
| `[owner.]name` | 따옴표 없는 이름. 생성 시 소유자를 생략하면 SYS |
| `LOCATION` | 필수. 기존 절대 디렉터리, 로컬 file URI 또는 `/`로 끝나는 원격 기준 주소 |
| `PROFILE` | S3에 사용할 서버 프로필 이름. SQL에 접속 키를 넣지 않음 |
| `READ ONLY` · `READ WRITE` | 기본은 읽기 전용. 쓰기 지원은 [저장소](/kr/dbms/stage/storage/)에 따라 다름 |
| `COMMENT` | 용도 설명. 생략 가능 |

### 모드를 생략하면 어떻게 되나요? {#default-mode}

다음 두 문장은 **같은 읽기 전용 설정**입니다. 새 실습 DB에서 한 가지만 실행하세요.

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc';
```

```sql
CREATE STAGE PLC_DATA LOCATION '/data/factory/plc' READ ONLY;
```

`READ ONLY`는 이 STAGE를 통한 새 파일 생성을 SYS와 소유자까지 포함해 차단합니다. 운영체제나 저장소의 권한은 그대로입니다. 예를 들어 수집기가 자체 권한으로
`/data/factory/plc/part-02.csv`를 복사하면 등록을 다시 할 필요 없이 다음 문장으로 읽을 수 있습니다.

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-02';
SELECT COUNT(*) FROM READ('@SYS.PLC_DATA/part-02.csv', 'header=true');
```

| 작업 | 생략 또는 READ ONLY | READ WRITE |
|---|---|---|
| `LIST STAGE` · `READ()` | READ 필요 | READ 필요 |
| `VALIDATE COPY` · `COPY … FROM FILE` | READ와 대상 INSERT 필요 | 동일 |
| `COPY … TO FILE` | 차단 | WRITE로 새 파일만 생성 |
| `GRANT WRITE` | 거부 | SYS 또는 소유자가 부여 |

일반 사용자에게는 표의 권한을 별도로 부여해야 합니다. [저장소가 지원하는 작업](/kr/dbms/stage/storage/)도 확인하세요. 입력과 반출을 분리하려면
SYS로 출력 위치를 따로 등록합니다.

```sql
CREATE STAGE REPORTS LOCATION '/data/reports' READ WRITE;
```

`IF NOT EXISTS`로 기존 STAGE를 다시 등록해도 모드는 바뀌지 않습니다. 모드 변경에는 [ALTER STAGE](#alter)를 사용합니다.

### 옵션 순서와 길이 {#stage-limits}

`LOCATION`을 가장 먼저, `PROFILE`은 모드 앞에, `COMMENT`는 마지막에 한 번만 씁니다. 각 문자열의 최대 길이는 바이트 기준입니다. 여러 바이트를 쓰는
문자는 입력 가능한 글자 수가 줄어듭니다.

| 항목 | 최대 바이트 |
|---|---:|
| `LOCATION` · `PREFIX` · `AFTER` | 4,096 |
| `PROFILE` | 100 |
| `COMMENT` | 1,024 |

각 한도와 별개로 서버 파일 시스템과 저장소의 경로 제한도 적용됩니다. [S3 프로필 사용 예제](/kr/dbms/stage/storage/#s3)

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

```sql
SHOW STAGES;
```

`OWNER_NAME`, `NAME`, `PROVIDER`, `ACCESS_MODE`, `CAN_READ`, `CAN_WRITE`, `COMMENT`를 반환합니다. 활성 여부는
[M$SYS_STAGES](/kr/dbms/reference/system-catalog/meta/#stages)에서 확인합니다.

같은 이름이 여러 개면 `OWNER_NAME`과 `NAME`을 함께 확인합니다. 다음은 [실습 권한](/kr/dbms/stage/quick-start/#register)을
받은 ANALYST가 보는 주요 열입니다.

| OWNER_NAME | NAME | ACCESS_MODE | CAN_READ | CAN_WRITE |
|---|---|---|---:|---:|
| SYS | PLC_DATA | READ ONLY | 1 | 0 |
| SYS | REPORTS | READ WRITE | 1 | 1 |

목록에서 특정 소유자만 보거나 결과를 정렬하려면 `M$SYS_STAGES`를 조회합니다.

```sql
SELECT NAME, ENABLED, CAN_READ, CAN_WRITE
FROM M$SYS_STAGES
WHERE OWNER_NAME = 'SYS'
ORDER BY NAME;
```

## DESC STAGE {#desc}

{{< sql_syntax name="desc-stage" >}}

```text
DESC STAGE [owner.]name;
```

```sql
DESC STAGE SYS.PLC_DATA;
```

SHOW의 열에 `STAGE_ID`, `LOCATION`, `PROFILE`, `CREATED_TIME`, `MODIFIED_TIME`이 추가됩니다. 소유자를 생략하면 현재
사용자가 소유한 이름만 찾습니다.

SYS가 보는 `LOCATION`은 `/data/factory/plc`입니다. ANALYST처럼 권한만 받은 계정에서는 이 값이 NULL이어도 `CAN_READ=1`이면 읽을 수
있습니다. `CAN_WRITE=1`은 DB가 허용한 상태입니다. 실제 저장소의 쓰기 권한과 같은 이름의 출력 파일이 있는지도 확인하세요.

## LIST STAGE {#list}

{{< sql_syntax name="list-stage" >}}

[폴더 탐색·파일명 검색은 SELECT](#directory-select) · [두 방식 비교](/kr/dbms/stage/listing/#choose)

하나의 STAGE에서 **파일의 상대 경로와 속성**을 조회합니다. 파일 본문은 읽지 않습니다. `SHOW STAGES`는 등록된 위치를, `DESC STAGE`는 한 위치의
설정을, `LIST STAGE`는 그 안의 파일을 보여 줍니다.

```text
LIST STAGE [owner.]name
    [PREFIX 'prefix']
    [AFTER 'relative_path']
    [LIMIT n];
```

[폴더와 파일 6개로 실습하기](/kr/dbms/stage/listing/#list-lab) ·
[다음 페이지의 실제 결과](/kr/dbms/stage/listing/#next-page)

### 인자와 처리 순서 {#list-options}

| 인자 | 생략 시 | 지정 방법 |
|---|---|---|
| `owner.` | 현재 사용자 | 공유한 사람의 이름 뒤에 점을 씁니다. |
| `name` | 필수 | `@`, 따옴표, 경로를 붙이지 않습니다. |
| `PREFIX` | 전체 경로 대상 | 상대 경로가 이 문자열로 시작하는 파일만 남깁니다. |
| `AFTER` | 처음부터 | 정렬 순서에서 지정한 상대 경로보다 뒤에 있는 파일만 남깁니다. |
| `LIMIT` | 1,000 | 1~10,000 사이의 정수 리터럴. 따옴표를 쓰지 않습니다. |

{{< dbms-path "결과를 읽는 순서" "PREFIX로 범위 선택" "AFTER까지 제외" "상대 경로 오름차순" "LIMIT만큼 반환" >}}

각 옵션은 한 번만, 위 순서로 적습니다. 앞 옵션은 생략할 수 있습니다. `LIMIT`은 파일 개수의 상한입니다. 옵션을 전부 생략해도 1,000개를 초과하면
[다음 페이지](/kr/dbms/stage/listing/#next-page)를 요청해야 합니다.

### 자주 쓰는 조합 {#list-examples}

다음 예제는 [LIST_LAB](/kr/dbms/stage/listing/#list-lab)을 준비한 후 실행합니다. 순서대로 6개 전체, 처음 2개, `logs/` 아래
4개, 지정한 경로 이후 1개, 교대조 B의 파일 2개를 반환합니다.

```sql
LIST STAGE SYS.LIST_LAB;
LIST STAGE SYS.LIST_LAB LIMIT 2;
LIST STAGE SYS.LIST_LAB PREFIX 'logs/';
LIST STAGE SYS.LIST_LAB AFTER 'logs-old.csv' LIMIT 1;
LIST STAGE SYS.LIST_LAB PREFIX 'logs/' AFTER 'logs/part-02.csv' LIMIT 2;
```

`PREFIX 'logs'`는 `logs-old.csv`도 선택합니다. 폴더에 한정하려면 끝에 `/`를 붙입니다. 하위 폴더 안의 파일도 포함됩니다. 정렬은 상대 경로 문자열
기준이므로 순번은 `part-02`, `part-10`처럼 자릿수를 맞추세요.

### 반환 컬럼 {#list-columns}

| 컬럼 | SQL 타입 | 의미 |
|---|---|---|
| `RELATIVE_PATH` | VARCHAR | 기준 위치를 제외한 경로. 다음 `AFTER` 또는 파일 조회에 사용 |
| `SIZE_BYTES` | LONG | 파일 크기(바이트). 빈 파일은 0 |
| `LAST_MODIFIED` | DATETIME | 파일 또는 객체의 최종 수정 시각 |
| `VERSION` | VARCHAR | 로컬은 NULL. S3는 제공된 VersionId 또는 ETag, 둘 다 없으면 NULL |

### 저장소와 권한 {#list-access}

- `READ`가 필요합니다. `WRITE`만 받은 사용자는 새 파일을 만들 수 있어도 목록은 볼 수 없습니다. `READ ONLY`에서도 읽기 권한이 있으면 목록을 볼 수 있습니다.
- 서버 디렉터리, `file://`, 서버에 마운트된 NAS에서는 일반 파일을 찾습니다. 빈 폴더는 표시하지 않습니다.
- [S3](/kr/dbms/stage/storage/#s3)에서는 객체 읽기와 목록 조회 권한이 다릅니다. `LOCATION`이 `s3://factory-data/production/`이면 `PREFIX '2026/12/'`만 지정합니다. `production/`은 반복하지 않습니다.
- HTTP(S)·FTP(S)·TFTP는 `LIST`를 지원하지 않습니다. 상대 경로를 알면 [READ로 직접 조회](/kr/dbms/stage/storage/#remote)합니다.

### 목록이 예상과 다를 때 {#list-errors}

`machsql -f`에서 목록 행이 보이지 않으면 [JDBC로 전체 페이지 확인](/kr/dbms/stage/listing/#jdbc-pages)을 참고하세요.

| 증상 | 확인할 사항 |
|---|---|
| 0행 | 빈 위치, 접두어 대소문자, 마지막 파일 이후의 `AFTER`를 확인합니다. 먼저 조건 없이 조회하세요. |
| `PREFIX '*.csv'` | `*`와 `%`는 일반 문자입니다. 확장자 필터는 목록을 받은 쪽에서 적용합니다. |
| `INVALID_OPTION` | `/logs/` 대신 `logs/`를 씁니다. 빈 경로 조각, `.`, `..`, 역슬래시를 피하세요. |
| `ACCESS_DENIED` | 소유자, 활성 상태, READ, 실제 저장소 권한과 심볼릭 링크를 점검합니다. |
| 구문 오류 | `@`를 빼고 옵션 순서와 LIMIT 범위를 확인합니다. `WHERE`, `LIKE`, `ORDER BY`, `OFFSET`은 붙일 수 없습니다. |

### 기존 PLC_DATA 실습에서 이어 읽기 {#list-plc}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;
```

`PREFIX`로 시작하는 상대 경로 중 `AFTER`보다 뒤에 오는 파일을 경로 순으로 최대 100개 반환합니다.
[저장소 지원 범위](/kr/dbms/stage/storage/)와 [페이지 이동 예제](/kr/dbms/stage/listing/#pages)를 확인하세요.

## SELECT와 DESC로 목록 조회 {#directory-select}

[파일 목록 처리 실습](/kr/dbms/stage/listing/#browse) ·
[폴더 탐색기](/kr/dbms/stage/listing/#explorer) · [정렬과 집계](/kr/dbms/stage/listing/#queries)

`LIST STAGE`는 하위의 파일을 경로순으로 나열합니다. 폴더도 표시하거나 크기·시각으로 정렬하려면 다음 구문을 사용합니다. 기존 `SELECT`의 WHERE, GROUP
BY, JOIN, ORDER BY, LIMIT, OFFSET을 적용할 수 있습니다.

```text
DESC '@[owner.]name[/]';
DESC '@[owner.]name/directory/';
SELECT columns FROM '@[owner.]name/directory/';
SELECT columns FROM READ('@[owner.]name/directory/'
    [, 'stage.recursive=true'] [, 'stage.pattern=pattern']);
```

```sql
DESC '@SYS.LIST_LAB/logs/';
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES
FROM '@SYS.LIST_LAB/logs/'
WHERE ENTRY_TYPE = 'FILE'
ORDER BY SIZE_BYTES DESC, RELATIVE_PATH;
```

루트는 `'@SYS.LIST_LAB'`과 `'@SYS.LIST_LAB/'`이 같습니다. 하위 폴더는 반드시 `/`로 끝냅니다. 파일을 지정한 `DESC`는 파일의 열을 설명합니다.
따옴표로 감싼 이름과 테이블·뷰가 충돌하면 `READ()`로 STAGE를 명시하세요.

[목록 5개 컬럼과 NULL](/kr/dbms/stage/listing/#describe) ·
[SQL 페이지 이동](/kr/dbms/stage/listing/#offset) ·
[목록과 데이터의 차이](/kr/dbms/stage/listing/#contents)

### READ 목록 옵션 {#directory-options}

| 옵션 | 기본값 | 허용값과 동작 |
|---|---|---|
| `stage.recursive` | `false` | 소문자 `true`로 하위 전체 탐색, `false`로 한 단계만 탐색 |
| `stage.pattern` | 필터 없음 | 빈 문자열이 아닌 [파일명 패턴](/kr/dbms/stage/listing/#patterns). 일치한 파일만 반환 |

```sql
SELECT RELATIVE_PATH FROM READ('@SYS.LIST_LAB/logs/',
    'stage.recursive=true', 'stage.pattern=*.csv')
ORDER BY RELATIVE_PATH;
```

| 잘못된 지정 | 수정 방법 |
|---|---|---|
| `stage.recursive=1`, `stage.recursive=yes` | `true` 또는 `false`만 지정 |
| `stage.pattern=` | 옵션 생략 또는 `stage.pattern=*`로 파일만 조회 |
| `stage.pattern=logs/*.csv` | 첫 인자에 `logs/`를 붙이고 패턴은 `*.csv`로 지정 |
| 옵션 중복·여러 경로·단일 파일 | STAGE 루트나 디렉터리 한 곳에 각 옵션을 한 번씩 별도 문자열로 지정 |
| `format`, `header`, `mode`, `source.mode`와 혼용 | 목록을 조회한 후 선택한 파일을 별도 SQL로 읽기 |

SELECT 목록은 LIST의 10,000건 상한이 적용되지 않습니다. 실행 중 목록을 메모리에 보관하므로 큰 저장소에서는
[탐색 범위와 접근 권한](/kr/dbms/stage/listing/#listing-errors)을 먼저 확인하세요.

## GRANT ON STAGE {#grant}

{{< sql_syntax name="grant-stage" >}}

```text
GRANT {READ | WRITE | READ, WRITE | WRITE, READ}
    ON STAGE [owner.]name TO user;
```

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

REPORTS는 `READ WRITE` 모드여야 합니다. `READ ONLY`에서는 WRITE를 포함한 부여 문장 전체가 실패합니다.
[모드와 사용자 권한 비교](/kr/dbms/stage/privileges/#pause)

`READ WRITE`는 등록할 때 쓰는 모드입니다. 두 권한을 줄 때는 `READ, WRITE`처럼 **쉼표**를 넣습니다. `WRITE, READ`도 가능합니다. 같은 권한을 두
번 쓰거나 `GRANT COPY ON STAGE`를 쓰면 구문 오류입니다.

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

아래 문장은 기존 READ 권한을 회수하지 않습니다.

```sql
GRANT WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

## REVOKE ON STAGE {#revoke}

{{< sql_syntax name="revoke-stage" >}}

```text
REVOKE {READ | WRITE | READ, WRITE | WRITE, READ}
    ON STAGE [owner.]name FROM user;
```

```sql
REVOKE WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

ANALYST에게 따로 부여한 READ는 유지됩니다. 변경은 다음 실행 또는 새 파일 열기부터 적용됩니다.

두 권한을 모두 회수할 경우 아래 문장을 위의 단일 회수 예제 대신 사용합니다. 회수 뒤에는
[명시적 부여 내역](/kr/dbms/reference/system-catalog/meta/#stage-grants)을 확인하세요. 직접 경로나 URI에 부여한 권한은 그대로입니다.

```sql
REVOKE READ, WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

## ALTER STAGE {#alter}

{{< sql_syntax name="alter-stage" >}}

```text
ALTER STAGE [owner.]name SET {READ ONLY | READ WRITE};
ALTER STAGE [owner.]name RENAME TO new_name;
```

```sql
ALTER STAGE SYS.REPORTS SET READ ONLY;
ALTER STAGE SYS.REPORTS RENAME TO OLD_REPORTS;
```

`RENAME TO`에는 새 이름만 씁니다. 위치나 프로필을 바꾸려면 [새 STAGE로 전환](/kr/dbms/stage/manage/#move)하세요.

### 쓰기를 다시 허용할 때 {#resume}

앞에서 이름을 변경했다면 새 이름을 사용하세요. 다음은 SYS가 쓰기를 다시 허용하고 상태를 확인하는 예입니다.

```sql
ALTER STAGE SYS.OLD_REPORTS SET READ WRITE;
DESC STAGE SYS.OLD_REPORTS;
```

- `SET READ ONLY`는 기존 WRITE 부여 기록을 유지합니다. 다시 쓰기를 허용하면 권한이 남은 계정만 쓸 수 있습니다. 이미 전송 중인 파일은 완료될 수 있습니다.
- `RENAME TO`는 ID와 권한, 파일 위치를 유지합니다. 이후 파일을 쓸 때는 `'@SYS.OLD_REPORTS/avg.csv'`처럼 SQL의 경로도 바꿉니다.

## ALTER STAGE · FILE / DIRECTORY {#file-actions}

{{< sql_syntax name="stage-file" >}}

{{< sql_syntax name="stage-directory" >}}

```text
ALTER STAGE [owner.]name COPY FILE source TO target;
ALTER STAGE [owner.]name RENAME FILE source TO target;
ALTER STAGE [owner.]name DROP FILE [IF EXISTS] path;
ALTER STAGE [owner.]name ADD DIRECTORY [IF NOT EXISTS] path;
ALTER STAGE [owner.]name COPY DIRECTORY source TO target;
ALTER STAGE [owner.]name RENAME DIRECTORY source TO target;
ALTER STAGE [owner.]name DROP DIRECTORY [IF EXISTS] path [RESTRICT | CASCADE];
```

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

`RENAME TO`는 등록 이름을 변경합니다. `RENAME FILE`과 `RENAME DIRECTORY`는 실제 항목을 이동합니다. 양쪽 상대 경로 모두 지정한 STAGE 루트 기준입니다. 기본 삭제 모드는 RESTRICT입니다.

```sql
ALTER STAGE SYS.DATA ADD DIRECTORY 'daily';
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO 'daily/input.csv';
ALTER STAGE SYS.DATA RENAME FILE 'daily/input.csv' TO 'daily/day01.csv';
```

결과는 한 행입니다. 변경 전 실패하면 SQL 오류를 반환합니다. 여러 항목을 처리하다 오류가 발생하면 첫 오류에서 중단합니다.

| 컬럼 | 의미 |
|---|---|
| OPERATION | 하위 명령명 (예: COPY FILE) |
| SOURCE / TARGET | STAGE는 소유자가 포함된 논리 경로. ADD는 SOURCE, DROP은 TARGET이 NULL |
| STATUS | SUCCESS 또는 [PARTIAL_SUCCESS](/kr/dbms/stage/operations/#partial) |
| MESSAGE | IF 절로 생략한 이유(SUCCESS) 또는 부분 성공의 상세 내역 |

[파일 경로](/kr/dbms/stage/file-actions/#paths) · [폴더 복사와 삭제](/kr/dbms/stage/directory-actions/) · [작업별 권한](/kr/dbms/stage/privileges/#changes)

## DROP STAGE {#drop}

{{< sql_syntax name="drop-stage" >}}

```text
DROP STAGE [IF EXISTS] [owner.]name;
```

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

사용 중인 커서나 의존하는 뷰가 있으면 이름 변경과 등록 해제가 거부됩니다. [오류별 대처](/kr/dbms/stage/operations/#errors)

`IF EXISTS`는 해당 이름이 없을 때의 오류만 피합니다. 파일 삭제용 `PURGE` 옵션은 없습니다. 같은 이름으로 다시 만들면 새 ID가 부여되므로 권한을 다시 설정하고
[기존 준비문을 갱신](/kr/dbms/stage/operations/#prepare-again)하세요.
