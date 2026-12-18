---
type: dbms-v2
title: COPY FROM FILE / COPY TO FILE
weight: 231
toc: true
original: /kr/dbms/reference/sql/syntax/copy-syntax/
---

{{< dbms_since "v9.0.0" >}}

## COPY FROM FILE {#copy-from}

{{< sql_syntax name="copy-from-file" >}}

[파일 적재 실습](/kr/dbms-v2/ingestion/validate-load/) · [권한 설정](/kr/dbms-v2/files/read/operations/#load-access)

Standard Edition에서 서버가 읽을 수 있는 파일을 테이블로 적재합니다.
`VALIDATE`를 붙이면 적재 없이 검사합니다.
[COPY TO FILE](#copy-to)은 조회 결과를 파일로 내보냅니다.

```text
[VALIDATE] COPY table_name [METADATA] [(column_list)]
FROM FILE 'path_or_uri' [, 'another_path_or_uri' ...]
[FORMAT format_name]
[WITH ('key=value', ...)]
[BY NAME]
[ON ERROR STOP | ON ERROR IGNORE]
```

`FORMAT`을 생략하면 READ가 형식을 판정합니다.
`WITH`에는 READ 옵션을 문자열로 지정합니다.
`METADATA`는 TAG 메타데이터를 대상으로 합니다.
파일의 일반 데이터 열을 읽으며, 같은 옵션과 열 매핑을 쓴 `INSERT INTO ... SELECT * FROM READ(...)`와 같은 방식으로 처리합니다.

| 형식 | 확인할 내용 |
|---|---|
| CSV, TSV | 헤더, 타입, NULL 표식과 읽기 오류 |
| JSON, JSONL, Parquet | 필드 이름과 타입, 서버의 형식 지원 |
| NPY, NPZ, HDF5 | 배열과 그룹 선택. NPZ `arrays_as_columns=true`, HDF5 `group=/` |
| MCAP, LeRobot | `topic`, `target`, `project.*` |

원격 URI와 여러 경로는 READ의 지원 범위와 권한을 따릅니다. SQL 문자열 원본, 목록·스키마·검사 모드, RAW 및 envelope 출력은 직접 적재할 수 없습니다.

[매핑 실습](/kr/dbms-v2/sql/syntax/validate/#mapping)의 빈 ZZ_MAP과 [원본](/assets/dbms-9.0/dfq/validation/sensors.csv), [수정 파일](/assets/dbms-9.0/dfq/validation/sensors-fixed.csv)을 함께 검사하면 정상 4건, 거부 3건입니다.
처음 거부된 ID 2는 키를 선점하지 않습니다.

```sql
VALIDATE COPY ZZ_MAP
FROM FILE '/srv/dfq/sensors.csv', '/srv/dfq/sensors-fixed.csv'
FORMAT CSV WITH ('header=true', 'auto_detect=false',
                 'type.id=LONG', 'type.label=VARCHAR')
BY NAME;
```

[VALIDATE](/kr/dbms-v2/sql/syntax/validate/) · [12.13](/kr/dbms-v2/ingestion/validate-load/) · [READ](/kr/dbms-v2/sql/syntax/read-syntax/)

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
| S3 | 조건부 생성 | 생성 또는 교체 |
| HTTPS PUT | `If-None-Match: *` | 조건 없는 PUT |

WITH에는 S3에서만 `WITH ('target.s3.profile=archive-writer')`처럼 옵션 하나를 지정합니다. 이름이 겹치는 컬럼은 별칭으로 구분하고 미지원
타입은 CAST로 변환합니다. 컬럼 순서는 SELECT 목록을 따릅니다. 일정한 행 순서가 필요하면 동률을 구분하는 키까지 ORDER BY에 지정합니다.

### 권한

현재 데이터베이스에서 SYS가 기존 사용자에게 대상 COPY 권한을 부여합니다. 테이블·뷰에는 조회 권한이 필요합니다. READ 입력에는 별도 READ 권한이 필요합니다.
준비된 문장도 실행마다 권한을 다시 확인합니다.

```bnf
<grant> ::= "GRANT" "COPY" "ON" <scope> "TO" <user>
<revoke> ::= "REVOKE" "COPY" "ON" <scope> "FROM" <user>
<scope> ::= "DIRECTORY" <absolute-directory> | "ENDPOINT" <https-origin> <auth>
<auth> ::= ε | "PROFILE" <profile-string> | "USING" "ENVIRONMENT"
```

DIRECTORY는 절대경로로 지정한 디렉터리와 그 하위에 적용됩니다. ENDPOINT는 HTTPS 스킴, 호스트, 유효 포트, 자격증명 출처를 비교합니다. 기본 포트는
443입니다. 경로, 쿼리, 호스트 패턴은 지정할 수 없습니다. 객체 키 제한은 스토리지에서 설정합니다.

[권한과 운영](/kr/dbms-v2/files/export/operations/)

### 실행 결과

machsql에는 `N row(s) saved.`가 표시됩니다. 0행이면 `No row saved.`가 표시되며 빈 결과 파일도 생성됩니다.

COPY를 일반 문장으로 실행하고 영향 행 수를 확인합니다. 임베디드 API의 결과 컬럼 수는 0입니다. COPY에 fetch를 호출하면 오류가 발생합니다. 데이터 확인에는
별도의 SELECT와 READ를 사용합니다.

### 예제

```sql
COPY (SELECT CAST(4659 AS LONG) AS id)
TO FILE '/srv/export/hello.csv' FORMAT CSV;

SELECT id FROM READ('/srv/export/hello.csv',
                    'format=csv', 'header=true', 'type.id=LONG');

COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 's3://sensor-archive/daily/events.parquet'
FORMAT PARQUET MODE CREATE
WITH ('target.s3.profile=archive-writer');
```

[시작하기](/kr/dbms-v2/files/export/getting-started/) · [S3 객체 저장](/kr/dbms-v2/files/export/s3/) · [테이블 데이터 추출과 분석 결과 저장](/kr/dbms-v2/files/export/table-export/) · [문제 해결과 지원 범위](/kr/dbms-v2/files/export/troubleshooting/)

### 날짜와 시각의 정밀도

{{< dbms_since "v9.0.0" >}}

Parquet에서 TIME은 time64[ns]이고 시간대 없는 TIMESTAMP는 타입과 정밀도 정보를 가진 ISO 문자열입니다.

[파일별 매핑](/kr/dbms-v2/files/export/types/#file90)

### 숫자 배열 저장과 복원 {#copy-array}

{{< dbms_since "v9.0.0" >}}

한 행의 배열 전체를 저장하려면 `SELECT id, a`를 사용합니다. 개별 측정값을 별도 열로 저장하려면 `SELECT id, a[0], a[1], a[2]`처럼 원소를 선택합니다.

정수와 실수 배열을 지원합니다. DECIMAL 배열은 지원하지 않습니다. [숫자 배열 저장과 복원](/kr/dbms-v2/files/export/types/#numeric-arrays) ·
[COPY / READ](/kr/dbms-v2/files/export/formats/#array-formats)
