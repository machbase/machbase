---
type: dbms-v2
title: PARQUET 읽기
weight: 50
toc: true
original: /kr/dbms/dfq/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

선언된 컬럼 타입과 중첩 STRUCT/LIST를 보존해 조회합니다. 샘플은 id,v,label,day,pose,items 6개 필드와 5행입니다.

[여러 파일](/kr/dbms-v2/files/read/multiple-files/#format-rules)을 읽을 때 URI는 같은 방식으로 하나씩 나열합니다. glob은 일반 경로에서만 사용합니다.
열 이름, 순서, 타입과 NULL 허용 여부가 일치해야 합니다. `union_by_name=true`는 지원하지 않습니다.

## 실습 준비

[실습 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)을 **DB 서버**의 `/srv/dfq`에 풉니다.
경로가 다르면 SQL의 `/srv/dfq`를 실제 서버 경로로 바꿉니다. 접속과 권한 준비는
[시작하기](/kr/dbms-v2/files/read/getting-started/)를 참고하십시오. SQL마다 별도의 준비 명령 없이 같은 입력을 사용합니다.
센서 샘플의 id=1~5, v=id×10이므로 COUNT=5, SUM(id)=15, SUM(v)=150입니다.
LeRobot 샘플은 이 센서 파일과 별개입니다.

## 필드의 바이트를 BINARY로 읽기 {#field-bytes}

[바이너리 실습](/kr/dbms-v2/files/read/#binary-lab)의 별도 샘플을 사용합니다. `TO_HEX`로 반환된 바이트를 확인합니다.

```sql
SELECT TO_HEX(id)
FROM READ(
    '/srv/dfq/binary/samples/sensor.parquet', 'format=parquet',
    'type.id=BINARY'
);
```

문자열과 바이너리 값은 내용만 읽습니다. 정수, 실수, DATE, TIME과 지원되는 TIMESTAMP는 물리 타입의 리틀 엔디언 표현을 반환합니다. 논리 INT8과 INT16도
물리 크기가 4바이트입니다. 예제의 INT16 값 123은 `7B000000`입니다.

BOOLEAN, DECIMAL, INT96, 나노초 TIMESTAMP, FLOAT16·FLOAT32의 NaN, STRUCT·LIST·MAP 전체는 지원하지 않습니다. 지원되는 하위
필드를 지정하거나 타입을 생략하세요.

## COPY로 저장한 숫자 배열 읽기 {#read-copy-array}

이 예제는 별도의 입력 파일을 사용합니다. 아래 링크의 COPY 예제로 파일을 먼저 만드세요.
[숫자 배열 저장과 복원](/kr/dbms-v2/files/export/formats/parquet/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;
```

Machbase가 기록한 원소 타입과 선언 상한은 READ가 자동으로 복원합니다.

## 작업별 빠른 찾기

| 목적 | 조합한 설정 | 예제 |
|---|---|---|
| 원본 선언 타입과 집계 | `format`, `parallel` | [예제 1](#example-1) |
| 중첩 스칼라 투영 | `format`, `project.key`, `project.x`, `project.first` | [예제 2](#example-2) |
| 파일 출처와 숫자 carrier 지정 | `format`, `filename`, `type.id` | [예제 3](#example-3) |
| 같은 스키마의 여러 파일 조회 | `format`, `sources`, `parallel` | [예제 4](#example-4) |
| 부모 NULL과 중첩 구조 보존 | `format`, `columns`, `target`, `row`, `field` | [예제 5](#example-5) |
| 실제 반환 컬럼과 타입 확인 | `format`, `mode`, `view` | [예제 6](#example-6) |
| 배열 원소 펼치기 | `format`, `mode`, `target`, `row`, `field` | [예제 7](#example-7) |

## 전체 포맷 옵션

| 옵션 | 기본값 | 허용값과 범위 | 역할 |
|---|---|---|---|
| `source.mode` | 미지정 | prefix | 끝이 `/`인 S3 URI 아래에서 Parquet 객체 탐색 |
| `partitioning` | 미지정 | hive | S3 prefix의 키=값 경로를 문자열 열로 추가 |
| `validate_columns` | all | all, projected | 원격 native 조회에서 필요한 열만 검증하려면 projected 지정 |
| `sources` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 순서 있는 파일 목록. 위치형, source와 혼용 금지 |
| `names` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 원본 순서대로 출력 컬럼명 지정 |
| `type.*` | 지정하지 않음 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,BINARY,VARBINARY,LOCAL_TIMESTAMP | 컬럼별 SQL 타입. * 위치에 컬럼명 사용 |
| `filename` | false | true / false | 출처 파일명 컬럼 추가 |
| `parallel` | auto | auto,false | 실행 정책. 아래 지원 조합 확인 |
| `on_error` | error | error | error만 지원. 오류 행 건너뛰기 미지원 |
| `union_by_name` | false | false만 지원 | 여러 입력의 컬럼 결합 정책. 아래 reader별 제약 확인 |

공통 mode, columns, target, row, field, project, column, source, raw 설정은
[READ 공통 옵션](/kr/dbms-v2/files/read/read-options/)을 함께 적용합니다. 위 표의 값 목록은 입력 형식이며
아래 제약에서 제한한 값은 해당 reader에서 실행할 수 없습니다. 특히 parallel의 등록된 값 목록이
실제 병렬 처리 지원을 뜻하지 않습니다. view별 상세 설정은 inspect의 options/capabilities도 확인합니다.

## 우선순위와 허용 조합

- `parallel`은 `auto`와 `false`만 받고 어느 쪽이든 동기로 실행합니다.
- `union_by_name=true`와 `on_error=skip`은 지원하지 않습니다.
- 여러 파일을 읽을 때는 컬럼 이름, 순서, 논리 타입, nullable, 의미 metadata가 모두 같아야
  합니다.
- 없는 중첩 필드를 지정하면 오류입니다. 반면 부모가 NULL인 경우 선언된 자식은 SQL NULL입니다.

## 옵션 조합 예제

<a id="example-1"></a>

### 1. 원본 선언 타입과 집계

파일의 선언 스키마와 내부 압축을 사용합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'parallel=false') ;
```

반환 컬럼: `N`, `TOTAL`. 반환 행 수: 1.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| N | TOTAL |
| --- | --- |
| 5 | 150 |

[SQL 다운로드](/assets/dbms-9.0/dfq/parquet/01.sql)

<a id="example-2"></a>

### 2. 중첩 스칼라 투영

선언된 STRUCT와 LIST의 필드를 선택합니다.

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]') ORDER BY key LIMIT 3;
```

반환 컬럼: `key`, `x`, `first`. 반환 행 수: 3.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

[SQL 다운로드](/assets/dbms-9.0/dfq/parquet/02.sql)

<a id="example-3"></a>

### 3. 파일 출처와 숫자 carrier 지정

가상 filename 컬럼과 원래 컬럼의 이름 충돌을 피합니다.

```sql
SELECT id,v,filename
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'filename=true',
 'type.id=LONG') LIMIT 3;
```

반환 컬럼: `id`, `v`, `filename`. 반환 행 수: 3.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| id | v | filename |
| --- | --- | --- |
| 1 | 10 | /srv/dfq/sensor.parquet |
| 2 | 20 | /srv/dfq/sensor.parquet |
| 3 | 30 | /srv/dfq/sensor.parquet |

[SQL 다운로드](/assets/dbms-9.0/dfq/parquet/03.sql)

<a id="example-4"></a>

### 4. 같은 스키마의 여러 파일 조회

컬럼 이름, 순서, 타입, nullable과 의미 메타데이터가 같아야 합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=parquet', 'sources=/srv/dfq/part-1.parquet,/srv/dfq/part-2.parquet',
 'parallel=false') ;
```

반환 컬럼: `N`, `TOTAL`. 반환 행 수: 1.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| N | TOTAL |
| --- | --- |
| 10 | 300 |

[SQL 다운로드](/assets/dbms-9.0/dfq/parquet/04.sql)

<a id="example-5"></a>

### 5. 부모 NULL과 중첩 구조 보존

선택한 객체 구조를 DATA로 읽습니다.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

반환 컬럼: `DATA`. 반환 행 수: 1.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| DATA |
| --- |
| {"x":0.5} |

[SQL 다운로드](/assets/dbms-9.0/dfq/parquet/05.sql)

<a id="example-6"></a>

### 6. 실제 반환 컬럼과 타입 확인

바깥 SELECT의 표현식이 아닌 READ 자체의 결과 스키마입니다.

```sql
SELECT COLUMN_NAME,SQL_TYPE
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=inspect',
 'view=columns') ORDER BY COLUMN_ORDINAL;
```

반환 컬럼: `COLUMN_NAME`, `SQL_TYPE`. 반환 행 수: 6.

다음은 처음 최대 3행의 표시입니다. 긴 값은 미리보기로 줄였습니다.

| COLUMN_NAME | SQL_TYPE |
| --- | --- |
| id | LONG |
| v | LONG |
| label | TEXT |

[SQL 다운로드](/assets/dbms-9.0/dfq/parquet/06.sql)

<a id="example-7"></a>

### 7. 배열 원소 펼치기

선택한 부모 행의 배열을 펼칩니다.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet', 'format=parquet', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

반환 컬럼: `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`. 반환 행 수: 2.

[SQL 다운로드](/assets/dbms-9.0/dfq/parquet/07.sql)

## 오류와 해결

### 지원하지 않는 옵션 사용

```sql
SELECT *
FROM READ('/srv/dfq/sensor.parquet',
 'format=parquet',
 'unknown_option=true');
```

예상 오류: `INVALID_OPTION`. 등록되지 않은 옵션은 무시되지 않고 INVALID_OPTION으로 거부됩니다. 옵션표의 이름을 사용합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/parquet/08.sql)

