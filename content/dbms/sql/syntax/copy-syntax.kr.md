---
type: dbms
title: COPY FROM FILE / COPY TO FILE
weight: 232
toc: true
description: "FROM은 파일의 행을 테이블에 넣고 TO는 SELECT 결과를 한 파일에 씁니다. 먼저 데이터가 이동하는 방향을 선택하세요."
aliases:
  - /dbms/reference/sql/syntax/copy-syntax/
  - /dbms-9.0/reference/sql/syntax/copy-syntax/
---

{{< dbms_since "v9.0.0" >}}

| 목적 | 시작 구문 | 파일·테이블에 미치는 영향 |
|---|---|---|
| 파일 내용과 타입만 확인 | [SELECT ... FROM READ(...)](/kr/dbms/sql/syntax/read-syntax/) | 결과를 조회 |
| 적재 오류를 먼저 검사 | [VALIDATE COPY](/kr/dbms/sql/syntax/validate/) | 대상은 그대로 두고 검사 결과 1행 반환 |
| 파일의 열을 직접 저장 | [COPY ... FROM FILE](#copy-from) | 대상 테이블에 행 추가 |
| 필요한 행만 고르거나 변환 | [INSERT ... SELECT](/kr/dbms/sql/syntax/dml-syntax/#insert-select) | SELECT 결과를 대상에 추가 |
| 조회 결과를 저장 | [COPY (SELECT ...) TO FILE](#copy-to) | 로컬 파일이나 원격 객체 하나를 생성 |

원본 바이트를 그대로 복사하려면 [ALTER STAGE … COPY FILE](/kr/dbms/stage/file-actions/)을 사용합니다. CSV를 Parquet로 바꾸려면 [READ와 COPY TO FILE](/kr/dbms/files/stage-analysis/)을 조합합니다.

## COPY FROM FILE {#copy-from}

{{< sql_syntax name="copy-from-file" >}}

[STAGE 입력](/kr/dbms/stage/quick-start/#load)은 `FROM FILE '@SYS.PLC_DATA/part-01.csv'`처럼 지정합니다. 같은 STAGE의 여러 파일을 지정할 수 있습니다. 원본에는 READ, 대상 테이블에는 INSERT가 필요합니다.

[파일 적재 실습](/kr/dbms/ingestion/validate-load/) · [권한 설정](/kr/dbms/files/read/operations/#load-access)

Standard Edition에서 DB 서버가 읽을 수 있는 파일과 이미 만든 대상 테이블이 필요합니다.
파일 경로는 작은따옴표로 묶습니다. 대상과 원본의 열 순서가 다르면 **대상 열 목록 또는 BY NAME 중
한 가지**를 선택합니다. 명시적 대상 열 목록은 테이블 뒤, `BY NAME`은 파일 옵션 뒤에 둡니다.

```text
[VALIDATE] COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]
```

`FORMAT`을 생략하면 READ가 형식을 판정합니다.
형식을 지정할 때에는 `FORMAT CSV`처럼 씁니다. 옵션을 추가할 때에는 `WITH ('header=true')`처럼
각 옵션을 따옴표로 감싸고 괄호 안에서 쉼표로 구분합니다.
`METADATA`는 TAG 메타데이터를 대상으로 합니다.
파일의 일반 데이터 열을 읽으며, 같은 옵션과 열 매핑을 쓴 `INSERT INTO ... SELECT * FROM READ(...)`와 같은 방식으로 처리합니다.

| 형식 | 확인할 내용 |
|---|---|
| CSV, TSV | 헤더, 타입, NULL 표식과 읽기 오류 |
| JSON, JSONL, Parquet | 필드 이름과 타입, 서버의 형식 지원 |
| NPY, NPZ, HDF5 | 배열과 그룹 선택. NPZ `arrays_as_columns=true`, HDF5 `group=/` |
| MCAP, LeRobot | `topic`, `target`, `project.*` |

원격 URI와 여러 경로는 READ의 지원 범위와 권한을 따릅니다. SQL 문자열 원본, 목록·스키마·검사 모드, RAW 및 envelope 출력은 직접 적재할 수 없습니다.

[매핑 실습](/kr/dbms/sql/syntax/validate/#mapping)의 빈 ZZ_MAP과 [원본](/assets/dbms-9.0/dfq/validation/sensors.csv), [수정 파일](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv)을 함께 검사하면 정상 4건, 거부 3건입니다.
두 파일의 열 순서는 LABEL, ID입니다. 대상 테이블의 열은 ID, LABEL 순서이므로 헤더와
`BY NAME`을 함께 사용합니다. 첫 파일에서 LABEL 길이 초과로 거부된 ID 2는 키를 선점하지 않아
다음 파일의 올바른 ID 2가 통과합니다.

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors.csv', '/srv/dfq/sensors-fixed.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

이 문장은 검사만 수행합니다. 교정 전후 파일을 모두 적재하지 마세요.
[정상 행 적재와 수정 파일만 재처리](/kr/dbms/ingestion/validate-load/#load)에서 확인한 범위를
기준으로 실제 적재 파일을 정합니다. [오류 처리 정책](/kr/dbms/sql/syntax/validate/#policy)에 따라
CSV·TSV의 읽기 오류와 대상 제약 오류를 각각 처리할 수 있습니다.

## COPY TO FILE {#copy-to}

{{< sql_syntax name="copy-to-file" >}}

DFE(Direct File Export)는 SELECT 결과를 파일 또는 객체 하나로 저장합니다. COPY로 테이블, 뷰, 집계 결과 또는 다른 파일에서 읽은 행을 내보낼 수 있습니다.

Linux, macOS, Windows의 Standard Edition에서 지원합니다. Parquet 출력에는 Arrow, HDF5 출력에는 HDF5 라이브러리, 원격 저장에는
libcurl이 포함된 빌드가 필요합니다.

### 문법

```bnf
<copy> ::= "COPY" "(" <select> ")" "TO" "FILE" <destination>
           "FORMAT" <format> <mode-opt> <with-opt>
<destination> ::= <sql-string>
<format> ::= "PARQUET" | "CSV" | "TSV" | "JSONL" | "JSON" | "NPY" | "NPZ" | "HDF5"
<mode-opt> ::= ε | "MODE" "CREATE" | "MODE" "REPLACE"
<with-opt> ::= ε | "WITH" "(" <s3-option> ")"
<s3-option> ::= "'" "target.s3.profile=" <profile-name> "'"
```

SELECT를 괄호로 감싸고 서버 경로나 URI 하나를 작은따옴표로 지정합니다. 확장자와 관계없이 FORMAT이 출력 형식을 결정합니다. FORMAT, MODE, WITH
순서를 지킵니다. ε는 생략을 뜻합니다.

| 대상 | CREATE (기본값) | REPLACE |
| --- | --- | --- |
| 경로 또는 file URI | 새 파일 생성 | 문법 오류 |
| S3 URI | 조건부 생성 | 생성 또는 교체 |
| HTTPS PUT | `If-None-Match: *` | 조건 없는 PUT |
| [STAGE](/kr/dbms/stage/quick-start/#export) | 새 파일만 생성 | 사용 불가 |

`TO FILE '@SYS.REPORTS/avg.parquet'`에는 쓰기 가능한 STAGE의 `WRITE` 권한이 필요합니다. S3 STAGE에서는 등록된 프로필을 사용하므로 `WITH`로 교체할 수 없습니다. 다음 프로필 옵션은 S3 URI를 직접 쓸 때 적용합니다.

WITH에는 S3에서만 `WITH ('target.s3.profile=archive-writer')`처럼 옵션 하나를 지정합니다. 이름이 겹치는 컬럼은 별칭으로 구분하고 미지원
타입은 CAST로 변환합니다. 컬럼 순서는 SELECT 목록을 따릅니다. 일정한 행 순서가 필요하면 동률을 구분하는 키까지 ORDER BY에 지정합니다.

### 권한

경로나 URI를 직접 지정할 때는 SYS가 현재 DB의 사용자에게 대상 COPY 권한을 부여합니다. 테이블·뷰에는 조회 권한이 필요합니다. READ 입력에는 별도 READ 권한이 필요합니다.
준비된 문장도 실행마다 권한을 다시 확인합니다.

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

DIRECTORY는 절대경로로 지정한 디렉터리와 그 하위에 적용됩니다. ENDPOINT는 HTTPS 스킴, 호스트, 유효 포트, 자격증명 출처를 비교합니다. 기본 포트는
443입니다. 경로, 쿼리, 호스트 패턴은 지정할 수 없습니다. 객체 키 제한은 스토리지에서 설정합니다.

[권한과 운영](/kr/dbms/files/export/operations/)

### 실행 결과

machsql에는 `N row(s) saved.`가 표시됩니다. 0행이면 `No row saved.`가 표시되며 빈 결과 파일도 생성됩니다.

`COPY TO FILE`은 일반 문장으로 실행하고 저장한 행 수를 확인합니다.
출력 파일의 내용을 보려면 별도의 SELECT에서 READ를 사용합니다.
이 규칙은 요약 한 행을 반환하는 `VALIDATE COPY`와 구분하세요.

### 예제

먼저 서버에 `/srv/export`가 있고 `hello.csv`는 없는지 확인합니다.

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');
```

저장한 파일을 읽으면 정수 4659 한 건이 나옵니다. 파일이 이미 있으면 다른 이름으로 실행합니다.

다음은 별개의 S3 예제입니다. `dfe_events`와 쓰기 가능한 버킷, 서버의 프로필이 준비된 경우에
사용합니다. 테스트용 버킷·키와 프로필명으로 바꾸세요.

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 's3://sensor-archive/daily/events.parquet'
FORMAT PARQUET MODE CREATE
WITH ('target.s3.profile=archive-writer');
```

[시작하기](/kr/dbms/files/export/getting-started/) · [S3 객체 저장](/kr/dbms/files/export/s3/) · [테이블 데이터 추출과 분석 결과 저장](/kr/dbms/files/export/table-export/) · [문제 해결과 지원 범위](/kr/dbms/files/export/troubleshooting/)

### 날짜와 시각의 정밀도

{{< dbms_since "v9.0.0" >}}

Parquet에서 TIME은 time64[ns]이고 시간대 없는 TIMESTAMP는 타입과 정밀도 정보를 가진 ISO 문자열입니다.

[파일별 매핑](/kr/dbms/files/export/types/#file90)

### 숫자 배열 저장과 복원 {#copy-array}

{{< dbms_since "v9.0.0" >}}

한 행의 배열 전체를 저장하려면 `SELECT id, a`를 사용합니다. 개별 측정값을 별도 열로 저장하려면 `SELECT id, a[0], a[1], a[2]`처럼 원소를 선택합니다.

정수와 실수 배열을 지원합니다. DECIMAL 배열은 지원하지 않습니다. [숫자 배열 저장과 복원](/kr/dbms/files/export/types/#numeric-arrays) ·
[COPY / READ](/kr/dbms/files/export/formats/#array-formats)
