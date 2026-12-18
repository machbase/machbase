---
type: dbms-v2
title: JSONL 읽기
weight: 40
toc: true
original: /kr/dbms/dfq/formats/jsonl/
description: 줄 단위로 쌓인 이벤트에서 부모 레코드와 그 안의 배열을 구분해 집계합니다.
nextstep: files/export/formats/jsonl
---

{{< dbms_since "v9.0.0" >}}

장비가 이벤트 하나를 한 줄에 기록하면 줄마다 JSON을 해석하는 `format=jsonl`을 사용합니다.
여러 줄에 걸쳐 들여쓴 JSON 문서는 [JSON](/kr/dbms-v2/files/read/formats/json/)으로 읽습니다.

| 원본 파일 | 부모 레코드와 출력 행 |
|---|---|
| [sensor.jsonl](#example-1) | 빈 줄을 제외하면 5줄입니다. 각 줄이 한 행이므로 결과는 5행입니다. |
| [wrapped.jsonl](#example-2) | 한 줄의 객체에 `items` 배열이 있습니다. `records=items`로 펼치면 5행입니다. |
| [한 관측의 원소 목록](#example-5) | `mode=elements`로 첫 관측의 `items`만 펼치면 원소별 결과가 나옵니다. |

한 줄의 루트가 배열이어도 자동으로 여러 행으로 펼쳐지지 않으므로 행 단위가 무엇인지 확인하세요.

원격 JSONL에서 `sample_size`를 양수로 설정하면 처음 일부 행으로 구조를 추론합니다.
뒤쪽 레코드만 가진 필드가 있다면 표본이 전체 구조를 대표하는지 확인하세요.
[예시 파일의 요청과 결과](/kr/dbms-v2/files/read/remote-read/ranges/#run)에서 전체를 집계할 때의 차이도 살펴볼 수 있습니다.

## 실습 준비

[실습 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)을 **DB 서버**의 빈 `/srv/dfq`에 풉니다. 경로를 바꿨다면
SQL의 `/srv/dfq`도 바꿉니다. [접속과 권한 확인](/kr/dbms-v2/files/read/getting-started/) 후 SQL을 한 문장씩 실행합니다.

`sensor.jsonl`은 줄마다 한 관측을 저장한 파일입니다. `wrapped.jsonl`은 여러 관측을 객체의 `items` 안에 넣은 한 줄짜리 파일입니다.
기본 센서 샘플에서 `id`는 1~5이고 `v`는 ID의 10배입니다. 따라서 ID의 합은 15, 측정값의 합은 150입니다.

<a id="example-1"></a>

### 1. 숫자 타입과 순차 실행

기본 행 매핑에서 숫자 합계를 확인합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.id=LONG',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/01.sql)

## 작업별 빠른 찾기

| 목적 | 조합한 설정 | 예제 |
|---|---|---|
| 숫자 타입과 순차 실행 | `format`, `type.id`, `parallel` | [예제 1](#example-1) |
| 중첩 배열을 행으로 선택 | `format`, `records`, `type.id` | [예제 2](#example-2) |
| 중첩 필드와 배열 원소를 투영 | `format`, `project.key`, `project.x`, `project.first`, `type.key` | [예제 3](#example-3) |
| 날짜 문자열을 명시 변환 | `format`, `type.day`, `dateformat.day`, `timezone` | [예제 4](#example-4) |
| 부모 한 행의 배열 원소 펼치기 | `format`, `mode`, `target`, `row`, `field` | [예제 5](#example-5) |
| 원문 구조를 envelope로 보존 | `format`, `columns`, `target`, `row`, `field` | [예제 6](#example-6) |
| 압축과 전체 스키마 추론 | `format`, `compression`, `sample_size`, `parallel` | [예제 7](#example-7) |
| 필드 선택과 원래 행 순번 추가 | `format`, `project.key`, `column.position`, `column.original_v` | [예제 8](#example-8) |

[전체 옵션](#전체-포맷-옵션) · [오류와 해결](#오류와-해결) · [타입과 구조](#타입-구조-표현의-상세-규칙) · [바이트 추출](#field-bytes) · [COPY 파일의 배열 복원](#read-copy-array)

긴 출력은 앞부분만 표시합니다. 실제 반환 행 수와 표시한 예시 행 수를 구분하세요.

## 옵션 조합 예제

<a id="example-2"></a>

### 2. 중첩 배열을 행으로 선택

records는 객체 안의 배열을 행으로 펼칩니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/wrapped.jsonl', 'format=jsonl', 'records=items',
 'type.id=LONG') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/02.sql)

<a id="example-3"></a>

### 3. 중첩 필드와 배열 원소를 투영

`pose.x`는 객체 안의 필드이고 `items[0]`은 배열의 첫 원소입니다. 입력 첫 행에서 각각 0.5와 1을 읽습니다. `type.key`에는 원본 `id`가 아닌 별칭 `key`를 사용합니다.

```sql
SELECT key,x,first
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'project.x=pose.x',
 'project.first=items[0]',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | x | first |
| --- | --- | --- |
| 1 | 0.5 | 1 |
| 2 | 1.0 | 2 |
| 3 | 1.5 | 3 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/03.sql)

<a id="example-4"></a>

### 4. 날짜 문자열을 명시 변환

JSON 문자열은 날짜처럼 보여도 자동으로 날짜가 되지 않습니다.

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'timezone=UTC') LIMIT 3;
```

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/04.sql)

<a id="example-5"></a>

### 5. 부모 한 행의 배열 원소 펼치기

row는 WHERE 적용 전의 0부터 시작하는 원래 부모 행 번호입니다.

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'mode=elements',
 'target=rows',
 'row=0',
 'field=items') ;
```

결과는 2행이며 반환 열은 `_SOURCE`, `_TARGET`, `_ROW`, `_TIME_NS`, `_CLOCK`, `DATA`, `_META`, `_REFS`, `_ELEMENT`, `_INDEX`입니다.

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/05.sql)

<a id="example-6"></a>

### 6. 원문 구조를 envelope로 보존

native 컬럼 대신 선택한 논리 구조를 DATA로 받습니다.

```sql
SELECT DATA
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'columns=envelope',
 'target=rows',
 'row=0',
 'field=pose') ;
```

| DATA |
| --- |
| {"x":0.5} |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/06.sql)

<a id="example-7"></a>

### 7. 압축과 전체 스키마 추론

전체 표본은 prepare 비용을 늘릴 수 있습니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.jsonl.gz', 'format=jsonl', 'compression=gzip',
 'sample_size=-1',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/07.sql)

<a id="example-8"></a>

### 8. 필드 선택과 원래 행 순번 추가

project와 column은 원래 본문 경로를 기준으로 값을 선택합니다.

```sql
SELECT key,position,original_v
FROM READ('/srv/dfq/sensor.jsonl', 'format=jsonl', 'project.key=id',
 'column.position=meta.row',
 'column.original_v=data.v') ORDER BY key LIMIT 3;
```

| key | position | original_v |
| --- | --- | --- |
| 1 | 0 | 10 |
| 2 | 1 | 20 |
| 3 | 2 | 30 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/08.sql)

## 수치 배열 반환

JSONL 각 행의 숫자 목록을 투영합니다. 빈 목록은 빈 배열이며 null 값은 배열 전체의 SQL NULL입니다.
반환 타입은 `type.payload=DOUBLE[65536]`처럼 지정합니다. 중첩 배열이나 선언 상한을 넘는 입력의
처리는 [READ의 숫자 목록 변환](/kr/dbms-v2/files/read/read-options/#typed-numeric-array)을 참고하십시오.

## 시각 컬럼 읽기

{{< dbms_since "v9.0.0" >}}

현지 예약 일시는 `LOCAL_TIMESTAMP`로 읽습니다. 시차가 있는 측정값에는 DATETIME을 지정하세요.

[파일 타입 지정](/kr/dbms-v2/files/read/read-options/#file90)

### COPY와 READ의 정밀도 확인

Standard Edition에서 서버가 쓸 수 있는 새 경로로 실행하세요. 다음 두 문장에서 같은 파일을 지정합니다.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.jsonl' FORMAT JSONL;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.jsonl', 'format=jsonl',
    'type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[형식별 저장 타입](/kr/dbms-v2/files/export/types/#file90)

## 필드의 바이트를 BINARY로 읽기 {#field-bytes}

[바이너리 실습](/kr/dbms-v2/files/read/#binary-lab)의 별도 파일을 준비하고 `TO_HEX`로 바이트를 확인합니다.

```sql
SELECT TO_HEX(n), TO_HEX(s), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/tokens.jsonl', 'format=jsonl', 'type.n=BINARY',
    'type.s=BINARY', 'type.v=BINARY'
)
LIMIT 1;
```

숫자의 표기, 문자열의 따옴표와 이스케이프, 객체와 배열 내부의 공백을 유지합니다. 키와 값 바깥 공백은 제외합니다. 첫 행의 `1.20e+3`, `""`, `[1, 2]`는 각각
`312E3230652B33`, `2222`, `5B312C20325D`입니다. 둘째 행의 null과 누락된 필드는 SQL NULL입니다.

UTF-8은 토큰을 직접 읽습니다. CP949, Latin-1, UTF-16은 해석한 원문을 해당 문자 집합으로 다시 인코딩합니다. UTF-16은 입력 바이트 순서를 따릅니다.
같은 문자를 여러 방식으로 표현할 수 있으면 원본과 바이트가 달라질 수 있습니다.

## COPY로 저장한 숫자 배열 읽기 {#read-copy-array}

이 절의 입력은 `/srv/dfq`의 기본 센서 샘플과 다릅니다. 아래 COPY 예제로 `/srv/export`에 배열 파일을 먼저 만드세요.
[숫자 배열 저장과 복원](/kr/dbms-v2/files/export/formats/jsonl/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

출력된 필드 이름과 대소문자를 맞춥니다. `project.a=a`로 필드를 선택하고 `type.a=DOUBLE[3]`로 원래 원소 타입과 선언 상한을 지정합니다.

## 오류와 해결

### 지원하지 않는 옵션 사용

```sql
SELECT *
FROM READ('/srv/dfq/sensor.jsonl',
 'format=jsonl',
 'unknown_option=true');
```

예상 오류: `INVALID_OPTION`. `unknown_option`을 제거하세요. [옵션표](#전체-포맷-옵션)에서 정확한 이름과 대소문자를 확인합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/09.sql)

### 형식 또는 선택 조건 오류

```sql
SELECT *
FROM READ('/srv/dfq/bad.jsonl',
 'format=jsonl');
```

예상 오류: `CORRUPT_DATA`. `bad.jsonl`는 의도적으로 손상된 샘플입니다. 원본을 다시 받거나 정상 실습 파일로 바꿔 조회하세요.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/jsonl/10.sql)

## 전체 포맷 옵션

| 옵션 | 기본값 | 허용값과 범위 | 역할 |
|---|---|---|---|
| `parallel` | auto | auto,true,false | 실제로 지원하는 값은 아래 조합 규칙 참조 |
| `threads` | 지정하지 않음 | 1~32 | 작업자 수 상한. 형식에 따라 순차 실행 가능 |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | 입력 문자를 엄격하게 디코딩 |
| `compression` | auto | auto,none,gzip,zstd | 외부 파일 압축 형식 |
| `records` | 지정하지 않음 | 논리 필드 경로 | 행으로 펼칠 JSON 배열 경로 |
| `on_error` | error | error,skip | 복구 가능한 완전한 행의 변환 오류 처리. 손상 전체를 무시하는 기능 아님 |
| `union_by_name` | true | true / false | 여러 입력의 컬럼 결합 정책. 형식별 제약 확인 |
| `filename` | false | true / false | 출처 파일명 컬럼 추가 |
| `sources` | 지정하지 않음 | 쉼표 목록. 필요하면 큰따옴표로 인용 | 순서 있는 파일 목록. 위치 인자, `source`와 함께 사용 불가 |
| `sample_size` | -1 | 형식별 규칙 참조 | 양의 레코드 수 또는 -1(전체) |
| `max_record_bytes` | 67108864 | 1~9223372036854775807 | 디코딩된 UTF-8 레코드 바이트 상한 |
| `type.*` | 지정하지 않음 | VARCHAR,TEXT,LONG,ULONG,SHORT,INTEGER,USHORT,UINTEGER,FLOAT,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,DATE,DATETIME,TIMESTAMP,TIME,JSON,LOCAL_TIMESTAMP | 열별 SQL 타입. `*` 자리에 열 이름 사용 |
| `dateformat` | 지정하지 않음 | 형식별 규칙 참조 | 공통 날짜 해석 형식 |
| `dateformat.*` | 지정하지 않음 | 형식별 규칙 참조 | 컬럼별 날짜 형식, 공통 형식보다 우선 |
| `timestampformat` | 지정하지 않음 | 형식별 규칙 참조 | 공통 시각 해석 형식 |
| `timestampformat.*` | 지정하지 않음 | 형식별 규칙 참조 | 컬럼별 시각 형식 |
| `timezone` | UTC | 형식별 규칙 참조 | UTC 또는 숫자 offset. 이름 기반 시간대 제외 |

[READ 공통 옵션](/kr/dbms-v2/files/read/read-options/)에서 `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`, `raw`를 확인합니다.
`parallel` 옵션이 있어도 실제 병렬 실행 여부는 형식과 입력에 따라 다릅니다.
현재 파일에서 가능한 작업은 [`view=capabilities`](/kr/dbms-v2/files/read/inspect/#목적별-탐색)로 확인하세요.

## 우선순위와 허용 조합

records는 각 부모 줄의 배열에 적용됩니다. 빈 줄을 제외한 부모 row는 0부터, 원문 물리 줄 번호는 1부터입니다. type과 dateformat은 출력 컬럼 이름에 지정합니다. JSON null과 없는 키는 native에서 SQL NULL이며 원래 상태는 envelope 및 inspect로 구분합니다.

[여러 파일](/kr/dbms-v2/files/read/multiple-files/#format-rules)을 읽을 때 URI는 같은 방식으로 하나씩 나열합니다. glob은 일반 경로에서만 사용합니다.
기본값인 `union_by_name=true`에서는 처음 나타난 키 순서로 열을 결합합니다.

## 타입, 구조, 표현의 상세 규칙

### JSON과 JSONL의 행 매핑

| 입력 | JSON | JSONL |
|---|---|---|
| 객체 | 한 행, 객체의 키가 컬럼 | 해당 줄이 한 행 |
| 최상위 배열 | 원소마다 한 행 | 그 줄의 배열 전체가 한 행 |
| 숫자, 문자열, bool, null | 한 행 | 해당 줄이 한 행 |
| 빈 줄 | JSON 공백의 일부 | 행으로 세지 않음 |

서버 파일 경로를 사용합니다. SYS 이외 사용자는 기존 READ 디렉터리 권한을 받아야 합니다.
내용을 보고 형식을 감지하며, 판정이 모호하면 `'format=json'` 또는
`'format=jsonl'`을 지정합니다. `.ndjson`은 JSONL의 확장자 힌트입니다.

### 행과 컬럼을 만드는 규칙

선택한 행이 모두 객체이면 전체 키를 합쳐 컬럼을 만듭니다. 키 순서는 파일, 행, 객체
멤버에서 처음 등장한 순서입니다. 없는 키와 JSON null은 native 결과에서 SQL NULL입니다.
객체와 다른 값이 섞이면 전체 값을 `"VALUE"` JSON 컬럼 하나로 반환합니다.
빈 배열 등 결과가 0행이거나 빈 객체만 있는 경우에도 VALUE 컬럼으로 설명합니다.

`records` 경로가 없으면 MISSING_VALUE, null 또는 배열 이외 값이면 CORRUPT_DATA입니다.
빈 배열은 0행입니다. JSON의 명시 records 확장에서는 원래 문서의 parent_row는 0이고
child_index가 배열 순번입니다. JSONL의 parent_row는 빈 줄을 제외한 부모 레코드의
0부터 시작하는 순번입니다. start_line은 빈 줄을 포함한 원문 물리 줄 번호이며 1부터 시작합니다.

자동 컬럼과 지정 project 경로의 타입을 추론합니다. 문자열 `"123"`이나 날짜처럼 보이는
문자열은 그대로 VARCHAR/TEXT로 유지합니다. 숫자는 LONG, ULONG, DECIMAL로 정확하게
표현하고, 호환되지 않는 혼합 값이나 DECIMAL 정밀도 65와 소수 자릿수 30을 넘는 숫자는
JSON으로 보존합니다. 서로 다른 정수 폭의 조합도 DECIMAL로 합쳐질 수 있습니다.
DOUBLE/FLOAT는 명시 변환할 때 사용합니다. 정수 NULL 예약값은 자동 추론 시 DECIMAL로
보존하며, 해당 정수 타입을 명시했을 때 표현할 수 없으면 오류입니다.

`type.*`, `dateformat.*`, `timestampformat.*`의 이름은 출력 컬럼 이름과 일치시킵니다.
project를 사용하면 원본 경로 대신 출력 별칭을 지정합니다. timezone은 UTC/Z 또는
숫자 offset이며, 이름 기반 시간대는 지원하지 않습니다.
날짜와 시각 명시 변환은 UTC 변환 후 1970년 이후인 기존 엔진 나노초 시각 범위를 따릅니다.
과거 연도 데이터는 LONG 또는 원본 문자열로 읽습니다.

기본 `sample_size=-1`은 전체 레코드를 살펴 구조와 타입을 결정합니다. 따라서 LIMIT이
작아도 최초 구조 탐색은 파일 전체를 읽을 수 있습니다. `'sample_size=1000'`처럼 양수로
줄이면 표본 밖의 새 키나 호환되지 않는 원본 타입을 실행 중 SCHEMA_CHANGED로 알립니다.
명시한 DATE 등의 변환 규칙에 맞지 않는 값은 타입 구조 변경과 구분해 도메인 오류로 처리합니다.
sniff의 READ_SQL로 같은 해석을 재생할 수 있으며, SQL 셀 한도를 넘는 큰 요청은 READ_TOKEN을 사용합니다.

기본은 오류 즉시 중단입니다. skip은 경계가 확인된 JSON 배열 원소 또는 JSONL 한 줄에
적용합니다. JSONL records 확장에서는 한 자식이라도 변환에 실패하면 부모 줄의 모든
자식을 제외합니다. 단일 JSON 루트의 오류, 경계가 깨진 구조, 인코딩, 자원, 취소 오류는
skip으로 숨기지 않습니다. DECODED_OFFSET은 디코딩한 UTF-8 기준이며 압축 파일의
저장 바이트 위치로 해석하면 안 됩니다.

### 여러 파일과 공통 옵션

동일 형식의 여러 파일과 glob을 지원합니다. 기본 union_by_name=true이며 false는 파일별
키 집합이 다르면 오류입니다. 중복 경로는 허용하지 않습니다. auto 호출 하나에서 JSON과
JSONL이 섞이면 별도 READ를 UNION ALL합니다. strong은 모든 파일의 snapshot을 첫 결과
전에 고정하며 최대 256파일입니다. 일반 source 집합 한도는 4096파일입니다.

JSON의 document target은 루트 전체를 한 값으로 제공합니다. JSONL은 하나의 문서가
아니므로 document target을 지원하지 않습니다. DATA의 JSON null은 유효한 JSON 값이며
SQL NULL과 구분합니다. envelope metadata에서는 missing/null/present도 구분합니다.

일반 문자열은 크기에 따라 VARCHAR/TEXT를 사용합니다. native JSON은 32,768바이트까지이며,
이를 넘는 구조와 숫자나 native 문자열로 표현할 수 없는 NUL 포함 값은 명시 오류와
envelope reference 또는 raw 추출 경로를 사용합니다. 원본 숫자 토큰은 envelope와 canonical
raw에서 유지하며 JSON 전용 encoding은 json_number_lexeme입니다.

max_record_bytes 기본은 67,108,864바이트이며 양수로 변경할 수 있습니다. 실제 메모리는
MAX_QPX_MEM 등 실행 예산에도 제한됩니다. 중첩 깊이 64, 경로 32KiB, 컬럼 4096 한도를
적용합니다. JSON rows의 큰 배열은 파일 전체 DOM을 만들지 않고 원소 단위로 읽습니다.

JSON과 JSONL의 rejects는 원문 레코드 단위입니다. PATH와 START_LINE 및 DECODED_OFFSET으로 위치를 찾습니다. 공통 결과의 COLUMN_INDEX와 COLUMN_NAME은 현재 JSON에서 제공하지 않아 NULL입니다.

rejects의 PATH는 원문에서 레코드 위치를 표시하는 메타데이터입니다. `records=`와 `project.*=`의 입력 경로 문법과 구분합니다.

<a id="dfe--copy"></a>

## 내보낸 파일 다시 읽기

[COPY → JSONL](/kr/dbms-v2/files/export/formats/jsonl/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/)

## 관련 문서

- [구조와 컬럼 확인](/kr/dbms-v2/files/read/inspect/)
- [구조화된 값과 원문 추출](/kr/dbms-v2/files/read/extract/)
- [권한과 운영](/kr/dbms-v2/files/read/operations/)