### 형식 또는 선택 조건 오류

```sql
SELECT *
FROM READ('/srv/dfq/bad.parquet',
 'format=parquet');
```

예상 오류: `CORRUPT_DATA`. 손상된 파일은 정상 빈 결과가 아닙니다. 원본 형식과 파일 내용을 확인합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/parquet/09.sql)

## 타입, 구조, 표현의 상세 규칙

### 원본 타입과 SQL 반환 타입

| Parquet/Arrow 저장 타입 | 기본 native SQL carrier | envelope의 정규값 |
|---|---|---|
| BOOLEAN | BOOLEAN | JSON boolean |
| signed 8/16, 32, 64bit 정수 | SHORT, INTEGER, LONG | 정확한 십진 문자열 |
| unsigned 8/16, 32, 64bit 정수 | USHORT, UINTEGER, ULONG | 정확한 십진 문자열 |
| FLOAT16/FLOAT32, FLOAT64 | FLOAT, DOUBLE | 유한값은 JSON 숫자, 비유한값은 `NaN`, `Infinity`, `-Infinity` 문자열 |
| STRING | VARCHAR | UTF-8 문자열 |
| BINARY와 FIXED_LEN_BYTE_ARRAY | BINARY | base64 문자열 |
| DECIMAL | 지원 정밀도 범위의 DECIMAL | scale을 보존하는 정확한 십진 문자열 |
| DATE | DATE | 원본 단위의 정확한 tick 문자열 |
| TIMESTAMP와 INT96 | DATETIME (UTC) / TIMESTAMP WITHOUT TIME ZONE | 원본 단위의 정확한 tick 문자열 |
| TIME | TIME(9) | 원본 단위의 정확한 tick 문자열 |
| STRUCT | JSON | 객체 |
| LIST | JSON | 배열 |
| MAP | JSON | `[{"key":...,"value":...},...]` entry 배열 |

