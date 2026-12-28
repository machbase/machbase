---
type: dbms
title: "READ · 파일과 쿼리 결과 직접 조회"
weight: 231
toc: true
description: "CSV 한 파일부터 여러 원격 객체와 테이블의 JSON 열까지, 입력 종류에 맞는 READ 인자를 선택합니다."
aliases:
  - /dbms/reference/sql/syntax/read-syntax/
  - /dbms-9.0/reference/sql/syntax/read-syntax/
---

{{< dbms_since "v9.0.0" >}}

Standard Edition에서 READ는 행과 열을 반환합니다. SELECT의 `FROM` 뒤에 테이블처럼
지정하세요. 조회 결과를 테이블에 넣으려면 [INSERT SELECT](/kr/dbms/sql/syntax/dml-syntax/#insert-select)나
[COPY FROM FILE](/kr/dbms/sql/syntax/copy-syntax/#copy-from)을 사용합니다.

[STAGE 예제](/kr/dbms/files/access/#shared)에서 `@SYS.DATA/2026/`는 폴더 목록을, `@SYS.DATA/2026/sensor.csv`는 CSV의 행을 반환합니다.

## 입력 형식 선택

{{< sql_syntax name="read" >}}

| 입력 | 지정 방식 | 예제 |
|---|---|---|
| 파일 한 개 | 위치 인자 또는 `source=` | [센서 CSV](/kr/dbms/files/read/getting-started/) |
| 공유 파일 | `'@SYS.PLC_DATA/part-01.csv'` | [STAGE 상대 경로](/kr/dbms/stage/#path) |
| STAGE 폴더 목록 | `READ('@SYS.LIST_LAB/logs/', 'stage.pattern=*.csv')` | [재귀 탐색과 옵션](/kr/dbms/sql/syntax/stage-syntax/#directory-options) |
| 여러 파일 | 개별 위치 인자 또는 `sources=` 목록 | [다중 입력](/kr/dbms/files/read/multiple-files/) |
| URL·객체 저장소 | 서버에서 접근할 수 있는 URI | [원격 파일](/kr/dbms/files/read/remote-read/) |
| 테이블의 셀 | 결과 컬럼이 한 개인 내부 SELECT 문자열 | [SQL 결과 입력](/kr/dbms/files/read/sql-source/) |

```text
SELECT ... FROM READ('path' [, 'path' ...] [, 'name=value' ...]) [alias];
SELECT ... FROM READ('source=path' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('sources=path1,path2' [, 'name=value' ...]) [alias];
SELECT ... FROM READ('SELECT ...' [, 'name=value' ...]) [alias];
```

SQL에서 파일 인자와 옵션의 위치를 구분하려면 다음 예제를 사용하세요.
[입력 데이터](/assets/dbms-9.0/dfq/samples.zip)를 서버의 `/srv/dfq`에 푼 뒤 실행하면
**5행, 합계 150**이 나옵니다.

```sql
SELECT COUNT(*) AS N, SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.csv', 'format=csv', 'header=true',
          'type.id=LONG', 'type.v=LONG');
```

모든 READ 인자는 SQL 문자열 리터럴입니다. 위치형 파일, source, sources를 혼합하지 않습니다.
첫 name=value 뒤에는 위치형 파일을 놓지 않습니다. 일반 옵션은 첫 등호로 나누며
뒤의 등호와 공백은 값의 일부입니다. 입력 config JSON은 지원하지 않습니다.
내부 SELECT 문자열의 분류와 제약은 아래 SQL 입력 절을 따릅니다.

일반 경로 또는 같은 스킴의 URI를 위치 인자로 나열하거나 `sources=`로 지정합니다. file, HTTP, HTTPS, FTP, FTPS, TFTP, S3 각각을
지원합니다. 같은 경로의 반복과 서로 다른 스킴의 혼합은 거절됩니다. 명시한 목록에는 동일한 리더로 읽을 수 있는 호환 파일을 사용합니다.

로컬 파일 경로와 로컬 STAGE에서 glob으로 데이터를 읽습니다. `source.mode=prefix`로 데이터를 읽을 때는 `/`로 끝나는 단일 S3 URI 또는 S3
STAGE 경로와 `format=parquet`를 사용하세요. [목록 문법](/kr/dbms/files/read/read-options/#source-list) · [포맷별 제약](/kr/dbms/files/read/multiple-files/#format-rules) · [S3 Parquet](/kr/dbms/files/read/remote-read/s3/#s3-parquet-multiple)

## 필드의 바이트를 BINARY로 읽기 {#binary-fields}

{{< dbms_since "v9.0.0" >}}

`project.image=data`로 필드를 선택하고 `type.image=BINARY` 또는 `type.image=VARBINARY`로 바이트를 받습니다. 원소별 계산에는 숫자
ARRAY를 사용합니다. [필드의 바이트를 BINARY로 읽기](/kr/dbms/files/read/read-options/#binary-fields)

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

## 반환 모드와 옵션

반환 컬럼은 reader, target, mode, columns, project, column 설정에 따라 달라집니다.
여러 파일도 같은 reader의 호환 조건을 충족해야 합니다. 실행 중 타입을 자동 확장하지 않습니다.

- [전체 공통 옵션과 모드](/kr/dbms/files/read/read-options/)
- [포맷별 전체 옵션, 조합, 반환 예](/kr/dbms/files/read/formats/)
- [타입, 필드와 원문 표현](/kr/dbms/files/read/extract/)

## SQL 결과 입력과 READ_INFER

내부 SELECT는 VARCHAR/TEXT/CLOB/JSON/BINARY/BLOB 컬럼 하나를 반환해야 합니다.
각 셀을 독립 입력으로 해석합니다. NULL은 건너뛰며 원래 ID를 자동 반환하지 않습니다.
단일 SELECT 또는 WITH SELECT만 허용하고 DML, DDL, 다중 문장, bind, 외부 상관 참조,
재귀 SQL source와 SELECT FOR UPDATE는 거부합니다. 호출 사용자의 권한을 적용합니다.

```text
SELECT /*+ READ_INFER(alias,FULL) */ ... FROM READ('SELECT ...', ...) alias;
SELECT /*+ READ_INFER(alias,SAMPLE,input_rows,logical_records) */ ...
FROM READ('SELECT ...', ...) alias;
```

힌트는 바깥 query block의 정확한 READ alias를 지정합니다. 기본 추론은 입력 최대 32행과
논리 레코드 합계 20,480개입니다. FULL은 전체 내부 SELECT 결과를 추론에 사용합니다.
SAMPLE 한도는 양의 값이며 잘못된 alias, 중복, 0, 음수 한도는 오류입니다.
바깥 WHERE/LIMIT은 내부 추론 범위를 제한하지 않습니다. execute에서는 내부 SELECT를
다시 실행합니다. 두 실행 사이에 입력이 바뀔 수 있으므로 샘플에서 추론한 타입과 실제 값의 범위를 확인하세요.
파일 전용 snapshot, revision, filename, 영구 token 기능은 사용할 수 없습니다.

[실행 예제와 빈 입력 처리](/kr/dbms/files/read/sql-source/)를 참고하십시오.

## 권한과 파일 수명

로컬 파일을 읽는 일반 사용자에게는 디렉터리 READ 권한과 서버 OS 파일 읽기 권한이 필요합니다.
원격 입력은 [엔드포인트와 실제 인증 출처](/kr/dbms/operations/security/privileges/#dfq-파일-읽기)도 확인합니다.
VIEW를 통하더라도 파일은 실행 사용자 기준으로 검사합니다. 열린 cursor와 새 실행의
권한 및 원본 검사 시점은 [권한과 운영](/kr/dbms/files/read/operations/)을 참고하십시오.

## 배열 옵션

| 옵션 | 포맷 | 기본값 | 동작 |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | 타입 변환 전에 실제 NaN을 포함한 모든 NaN을 SQL NULL로 읽습니다. |
| `arrays_as_columns` | NPZ | false | 길이가 같은 1차원 스칼라 배열을 위치별로 결합합니다. `array=`와 함께 사용할 수 없습니다. |
| `fill_value_as_null` | HDF5 | false | 숫자 데이터셋에 명시한 동일 타입의 `_FillValue`를 NULL로 읽습니다. |

[DFQ와 DFE를 이용한 파일 변환](/kr/dbms/files/export/conversion/)

## 시간 컬럼 지정

{{< dbms_since "v9.0.0" >}}

시각만 있는 컬럼은 TIME, 현지 일시는 LOCAL_TIMESTAMP, 실제 순간은 DATETIME으로 지정합니다.

[CSV 실습](/kr/dbms/files/read/read-options/#file90)
