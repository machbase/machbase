---
type: dbms
title: READ 경로와 공통 옵션
weight: 30
toc: true
description: 입력 위치 지정부터 내부 대상 선택, 컬럼 이름·타입 매핑, 원문·배열 반환까지 필요한 옵션을 고릅니다.
nextstep: files/read/formats
aliases:
  - /dbms/dfq/read-options/
  - /dbms-9.0/dfq/read-options/
---

{{< dbms_since "v9.0.0" >}}

아래 표기는 서버 경로나 URI를 지정하는 세 가지 문법입니다. `READ`의 인자는
SQL 문자열입니다. **경로를 먼저** 쓴 뒤 옵션마다 작은따옴표를 사용합니다.

```text
READ('파일' [, '추가 파일' ...] [, '옵션=값' ...])
READ('source=파일 또는 URI' [, '옵션=값' ...])
READ('sources=파일1,파일2' [, '옵션=값' ...])
```

## 파일 인자와 옵션 구분 {#source-list}

[STAGE 목록](/kr/dbms/files/stage/listing/#recursive)은 루트나 `/`로 끝나는 디렉터리 하나를 지정합니다.
`stage.recursive=true`로 하위 폴더까지 찾고 `stage.pattern=*.csv`로 파일명만 검사합니다. 두 옵션 모두 생략하면 직계 파일과 폴더가 표시됩니다.
[옵션 제약](/kr/dbms/sql/syntax/stage-syntax/#directory-options)을 확인하세요.

`@`로 시작하는 기존 로컬 상대 경로는 `./@name/file.csv`처럼 `./`를 앞에 붙여 STAGE 경로와 구분합니다.

입력 방식을 하나만 선택합니다. 위치 인자는 모든 `name=value` 옵션보다 먼저 씁니다. 단일 경로에 등호가 있으면 `source=`로 지정합니다. 여러 주소를 쓸 때는
서명 URL의 쿼리 문자열을 그대로 전달합니다.

| 문법 | 처리 |
|---|---|
| `READ('@SYS.PLC_DATA/part-01.csv')` | [STAGE](/kr/dbms/files/stage/#path)에서 읽기. 경로에 `=`가 있으면 `source=@SYS.PLC_DATA/day=01/a.csv`로 지정 |
| `READ('A')`, `READ('source=A')` | 단일 입력 |
| `READ('A','B','format=csv')`, `READ('sources=A,B','format=csv')` | 두 파일에 공통 옵션 적용 |
| `READ('A,B')`, `READ('source=A,B')` | 쉼표를 포함한 경로 하나 |
| `READ('sources="A,B",C')` | `A,B`와 `C` 두 파일 |
| `READ('A','A')` | 같은 경로 반복 오류 |
| `READ('source=A','source=B')`, `READ('A','source=B')`, `READ('A','sources=B,C')` | 옵션 충돌 |

[입력 방식별 지원표](/kr/dbms/files/read/multiple-files/#input-methods) · [S3 목록과 prefix](/kr/dbms/files/read/remote-read/s3/#s3-list) · [SQL 입력](/kr/dbms/files/read/sql-source/)

## 업무에 맞는 옵션 고르기 {#pick-options}

예를 들어 로봇의 가동 기록이 JSON으로 들어오면 원래 필드 중 시간과 위치만 선택한 뒤,
시각 값을 SQL의 날짜 타입으로 읽을 수 있습니다. 필요한 조건만 추가하세요.

| 순서 | 선택 | 예 |
|---|---|---|
| 1. 어디서 읽을까? | `source` 또는 위치 인자 | 로컬 파일, `https://`, `s3://` |
| 2. 어떻게 해석할까? | `format`과 형식별 설정 | `format=csv`, `header=true` |
| 3. 무엇을 읽을까? | `target`, `dataset`, `topic` 등 | MCAP의 `target=messages` |
| 4. 어떤 열을 남길까? | `project.*`로 선택, `column.*`으로 추가 | `project.x=pose.x` |
| 5. 어떤 타입으로 받을까? | `type.*` | `type.d=BINARY` 또는 `type.a=DOUBLE[3]` |
| 6. 전체 값을 읽을까? | `mode`, `columns` | `mode=inspect`로 컬럼 확인 후 `mode=data`로 조회 |

입력 설정은 `'name=value'` 형식입니다. `config={...}` 형태의 JSON 객체는 허용하지 않습니다.
결과의 `DATA`, `_META`, `DETAILS`에는 JSON 표현을 사용할 수 있습니다.
[경로와 별칭을 실제 입력에 적용하는 예제](/kr/dbms/files/read/extract/)를 확인하세요.
등록된 포맷이 없는 두 파일은 [RAW로 청크 수와 파일 크기 확인](/kr/dbms/files/read/extract/#raw-list)을 참고하세요.

## 공통 옵션

| 옵션 | 기본값과 범위 | 적용과 의미 |
|---|---|---|
| source / sources | 입력 필수 | 서버 파일 또는 지원되는 source 주소와 순서 있는 파일 목록 |
| contract | 1 | 지원되는 계약 버전만 허용 |
| format | auto | 등록된 reader를 선택. 명시값은 해당 reader로 고정 |
| profile | 미지정 | name@version의 고정 설정. 이미 고정된 설정을 중복 지정하면 충돌 가능 |
| mode | data | data/list/schema/elements/nodes/raw/inspect |
| columns | reader별 native/envelope | data와 설명 결과의 출력 방식 |
| target | reader별 기본 대상 | list에서 반환한 정확한 ID |
| row | 미지정, 0 이상 | 명시 target의 원래 부모 행 하나. WHERE와 정렬 후 번호가 아님 |
| field | 미지정 | 선택할 논리 경로. elements에서는 배열 경로 필요 |
| time | 매핑별 값 | reader가 선언한 시각 역할. CSV 등에 임의 적용 금지 |
| axis | 적용 가능한 dense 매핑에서 0 | reader의 축 선택. 임의 reshape 기능이 아님 |
| view | inspect에서 columns | reader가 제공하는 inspect 결과 선택 |
| describe.mode | data | inspect에서 설명할 READ 결과 모드 |
| project.* | 미지정 | 별칭에 선언된 원래 필드 경로를 연결해 출력 구성 |
| column.* | 미지정 | 기존 결과 뒤에 data.경로 또는 지원되는 meta.키 추가 |
| source.consistency | best_effort / strong | 원본 일관성 정책 |
| source.expected_revision | 미지정 | 재조회 시 원본 revision 검사 |
| source.expected_mapping | 미지정 | reader, profile, 유효 해석 설정 검사 |
| raw.representation | stored | 원본 또는 포맷별 지원 표현. [추출](/kr/dbms/files/read/extract/) 참고 |
| raw.chunk_bytes | 65536, 1~1048576 | raw 결과의 청크 바이트 상한 |

## 결과 모드와 적용 조건

`target`은 **읽을 대상**을, `mode`는 **가져올 내용**을, `columns`는 **열의 모양**을 정합니다.
예를 들어 센서 한 건의 `id`를 SQL로 계산하려면 일반 열(`native`)을 고릅니다.
원본 위치와 구조를 함께 확인하려면 `envelope`를 선택합니다. 이때 `DATA`에는 값이, `_META`에는 설명이,
`_REFS`에는 같은 값을 다시 읽기 위한 정보가 담길 수 있습니다.

| 모드 | 용도 | 주요 조건 |
|---|---|---|
| data | 일반 열 또는 구조와 참조 | 선택한 `target`의 행과 열 구성 사용 |
| list | 대상과 capability | 데이터 행 자체의 SELECT와 구분 |
| schema | 선언 구조 | 원본 타입과 native SQL 타입 구분 |
| inspect | 관계형 설명과 진단 | view별 입력 조건 적용 |
| elements | 배열 원소 | 명시 target과 배열 field 필요 |
| nodes | 구조의 노드와 경로 | scalar/배열/객체와 값 상태 구분 |
| raw | 바이트 청크 | stored와 논리 표현의 허용 조합 구분 |

field 경로는 `pose.x`, `items[0]`, 점이 있는 원래 키는 `"joint.angle"`처럼 지정합니다.
전체 값은 `.`입니다. 숫자 객체 키 `"0"`와 배열 `[0]`은 다릅니다. 기존 `$` 경로는
호환 입력이며 예제에서는 SQL형 경로를 우선합니다.

## 옵션 이름, 목록, 우선순위

이름은 소문자로 정확히 지정합니다. 일반 옵션은 SQL 문자열을 해석한 뒤 첫 등호에서 나누며
값 안의 뒤쪽 등호와 공백은 보존합니다. 중복과 미등록 옵션은 오류입니다.
SQL 문자열 안의 작은따옴표는 두 번 씁니다. names/null_values/sources의 목록 항목에
쉼표가 있으면 CSV 큰따옴표를 사용합니다.

명시 타입 및 고정 profile과 자동 추론의 우선순위는 포맷별로 확인합니다. CSV의 type은 원본 입력
컬럼, JSON의 project 사용 시 type은 출력 별칭을 기준으로 하므로 복사해서 쓰지 않습니다.
날짜와 시각 형식의 컬럼별 지정은 공통 지정보다 우선합니다.

## 타입, 스키마, 값

파일에 명시된 타입(예: NumPy의 `dtype`)과 SQL로 전달되는 타입은 다를 수 있습니다.
자동 추론은 문장을 준비할 때 읽은 표본으로 결과 열의 타입을 정합니다.
이후 다른 값이 나와도 실행 중에 타입을 바꾸지 않습니다.

- 뒤쪽 행에서 더 큰 값이나 다른 형식이 나오면 표본 범위를 늘리거나 타입을 명시한 후 문장을 다시 준비합니다.
- `SCHEMA_CHANGED`면 [컬럼 목록](/kr/dbms/files/read/inspect/)을 다시 확인합니다.
- 파일 내용이나 해석 설정이 달라졌다면 [원본·설정 변경 확인](/kr/dbms/files/read/operations/#파일-변경과-일관성)으로 이동합니다.

일반 열에는 정수의 NULL 예약값과 결과 타입의 길이 제한이 있습니다.
JSON과 VARCHAR는 각각 32 KiB, TEXT와 BINARY는 각각 64 MiB가 상한입니다.
파일 형식별 레코드 한도나 작업 메모리 한도에 먼저 도달할 수도 있습니다.
원본을 그대로 표현하지 못하면 [구조화된 값과 원문 추출](/kr/dbms/files/read/extract/)에서 가능한 대안을 확인합니다.

## 1차원 숫자 목록을 ARRAY로 반환하기 {#typed-numeric-array}

COPY로 저장한 CSV, TSV, JSON, JSONL 배열에는 원본 타입과 상한을 지정합니다. Parquet, HDF5, NPY, NPZ는 파일의 타입과 상한을 복원합니다.
[숫자 배열 저장과 복원](/kr/dbms/files/export/formats/#array-formats)

`project.payload=원본필드`로 목록을 선택하고 `type.payload=DOUBLE[65536]`로 반환 타입과
상한을 정합니다. 목록의 실제 길이와 원소 NULL을 유지합니다. 중첩 배열, 숫자로 변환할 수
없는 원소, 선언한 최대 길이를 넘는 목록은 오류입니다. 변환 진단의 source, 행, 필드 경로와
원소 위치를 확인합니다.

| 입력 | 수치 배열 예 |
|---|---|
| CSV와 TSV | 셀 안의 JSON 숫자 배열. `type.a=DOUBLE[3]` 등으로 배열 타입 지정 |
| JSON과 JSONL | 숫자 목록. 정수와 DECIMAL은 목표 숫자 타입을 지정 |
| Parquet | 1차원 숫자 LIST |
| LeRobot v3.0 | `project.payload="observation.state"`와 `type.payload=DOUBLE[65536]` |
| NPY와 NPZ | 구조화 레코드 필드의 1차원 수치 배열 |
| HDF5 | compound의 수치 배열 또는 가변 길이 수치 데이터셋 |
| MCAP | 해석한 메시지 필드의 고정 길이 또는 가변 길이 숫자 배열 |

[실습 SQL과 파일](/kr/dbms/files/read/analysis-load/#read-storage-join)을 내려받아 확인합니다.

## 필드의 바이트를 BINARY로 읽기 {#binary-fields}

Machbase 9.0 Standard Edition에서 `type.출력컬럼=BINARY` 또는 `VARBINARY`를 지정하면 선택한 필드의 바이트를 행마다 BINARY 값
하나로 받습니다. 타입을 생략하면 기존 타입 추론을 따릅니다.

```sql
SELECT image
FROM READ(
    '/srv/dfq/binary/robot.mcap', 'format=mcap',
    'topic=/camera/image/compressed', 'project.image=data',
    'type.image=BINARY'
)
LIMIT 1;
```

[실습 파일](/kr/dbms/files/read/#binary-lab)에서 `project.image=data`는 `data` 필드를 `image`라는 열로 선택합니다. `type.image=BINARY`는
이 출력 이름을 사용합니다. 첫 행은 JPEG 한 장입니다.

압축과 컬럼 인코딩을 해제한 뒤의 값이 기준입니다. 같은 숫자 123도 CSV에서는 글자 세 개, HDF5에서는 저장된 타입에 따른 바이트로 반환됩니다.

| 포맷 | 선택한 값의 바이트 |
|---|---|
| [CSV](/kr/dbms/files/read/formats/csv/#field-bytes), [TSV](/kr/dbms/files/read/formats/tsv/#field-bytes) | 인용 부호와 이스케이프 포함 |
| [JSON](/kr/dbms/files/read/formats/json/#field-bytes), [JSONL](/kr/dbms/files/read/formats/jsonl/#field-bytes) | 값의 원문 토큰 |
| [MCAP](/kr/dbms/files/read/formats/mcap/#byte-sequence) | 메시지 필드, 첨부 또는 스키마 데이터 |
| [NPY](/kr/dbms/files/read/formats/npy/#field-bytes), [NPZ](/kr/dbms/files/read/formats/npz/#field-bytes) | dtype의 폭과 바이트 순서 유지 |
| [HDF5](/kr/dbms/files/read/formats/hdf5/#field-bytes) | 파일 타입의 바이트 순서와 패딩 유지 |
| [Parquet](/kr/dbms/files/read/formats/parquet/#field-bytes) | 물리 타입에 따른 표현 |
| [LeRobot](/kr/dbms/files/read/formats/lerobot/#field-bytes) | 저장된 경로 또는 내장 데이터 |

SQL NULL과 누락된 값은 NULL입니다. 유효한 0바이트 값은 빈 BINARY입니다. 중간과 끝의 0도 보존합니다.
[RAW와 비교](/kr/dbms/files/read/extract/#binary-or-raw) · [값 크기와 메모리](/kr/dbms/files/read/operations/#binary-size)

## 배열 출력 재조회

| 옵션 | 포맷 | 기본값 | 동작 |
| --- | --- | --- | --- |
| `nan_as_null` | NPY, NPZ, HDF5 | false | 타입 변환 전에 실제 NaN을 포함한 모든 NaN을 SQL NULL로 읽습니다. |
| `arrays_as_columns` | NPZ | false | 길이가 같은 1차원 스칼라 배열을 위치별로 결합합니다. `array=`와 함께 사용할 수 없습니다. COPY의 숫자 배열도 복원합니다. |
| `fill_value_as_null` | HDF5 | false | 숫자 데이터셋에 명시한 동일 타입의 `_FillValue`를 NULL로 읽습니다. |

[출력 포맷별 상세 사용법](/kr/dbms/files/export/formats/) → `out.npz`

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[DFQ와 DFE를 이용한 파일 변환](/kr/dbms/files/export/conversion/)

## 파일 컬럼의 타입 지정 {#file90}

{{< dbms_version_status "changed" "v9.0.0" >}}

CSV에 기록된 시각의 소수 초를 유지하려면 `type.컬럼명=TIME`을 지정합니다. Standard Edition에서 서버가 쓸 수 있는 새 파일 경로를 사용하세요.

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at)
TO FILE '/tmp/doc90_schedule.csv' FORMAT CSV;
SELECT * FROM READ('file:///tmp/doc90_schedule.csv','header=true',
                   'type.enabled=BOOLEAN','type.work_day=DATE','type.starts_at=TIME');
```

결과는 `true`, `2024-02-29`, `09:30:00.123456789`입니다. 지역 시각은 `LOCAL_TIMESTAMP` 또는 `TIMESTAMP WITHOUT
TIME ZONE`으로 지정합니다. Z나 시차가 있는 값은 DATETIME으로 읽습니다.

기존에 BOOL을 INTEGER, DATE를 DATETIME, TIME을 LONG으로 받던 코드는 [이전 안내](/kr/dbms/reference/support-scope-constraints/compatibility-version/#upgrade90)에서 결과 타입을 다시 확인하세요.

### 입력 데이터와 지역 시각

파일의 DATETIME 자동 인식은 기본 UTC이며 Z와 숫자 시차를 우선합니다. 지역 이름은 자동으로 추정하지 않습니다. `type.ts=LOCAL_TIMESTAMP`는 지역
시각을 유지합니다. 지역 이름은 별도로 보관하고 순간으로 바꿀 때 AT TIME ZONE을 적용합니다.

컬럼별 dateformat·timestampformat이 전역 서식보다 우선하고 서식 지정이 추정보다 우선합니다. 일·월 순서가 모호하면 VARCHAR가 유지됩니다. 8자리 숫자는
LONG이 우선입니다. DATE에 자정 이외의 시각을 넣거나 잘못된 날짜를 지정하면 CORRUPT_DATA가 발생할 수 있습니다.

`dateformat=YYYY`로 읽은 연도는 1월 1일입니다. DATE는 0001–9999년을 지원합니다. DATETIME과 epoch 나노초 표현은 1970년 이전이나 64비트 범위 밖의 시각을 받지 않습니다. `12:34:56.123`을 TIME으로 읽으면 `12:34:56.123000000`입니다. SQLCLI의 SQL_C_MACHBASE_TIME_NS는 45296123000000을 반환합니다. envelope의 nanoseconds_since_midnight는 숫자 문자열입니다.

## 적재 중 읽기 오류

CSV·TSV의 `on_error=skip`은 레코드 경계를 구분할 수 있을 때 열 개수나 값 변환 오류가 있는 행을 건너뜁니다.
[누락된 한 행 찾기](/kr/dbms/files/read/troubleshooting/#csv-rejected-row)에서 `view=rejects` 결과와 적재 진단을 대조할 수 있습니다.
대상 열 길이 초과나 중복 키를 처리하려면 [ON ERROR 정책](/kr/dbms/sql/syntax/validate/#policy)을 지정합니다.