SQL 테이블 함수 `READ()`로 서버의 Parquet 파일을 조회합니다. 기본 논리 대상은 `rows`이고 기본
데이터 반환은 native SQL 컬럼입니다.

형식은 `format=parquet`로 명시할 수도 있고 파일 내용으로 자동 감지할 수도 있습니다. 확장자가
달라도 내용으로 판별합니다. 자동 감지는 선두의 `PAR1`이나 `PARE`만 보지 않고 footer magic과
길이까지 확인하므로, 우연히 같은 문자열로 시작하는 정상 CSV를 Parquet로 가로채지 않습니다.

[S3 Parquet](/kr/dbms-v2/files/read/remote-read/s3/#s3-parquet-multiple)는 객체 목록과 prefix를 지원합니다. HTTP(S)와 S3는 조건에 따라 [부분 읽기](/kr/dbms-v2/files/read/operations/#remote-read-spool)를 사용합니다. 로컬 Hive 데이터셋, Parquet 쓰기, 암호화 Parquet, Arrow IPC와 Feather는 지원 범위 밖입니다.

경로는 클라이언트가 아니라 서버 파일시스템 기준입니다. SYS가 아닌 사용자는 다른 READ와 같은
directory grant 정책을 따릅니다.

내부 브리지도 인가된 source를 통해서만 읽습니다. 파일 이름을 따로 열어 권한 검사를 우회하지
않습니다.

`list`, `schema`, `inspect`는 현재 READ의 공통 결과 스키마와 진단 형식을 사용합니다. `parquet.standard@1` profile을 명시할 수도 있습니다.

원본 타입, nullable, precision, scale, 시간 단위, timezone은 타입 definitions와 metadata에
보존합니다.

- dictionary는 저장 값 타입으로 읽습니다.
- 알 수 없는 확장 타입은 지원 가능한 storage type으로 읽고, 원래 extension metadata를
  보존합니다.
- 그 storage type조차 안전하게 표현할 수 없으면 오류를 반환합니다.

구조는 원본 그대로 둡니다.

- MAP을 객체로 변환하지 않습니다. 키의 원래 타입과 entry 순서, 중복 키를 유지합니다.
- 중첩 필드를 자동 평탄화하지 않고 원래 이름과 대소문자를 보존합니다.

그래서 SQL 이름이 너무 길거나 대소문자를 무시했을 때 겹치면 native 조회를 거부합니다. 이때는
`names=`로 이름을 바꾸거나 envelope를 사용합니다.

SQL NULL은 빈 문자열, 빈 BINARY, 빈 LIST, 빈 MAP과 구별합니다.

native FLOAT과 DOUBLE은 NaN, 무한대, 음수 0을 그대로 유지합니다. 다만 DB가 NULL로 예약한 비트
패턴과 범위를 넘는 값은 거부합니다. 정수의 NULL 예약값도 정상 값으로 조용히 반환하지
않습니다.

시간대가 지정된 TIMESTAMP에는 DATETIME의 범위가 적용됩니다. 원래 tick이 필요하면 envelope를 사용하세요. 시간대 없는 TIMESTAMP는 지역 시각을 그대로 유지합니다.

DECIMAL은 엔진 한도를 넘으면 기본 native prepare에서 오류입니다. 정밀도는 최대 65, scale은
0~30까지 지원합니다.

한도를 넘는 값은 envelope로 읽거나, `type.amount=TEXT` 또는 `type.amount=JSON`을 명시해 정확한
십진 표현으로 받습니다. 이때 원본 DECIMAL metadata와 명시한 SQL carrier의 precision/scale은
서로 별개로 유지됩니다.

중첩 native JSON에는 SQL JSON 셀 크기 한도가 그대로 적용됩니다. 더 큰 중첩값을 native로
받으려면 해당 최상위 컬럼에 `type.<컬럼>=TEXT`를 지정합니다.

envelope, 탐색, canonical raw 경로도 statement 작업 메모리와 READ 깊이, 값 크기 한도를
따릅니다.

파일 순서는 지정 방식에 따릅니다. 명시 목록은 인자 순서를, glob은 공통 READ가 준비한 정렬
순서를 유지합니다.

파일별로 컬럼 이름, 순서, 논리 타입, nullable, 의미 metadata가 다르면 `SCHEMA_MISMATCH`로
거부합니다. 이름을 자동 재정렬하거나 타입을 승격하거나 누락 컬럼을 NULL로 채우지 않습니다.

파일 수는 최대 4,096개이고, `source.consistency=strong`으로 여러 파일을 읽을 때는 최대
256개입니다.

공통 strict path를 사용해 중첩값을 선택합니다. 인용이 필요한 필드 이름은 기존 READ 경로 quote 규칙을 따릅니다.

대상을 지정하지 않은 stored raw는 원본 파일 전체 바이트입니다.

개별 논리 셀은 압축된 page와 여러 column chunk에 흩어져 저장되므로 연속된 stored 바이트
범위로 제공할 수 없습니다. 논리값의 raw는 canonical JSON을 사용합니다. 논리 배열 index와 물리
파일 offset을 섞어 쓰지 않습니다.

정적 패키지에는 비압축과 Snappy, Gzip, Brotli, Zstd, LZ4 계열이 포함됩니다.

- LZO와 암호화 파일은 `UNSUPPORTED_FORMAT`입니다.
- 손상된 footer나 page는 `CORRUPT_DATA`입니다.
- I/O, 권한, 취소, 메모리 예산 실패는 원래 진단을 그대로 보존합니다.

`strong` 실행은 private snapshot을 JOIN 재스캔이 끝날 때까지 보유합니다.

`best_effort` 실행은 Arrow 배치 캐시에 값이 남아 있어도 행을 내보내기 전후로 source 변경을
검사하고 취소 여부를 확인합니다.

## 관련 문서

- [구조와 컬럼 확인](/kr/dbms-v2/files/read/inspect/)
- [구조화된 값과 원문 추출](/kr/dbms-v2/files/read/extract/)
- [권한과 운영](/kr/dbms-v2/files/read/operations/)

## 수치 배열 반환

Parquet 1차원 숫자 LIST를 투영하면 실제 길이와 원소 NULL을 유지합니다.
반환 타입은 `type.payload=DOUBLE[65536]`처럼 지정합니다. 중첩 배열이나 선언 상한을 넘는 입력의
처리는 [READ의 숫자 목록 변환](/kr/dbms-v2/files/read/read-options/#typed-numeric-array)을 참고하십시오.

## DFE · COPY

[COPY → PARQUET](/kr/dbms-v2/files/export/formats/parquet/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/)

## 시각 컬럼 읽기

{{< dbms_since "v9.0.0" >}}

현지 예약 일시는 `LOCAL_TIMESTAMP`로 읽습니다. 시차가 있는 측정값에는 DATETIME을 지정하세요.

[파일 타입 지정](/kr/dbms-v2/files/read/read-options/#file90)

### COPY와 READ의 정밀도 확인

Standard Edition에서 서버가 쓸 수 있는 새 경로로 실행하세요. 다음 두 문장에서 같은 파일을 지정합니다.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.parquet' FORMAT PARQUET;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.parquet', 'format=parquet');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[형식별 저장 타입](/kr/dbms-v2/files/export/types/#file90)

위 파일의 현지 값이 서울 시각이라면 아래처럼 실제 순간을 구합니다. 서버가 표시하는 DATETIME은 세션 지역을 따릅니다.

```sql
SELECT l, l AT TIME ZONE 'Asia/Seoul' AS measured_at
FROM READ('source=/tmp/mb90_round.parquet');
```
