---
type: dbms
title: STAGE · 위치와 권한, 파일 관리
weight: 234
toc: true
description: "STAGE를 등록·변경·삭제하고 파일을 찾거나 사용자 권한을 부여·회수하는 SQL 문법을 확인합니다."
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

[생성](#create) · [목록 조회](#directory-select) · [파일 변경](#file-actions) · [삭제](#drop) · [이전 문법](/kr/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)

## 이름과 경로 {#notation}

| 대상 | 명령 | 파일 경로 |
|---|---|---|
| USER | `ALTER STAGE @~` | `'@~/a.csv'` |
| Internal | `CREATE STAGE REPORTS` | `'@REPORTS/a.csv'` |
| External | `DESC STAGE SYS.PLC_DATA` | `'@SYS.PLC_DATA/a.csv'` |

이름은 인스턴스 전체에서 소유자별로 유일합니다. 소유자를 생략하면 본인 소유를 찾습니다. 식별자는 따옴표 없이 영문자·숫자·`_`·`$`를 쓰며 숫자로 시작할 수 없습니다. 파일 경로는 대소문자를 구분합니다.

등록·권한 변경 DDL 전에 트랜잭션을 정리하세요. 암묵적 커밋이 발생하거나 저장점이 있으면 거부될 수 있습니다. 파일 작업은 현재 트랜잭션을 커밋하지 않습니다.

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```text
CREATE STAGE [IF NOT EXISTS] name [READ ONLY | READ WRITE];
CREATE STAGE [IF NOT EXISTS] [owner.]name LOCATION 'root'
    [PROFILE 'server-profile'] [READ ONLY | READ WRITE] [COMMENT 'text'];
```

```sql
CREATE STAGE REPORTS;
CREATE STAGE IF NOT EXISTS PLC_DATA LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

### 기본 모드 {#default-mode}

- `LOCATION` 생략 시 일반 사용자도 자기 소유의 Internal을 만들 수 있습니다. 기본은 READ WRITE입니다. 소유자와 SYS가 모드를 바꿀 수 있습니다.
- `LOCATION`을 지정하면 External입니다. SYS만 생성과 모드 변경이 가능하며 기본은 READ ONLY입니다. 소유자를 생략하면 SYS 소유입니다.
- `IF NOT EXISTS`는 같은 종류의 기존 정의와 권한을 유지합니다. 다른 종류와 이름이 충돌하면 실패합니다. READ ONLY에서는 SYS와 소유자도 파일을 추가·변경할 수 없습니다.

### 옵션 순서와 길이 {#stage-limits}

`LOCATION`을 가장 먼저, `PROFILE`은 모드 앞에, `COMMENT`는 마지막에 한 번만 씁니다. 각 문자열의 최대 길이는 바이트 기준입니다. 여러 바이트를 쓰는
문자는 입력 가능한 글자 수가 줄어듭니다.

| 항목 | 최대 바이트 |
|---|---:|
| `LOCATION` | 4,096 |
| `PROFILE` | 100 |
| `COMMENT` | 1,024 |

각 한도와 별개로 서버 파일 시스템과 저장소의 경로 제한도 적용됩니다. [S3 프로필 사용 예제](/kr/dbms/stage/storage/#s3)

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

SHOW와 DESC의 `STAGE_TYPE`은 USER, INTERNAL, EXTERNAL 중 하나입니다. 관리형 경로는 표시하지 않습니다.

```sql
SHOW STAGES;
```

`OWNER_NAME`, `NAME`, `PROVIDER`, `ACCESS_MODE`, `CAN_READ`, `CAN_WRITE`, `COMMENT`, `STAGE_TYPE`를 반환합니다. 활성 여부는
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
DESC STAGE { [owner.]name | @~ };
```

```sql
DESC STAGE @~;
DESC STAGE SYS.PLC_DATA;
```

SHOW의 열에 `STAGE_ID`, `LOCATION`, `PROFILE`, `CREATED_TIME`, `MODIFIED_TIME`이 추가됩니다. 소유자를 생략하면 현재
사용자가 소유한 이름만 찾습니다.

SYS가 보는 `LOCATION`은 `/data/factory/plc`입니다. ANALYST처럼 권한만 받은 계정에서는 이 값이 NULL이어도 `CAN_READ=1`이면 읽을 수
있습니다. `CAN_WRITE=1`은 DB가 허용한 상태입니다. 실제 저장소의 쓰기 권한과 같은 이름의 출력 파일이 있는지도 확인하세요.

<a id="list"></a>
<a id="list-options"></a>
<a id="list-examples"></a>
<a id="list-columns"></a>
<a id="list-access"></a>
<a id="list-errors"></a>
<a id="list-plc"></a>
<a id="rail-list-stage"></a>

## SELECT와 DESC로 목록 조회 {#directory-select}

```sql
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES, LAST_MODIFIED, VERSION
FROM '@~/' ORDER BY RELATIVE_PATH;
```

기본 범위는 바로 아래 한 단계입니다. `ENTRY_TYPE`은 FILE 또는 DIRECTORY입니다. 제공되지 않는 값은 NULL입니다. `LIMIT`을 생략하면 일치하는 모든 항목을 반환합니다. 큰 저장소는 폴더부터 좁히세요. [조건 검색과 다음 페이지](/kr/dbms/stage/listing/#next-page)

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

- `SET READ ONLY`는 기존 WRITE 부여 기록을 유지합니다. 다시 쓰기를 허용하면 권한이 남은 계정만 쓸 수 있습니다. PUT·GET은 전송 중에도 권한을 재확인합니다. 권한 회수나 READ ONLY 전환으로 전송이 중단될 수 있으며 PUT은 파일 공개 직전에도 검사합니다.
- `RENAME TO`는 ID와 권한, 파일 위치를 유지합니다. 이후 파일을 쓸 때는 `'@SYS.OLD_REPORTS/avg.csv'`처럼 SQL의 경로도 바꿉니다.

## ALTER STAGE · FILE / DIRECTORY {#file-actions}

아래 7개 문장의 `[owner.]name` 자리에 `@~`를 사용할 수 있습니다. 예를 들어 `ALTER STAGE @~ ADD DIRECTORY 'work';`로 개인 폴더를 만듭니다.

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
DROP STAGE [IF EXISTS] [owner.]name [CASCADE];
```

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

사용 중인 커서나 의존하는 뷰가 있으면 이름 변경과 등록 해제가 거부됩니다. [오류별 대처](/kr/dbms/stage/operations/#errors)

`IF EXISTS`는 해당 이름이 없을 때의 오류만 피합니다. 파일 삭제용 `PURGE` 옵션은 없습니다. 같은 이름으로 다시 만들면 새 ID가 부여되므로 권한을 다시 설정하고
[기존 준비문을 갱신](/kr/dbms/stage/operations/#prepare-again)하세요.

- **Internal** · 비어 있지 않으면 기본 DROP은 실패합니다. `CASCADE`는 **파일과 폴더까지 삭제**합니다.
- **External** · 등록과 권한만 제거합니다. 원본은 유지되고 CASCADE는 거부됩니다.
- **USER** · 개인 공간 자체를 삭제할 수 없습니다.
