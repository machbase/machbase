---
type: dbms-v2
title: TSV 읽기
weight: 20
toc: true
original: /kr/dbms/dfq/formats/tsv/
description: 탭으로 나뉜 센서 이력을 읽고, 숫자 표기·인용·NULL 규칙을 원본에 맞춥니다.
nextstep: files/export/formats/tsv
---

{{< dbms_since "v9.0.0" >}}

TSV의 필드 구분자는 탭입니다. 공백 여러 개로 정렬한 텍스트를 그대로 읽으면 예상한 위치에서 열이 나뉘지 않습니다.
탭은 그대로 두고, 필드 안 숫자의 쉼표나 마침표는 별도 옵션으로 지정합니다.

| 첫 줄 또는 데이터 | 선택 |
|---|---|
| `id`, `v`, `label`, `day`가 탭으로 나뉜 헤더 | [헤더와 숫자 타입 지정](#example-1) |
| 첫 줄부터 측정값 | [헤더 없는 TSV](#example-2) |
| 숫자 필드 안에 `1.234,50` 포함 | [소수점과 천 단위 분리](#example-9) |
| 앞에 배너와 주석이 있는 파일 | [첫 줄과 주석 제외](#example-11) |

탭 이외의 구분자를 사용한다면 [CSV의 `delimiter`](/kr/dbms-v2/files/read/formats/csv/#example-9)를 확인하세요.

## 실습 준비

[실습 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)을 **DB 서버**의 빈 `/srv/dfq`에 풉니다. 경로를 바꿨다면
SQL의 `/srv/dfq`도 바꿉니다. [접속과 권한 확인](/kr/dbms-v2/files/read/getting-started/) 후 SQL을 한 문장씩 실행합니다.

`sensor.tsv`의 필드는 `id`, `v`, `label`, `day` 순서입니다. 눈으로 구분하기 어려운 탭은 텍스트 편집기의 공백 문자 표시 기능으로 확인합니다.
기본 센서 샘플에서 `id`는 1~5이고 `v`는 ID의 10배입니다. 따라서 ID의 합은 15, 측정값의 합은 150입니다.

<a id="example-1"></a>

### 1. 헤더와 숫자 타입 고정

헤더를 명시하고 숫자 합계를 정확하게 계산합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'header=true',
 'type.id=LONG',
 'type.v=LONG') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/01.sql)

## 작업별 빠른 찾기

| 목적 | 조합한 설정 | 예제 |
|---|---|---|
| 헤더와 숫자 타입 고정 | `format`, `header`, `type.id`, `type.v` | [예제 1](#example-1) |
| 헤더 없이 이름과 타입 지정 | `format`, `header`, `names`, `type.id`, `type.v` | [예제 2](#example-2) |
| 날짜 형식과 전체 표본 지정 | `format`, `type.day`, `dateformat.day`, `sample_size` | [예제 3](#example-3) |
| 필드 선택과 별칭 타입 지정 | `format`, `project.key`, `project.reading`, `type.id` | [예제 4](#example-4) |
| 원래 컬럼에 파일과 물리 줄 추가 | `format`, `column.source_file`, `column.line_no` | [예제 5](#example-5) |
| 여러 파일을 이름 기준으로 결합 | `format`, `sources`, `union_by_name`, `filename` | [예제 6](#example-6) |
| gzip과 고정 타입으로 조회 | `format`, `compression`, `type.v`, `parallel` | [예제 7](#example-7) |
| 메모리와 반환 타입을 고려해 TEXT 지정 | `format`, `type.label`, `auto_detect`, `header` | [예제 8](#example-8) |
| 소수점 및 천 단위와 명시 타입 조합 | `format`, `header`, `type.id`, `type.v`, `decimal_separator`, `thousands` | [예제 9](#example-9) |
| NULL 표식, 인용 NULL, 누락 필드 조합 | `format`, `header`, `type.id`, `type.v`, `type.label`, `null_values`, `allow_quoted_nulls`, `null_padding`, `force_not_null` | [예제 10](#example-10) |
| 주석, 앞줄 건너뛰기, 헤더 없는 타입 조합 | `format`, `skip`, `comment`, `header`, `names`, `all_varchar`, `type.v` | [예제 11](#example-11) |

[전체 옵션](#전체-포맷-옵션) · [오류와 해결](#오류와-해결) · [타입과 구조](#타입-구조-표현의-상세-규칙) · [바이트 추출](#field-bytes) · [COPY 파일의 배열 복원](#read-copy-array)

긴 출력은 앞부분만 표시합니다. 실제 반환 행 수와 표시한 예시 행 수를 구분하세요.

## 옵션 조합 예제

여러 일자의 파일을 하나로 읽을 때는 [이름을 기준으로 입력 열 결합](#example-6)과 적재문의 [BY NAME](/kr/dbms-v2/sql/syntax/validate/#mapping)을 구분하세요.

<a id="example-2"></a>

### 2. 헤더 없이 이름과 타입 지정

헤더가 없는 입력의 첫 행을 데이터로 보존합니다.

```sql
SELECT id,v
FROM READ('/srv/dfq/no-header.tsv', 'format=tsv', 'header=false',
 'names=id,v,label,day',
 'type.id=LONG',
 'type.v=LONG') ORDER BY id LIMIT 3;
```

| id | v |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/02.sql)

<a id="example-3"></a>

### 3. 날짜 형식과 전체 표본 지정

날짜를 문자열로 두지 않고 지정 형식으로 변환합니다.

```sql
SELECT id,day
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'type.day=DATE',
 'dateformat.day=%Y-%m-%d',
 'sample_size=-1') LIMIT 3;
```

| id | day |
| --- | --- |
| 1 | 2026-11-01 09:00:00 |
| 2 | 2026-11-01 09:00:00 |
| 3 | 2026-11-01 09:00:00 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/03.sql)

<a id="example-4"></a>

### 4. 필드 선택과 별칭 타입 지정

CSV/TSV는 type에 원본 입력 컬럼 이름을 사용하고, project는 출력 별칭을 정합니다.

```sql
SELECT key,reading
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'project.key=id',
 'project.reading=v',
 'type.id=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/04.sql)

<a id="example-5"></a>

### 5. 원래 컬럼에 파일과 물리 줄 추가

논리 행과 물리 줄 번호는 인용 개행 및 헤더 때문에 다를 수 있습니다.

```sql
SELECT id,source_file,line_no
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'column.source_file=meta.source',
 'column.line_no=meta.csv.start_line') LIMIT 3;
```

| id | source_file | line_no |
| --- | --- | --- |
| 1 | /srv/dfq/sensor.tsv | 2 |
| 2 | /srv/dfq/sensor.tsv | 3 |
| 3 | /srv/dfq/sensor.tsv | 4 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/05.sql)

<a id="example-6"></a>

### 6. 여러 파일을 이름 기준으로 결합

source와 sources를 함께 쓰지 않습니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('format=tsv', 'sources=/srv/dfq/part-1.tsv,/srv/dfq/part-2.tsv',
 'union_by_name=true',
 'filename=true') ;
```

| N | TOTAL |
| --- | --- |
| 10 | 300 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/06.sql)

<a id="example-7"></a>

### 7. gzip과 고정 타입으로 조회

압축 입력의 해석과 숫자 타입을 명시하고 순차 실행합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/sensor.tsv.gz', 'format=tsv', 'compression=gzip',
 'type.v=LONG',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/07.sql)

<a id="example-8"></a>

### 8. 메모리와 반환 타입을 고려해 TEXT 지정

TEXT 명시는 자동 감지보다 우선합니다. LENGTH는 바이트 길이입니다.

```sql
SELECT id,LENGTH(label) AS BYTES
FROM READ('/srv/dfq/sensor.tsv', 'format=tsv', 'type.label=TEXT',
 'auto_detect=false',
 'header=true') LIMIT 3;
```

| id | BYTES |
| --- | --- |
| 1 | 8 |
| 2 | 8 |
| 3 | 8 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/08.sql)

<a id="example-9"></a>

### 9. 소수점 및 천 단위와 명시 타입 조합

`locale.tsv`에서 열은 탭으로 나뉘고 `1.234,50`은 하나의 숫자 필드입니다.
`decimal_separator=,`로 소수점을 지정하고 천 단위 구분은 세 자리씩 맞춥니다. 쉼표 뒤에는 공백이나 줄바꿈을 넣지 마세요.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/locale.tsv',
 'format=tsv',
 'header=true',
 'type.id=LONG',
 'type.v=DOUBLE',
 'decimal_separator=,',
 'thousands=.');
```

| N | TOTAL |
| --- | --- |
| 2 | 3234.75 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-v2/dfq/tsv/09.sql)

<a id="example-10"></a>

### 10. NULL 표식, 인용 NULL, 누락 필드 조합

첫 행의 `NULL`은 지정한 표식과 일치합니다. 둘째 행의 `"NULL"`은 `allow_quoted_nulls=true`이므로
같은 표식을 적용합니다. 셋째 행은 끝의 `label` 필드가 없어 `null_padding=true`로 채웁니다.
세 경우 모두 SQL NULL입니다. 빈 필드 자체를 읽는 [빈 문자열 실습](/kr/dbms-v2/files/read/formats/csv/#empty-load)과 비교하세요.

```sql
SELECT id,label
FROM READ('/srv/dfq/nulls.tsv',
 'format=tsv',
 'header=true',
 'type.id=LONG',
 'type.v=LONG',
 'type.label=TEXT',
 'null_values=NULL',
 'allow_quoted_nulls=true',
 'null_padding=true',
 'force_not_null=id') ORDER BY id;
```

| id | label |
| --- | --- |
| 1 | NULL |
| 2 | NULL |
| 3 | NULL |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/10.sql)

<a id="example-11"></a>

### 11. 주석, 앞줄 건너뛰기, 헤더 없는 타입 조합

물리 첫 줄을 건너뛰고 주석 줄을 제외합니다. 나머지는 문자열로 읽되 v만 명시 LONG으로 고정합니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/comments.tsv',
 'format=tsv',
 'skip=1',
 'comment=#',
 'header=false',
 'names=id,v,label',
 'all_varchar=true',
 'type.v=LONG');
```

| N | TOTAL |
| --- | --- |
| 2 | 30 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/tsv/11.sql)

## 시각 컬럼 읽기

{{< dbms_since "v9.0.0" >}}

현지 예약 일시는 `LOCAL_TIMESTAMP`로 읽습니다. 시차가 있는 측정값에는 DATETIME을 지정하세요.

[파일 타입 지정](/kr/dbms-v2/files/read/read-options/#file90)

### COPY와 READ의 정밀도 확인

Standard Edition에서 서버가 쓸 수 있는 새 경로로 실행하세요. 다음 두 문장에서 같은 파일을 지정합니다.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.tsv' FORMAT TSV;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.tsv', 'format=tsv',
    'header=true','type.b=BOOLEAN','type.d=DATE','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[형식별 저장 타입](/kr/dbms-v2/files/export/types/#file90)

## 빈 필드 적재

탭 사이의 빈 필드를 결측으로 처리할 때만 `null_values=""`를 지정합니다.
인용된 빈 값까지 바꾸려면 `allow_quoted_nulls=true`를 추가합니다.
[빈 값 저장](/kr/dbms-v2/files/read/formats/csv/#empty-load) · [오류 처리](/kr/dbms-v2/sql/syntax/validate/#policy)

## 필드의 바이트를 BINARY로 읽기 {#field-bytes}

[바이너리 실습](/kr/dbms-v2/files/read/#binary-lab)의 별도 파일을 준비하고 `TO_HEX`로 바이트를 확인합니다.

```sql
SELECT TO_HEX(id), TO_HEX(s)
FROM READ(
    '/srv/dfq/binary/samples/tokens.tsv', 'format=tsv', 'header=true',
    'type.id=BINARY', 'type.s=VARBINARY'
);
```

NULL 옵션을 먼저 적용합니다. 인용 부호와 이스케이프는 포함하고 구분자와 행 끝은 제외합니다. `001`은 `303031`, `"a""b"`는 `226122226222`입니다.

UTF-8은 토큰을 직접 읽습니다. CP949, Latin-1, UTF-16은 해석한 원문을 해당 문자 집합으로 다시 인코딩합니다. UTF-16은 입력 바이트 순서를 따릅니다.
같은 문자를 여러 방식으로 표현할 수 있으면 원본과 바이트가 달라질 수 있습니다.

## COPY로 저장한 숫자 배열 읽기 {#read-copy-array}

이 절의 입력은 `/srv/dfq`의 기본 센서 샘플과 다릅니다. 아래 COPY 예제로 `/srv/export`에 배열 파일을 먼저 만드세요.
[숫자 배열 저장과 복원](/kr/dbms-v2/files/export/formats/tsv/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.tsv', 'format=tsv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

출력된 필드 이름과 대소문자를 맞춥니다. `project.a=a`로 필드를 선택하고 `type.a=DOUBLE[3]`로 원래 원소 타입과 선언 상한을 지정합니다.

## 오류와 해결

### 지원하지 않는 옵션 사용

```sql
SELECT *
FROM READ('/srv/dfq/sensor.tsv',
 'format=tsv',
 'unknown_option=true');
```

예상 오류: `INVALID_OPTION`. `unknown_option`을 제거하세요. [옵션표](#전체-포맷-옵션)에서 정확한 이름과 대소문자를 확인합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/tsv/12.sql)

### 형식 또는 선택 조건 오류

```sql
SELECT *
FROM READ('/srv/dfq/sensor.tsv',
 'format=tsv',
 'header=true',
 'names=id,v,label,day');
```

예상 오류: `INVALID_OPTION`. names는 header=false와 조합합니다. 헤더가 있으면 원래 이름을 사용하거나 헤더를 데이터로 읽는 방식을 명시합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/tsv/13.sql)

열 개수가 맞지 않거나 값 변환에 실패했다면 [누락된 행의 원본 줄 찾기](/kr/dbms-v2/files/read/troubleshooting/#csv-rejected-row)에서 `view=rejects`를 확인하세요.

## 전체 포맷 옵션

| 옵션 | 기본값 | 허용값과 범위 | 역할 |
|---|---|---|---|
| `parallel` | auto | auto,true,false | 실제로 지원하는 값은 아래 조합 규칙 참조 |
| `threads` | 지정하지 않음 | 1~32 | 작업자 수 상한. 형식에 따라 순차 실행 가능 |
| `header` | 자동 감지를 끄면 true | true / false | 첫 논리 레코드를 헤더로 사용. [자동 감지 규칙](#자동-감지-인용-null의-세부-규칙) 참조 |
| `names` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 원본 순서대로 출력 컬럼명 지정 |
| `delimiter` | 탭(고정) | 형식별 규칙 참조 | 탭으로 고정. 쉼표나 세미콜론으로 바꿀 수 없음 |
| `encoding` | auto | auto,utf-8,cp949,latin-1,utf-16 | 입력 문자를 엄격하게 디코딩 |
| `null_values` | 빈 목록 | CSV 인용을 사용하는 쉼표 목록 | 정확하게 일치하는 비인용 NULL 표식 목록 |
| `type.*` | 지정하지 않음 | string,int64,uint64,float64,bool,int16,int32,uint16,uint32,float32,VARCHAR,LONG,BIGINT,ULONG,UBIGINT,SHORT,SMALLINT,INTEGER,INT,USHORT,USMALLINT,UINTEGER,FLOAT,REAL,DOUBLE,BOOLEAN,DECIMAL,NUMERIC,date,datetime,TIMESTAMP,TIME,TEXT | 열별 SQL 타입. `*` 자리에 열 이름 사용 |
| `auto_detect` | true | true / false | 헤더, 구분자, 타입 추론 |
| `all_varchar` | false | true / false | 추론 타입 대신 VARCHAR 사용. 명시 type은 우선 |
| `sample_size` | 20480 | 형식별 규칙 참조 | 양의 레코드 수 또는 -1(전체) |
| `quote` | 큰따옴표 | 형식별 규칙 참조 | 인용 문자. 빈 값은 인용 해제 |
| `escape` | 큰따옴표 | 형식별 규칙 참조 | escape 문자. 빈 값은 escape 해제 |
| `dateformat` | 지정하지 않음 | 형식별 규칙 참조 | 공통 날짜 해석 형식 |
| `dateformat.*` | 지정하지 않음 | 형식별 규칙 참조 | 컬럼별 날짜 형식, 공통 형식보다 우선 |
| `timestampformat.*` | 지정하지 않음 | 형식별 규칙 참조 | 컬럼별 시각 형식 |
| `timestampformat` | 지정하지 않음 | 형식별 규칙 참조 | 공통 시각 해석 형식 |
| `timezone` | UTC | 형식별 규칙 참조 | UTC 또는 숫자 offset. 이름 기반 시간대 제외 |
| `auto_type_candidates` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 타입 추론 후보군. 문자열 fallback은 별도 |
| `on_error` | error | error,skip | 복구 가능한 완전한 행의 변환 오류 처리. 손상 전체를 무시하는 기능 아님 |
| `null_padding` | false | true / false | 부족한 뒤쪽 필드를 SQL NULL로 채움 |
| `allow_quoted_nulls` | false | true / false | 인용 필드에도 NULL 표식 적용 |
| `force_not_null` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 현재 값이 NULL 표식과 일치해도 NULL로 바꾸지 않는 컬럼 |
| `decimal_separator` | . | 형식별 규칙 참조 | 숫자 소수점 문자 |
| `thousands` | 지정하지 않음 | 형식별 규칙 참조 | 숫자 천 단위 구분 문자 |
| `comment` | 지정하지 않음 | 형식별 규칙 참조 | 인용 밖 물리 줄의 주석 시작 문자 |
| `skip` | 0 | 0~9223372036854775807 | 헤더 감지 전 건너뛸 물리 줄 수 |
| `strict_mode` | true | true / false | 잘못된 인용에 대한 엄격한 처리 |
| `compression` | auto | auto,none,gzip,zstd | 외부 파일 압축 형식 |
| `sources` | 지정하지 않음 | 쉼표 목록. 필요하면 큰따옴표로 인용 | 순서 있는 파일 목록. 위치 인자, `source`와 함께 사용 불가 |
| `union_by_name` | false | true / false | 여러 입력의 컬럼 결합 정책. 형식별 제약 확인 |
| `filename` | false | true / false | 출처 파일명 컬럼 추가 |

[READ 공통 옵션](/kr/dbms-v2/files/read/read-options/)에서 `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`, `raw`를 확인합니다.
`parallel` 옵션이 있어도 실제 병렬 실행 여부는 형식과 입력에 따라 다릅니다.
현재 파일에서 가능한 작업은 [`view=capabilities`](/kr/dbms-v2/files/read/inspect/#목적별-탐색)로 확인하세요.

## 우선순위와 허용 조합

- `delimiter`는 탭으로 고정됩니다.
- `names`는 `header=false`와 함께 사용합니다.
- `type.*`은 **원본 입력** 컬럼명에 지정합니다.
- 명시한 옵션이 자동 추정보다 우선합니다.

탭이 아닌 구분자로 읽어야 하는 입력은 TSV가 아니라 `format=csv`를 사용합니다.

[여러 파일](/kr/dbms-v2/files/read/multiple-files/#format-rules)을 읽을 때 URI는 같은 방식으로 하나씩 나열합니다. glob은 일반 경로에서만 사용합니다.
헤더 이름을 기준으로 열을 맞추려면 `header=true`와 `union_by_name=true`를 함께 지정합니다.

## 타입, 구조, 표현의 상세 규칙

`format=tsv`는 탭으로 열을 나누는 `tsv@1`을 선택합니다. CSV와 인용·타입 변환 규칙을 공유합니다.

형식을 어떻게 정하는지는 `format` 지정 여부에 달려 있습니다.

- `format=tsv`를 명시하면 탭 구분으로 고정합니다.
- 생략하면 파일 내용에서 감지합니다. 인용 밖의 탭으로 일관된 필드 구조가 확인되면 TSV로
  선택하며, 확장자만으로 강제하지는 않습니다.

탭 단서가 없는 단일 컬럼이나 모호한 입력은 CSV 자동 판정과 같은 결과가 되어 형식 오류가 날 수
있습니다. 이때는 `format=tsv`를 명시합니다.

파일과 이름이 같은 테이블이나 VIEW가 있으면 인용 FROM과 DESC는 그 관계를 먼저 찾습니다.

타입 추정과 SQL 타입명, DECIMAL, 날짜, 시각, TIME, TEXT, 컬럼별 날짜 형식은 [CSV](/kr/dbms-v2/files/read/formats/csv/)와
같습니다.

`quote`와 `escape`의 기본값은 둘 다 큰따옴표입니다. 인용 필드 안의 탭과 개행, doubled quote,
NULL marker와 실제 빈 값의 구별도 CSV와 같은 규칙을 씁니다.

TSV에서 `delimiter`는 생략하거나 탭을 지정할 수 있습니다. `delimiter=\t`와 실제 탭을 허용하며, 그 밖의 구분자는 `OPTION_CONFLICT`입니다. 자동 모드에서 사용자가 구분자를 명시하면 그 설정을 유지합니다.

`format=csv`에 구분자로 탭을 지정하는 기존 호출 방식도 그대로 동작합니다. 유효 설정이 같다면
데이터와 반환 SQL 컬럼의 의미도 같습니다.

다만 reader와 format, mapping 같은 식별자는 CSV로 남습니다. 논리 컬럼 구조가 같으면
`SCHEMA_ID`는 같을 수 있습니다.

`profile=tsv.standard@1`은 `header=true`, 탭 구분, UTF-8, `auto_detect=false`를 고정합니다.

`auto_detect=false`이므로 타입을 선언하지 않은 컬럼은 모두 문자열로 읽습니다. 숫자나 날짜로
받아야 하는 컬럼에는 `type.<컬럼>`을 추가합니다. profile이 이미 고정한 옵션을 다시 지정하면
다른 READ와 같은 충돌 규칙을 따릅니다.

### 여러 파일, 압축과 오류

같은 TSV 형식이라면 다중 파일과 glob, 컬럼 이름 합성, gzip/zstd 압축, UTF-8과 CP949,
Latin-1, UTF-16 인코딩, 순차와 자동 및 명시 병렬을 지원합니다. 파일마다 BOM과 헤더, schema를
검사합니다.

형식이 섞이면 합치지 않습니다. 자동 호출에서 CSV와 TSV가 섞이면 `OPTION_CONFLICT`입니다. 서로
다른 형식은 READ를 따로 호출해 `UNION ALL`로 결합합니다. 명시 CSV의 사용자 구분자 처리는 그대로
유지됩니다.

`on_error`와 rejects, `null_padding`, `strict_mode`, comment/skip, sampling과 각종 한도는
CSV와 같습니다.

- 물리 raw는 reader format 옵션 없이 사용하며, 압축된 파일이면 압축 원문을 그대로 반환합니다.
- 논리 raw와 nodes, schema, list, inspect, project, 재조회는 TSV reader를 사용합니다.
- scalar에 `mode=elements`를 쓰면 배열이 아니므로 오류입니다.

일반 사용자는 SYS가 허용한 DIRECTORY READ 범위만 읽을 수 있습니다. 파일 설명을 받을 때도 같은
권한이 필요합니다.

권한은 VIEW 소유자가 아니라 **실행하는 사용자** 기준으로 검사합니다. symlink와 디렉터리 경계도
파일 provider가 함께 검사합니다.

재조회 SQL과 token에는 `format=tsv`와 그때의 유효 설정을 고정해 둡니다.

그래서 구버전 CSV 자동 조회에서 발급된 token은 다시 실행해도 CSV로 재생됩니다. 같은 원문을 새
자동 조회가 TSV로 판정하는 것과는 별개입니다. reader token과 context는 SYS 정책과
source/mapping guard를 그대로 유지합니다.

## 자동 감지, 인용, NULL의 세부 규칙

명시하지 않은 구분자, 헤더, 타입은 auto_detect로 추정합니다. CSV에서 auto_detect=false의
기본 구분자는 쉼표이고 TSV는 탭입니다. sample_size는 레코드 수이며 기본 20,480,
-1은 전체 표본입니다. 비압축 입력은 앞, 중간, 끝의 유한 표본을 사용합니다.
표본에 없던 긴 값이나 다른 타입이 실행 중 나타나면 자동 승격하지 않습니다.

encoding=auto는 BOM이 있으면 UTF-8/UTF-16을 선택하고 없으면 엄격한 UTF-8로 해석합니다.
CP949와 Latin-1은 명시합니다. 인용 안의 구분자, 개행과 doubled quote는 셀의 일부입니다.
quote와 escape는 각각 ASCII 문자 또는 역슬래시를 지정하고 빈 값이면 해당 처리를 끕니다.
strict_mode=false도 모든 손상 framing을 복구하는 옵션은 아닙니다.

null_values는 기본 빈 목록으로 비인용 표식에 적용합니다. 인용된 빈 문자열과 SQL NULL을
구분하며 allow_quoted_nulls는 인용 필드에도 표식을 적용합니다. force_not_null은 존재하는
값의 표식 변환을 막지만 null_padding으로 채운 실제 누락값에는 적용하지 않습니다.

on_error=skip은 경계가 확실한 행의 컬럼 수와 값 변환 오류를 건너뜁니다. 인코딩 오류,
닫히지 않은 인용, I/O, 자원, 취소는 숨기지 않습니다. mode=inspect/view=rejects는
ROW, START_LINE, COLUMN_NAME, CODE, MESSAGE, RAW_PREFIX_HEX 등의 진단을 제공합니다.
이 조회는 이전 실행 결과를 저장해 보여주는 것이 아니라 파일을 다시 읽습니다.

문자열 표본이 UTF-8 32 KiB를 넘으면 자동 TEXT를 선택합니다. 명시 VARCHAR와 all_varchar는
VARCHAR 한도를 유지하고 명시 TEXT는 그보다 우선합니다. TEXT 한 셀의 64 MiB와 별도로
CSV/TSV 레코드는 디코딩된 필드 바이트와 필드별 terminator 1바이트 합계가 64 MiB 이하여야 합니다.
따라서 한 필드 payload도 정확히 64 MiB를 모두 사용할 수 없습니다.

## 비어 있는 헤더 이름

헤더에 이름 없는 필드가 있으면 원래 위치를 유지하며 1부터 센 위치에 따라 `cN`을
부여합니다. 예를 들어 `year,,unit,`의 열 이름은 `year,c2,unit,c4`입니다. 기존
이름과 대소문자를 무시하고 비교해 겹치면 `c2_2`, `c2_3` 순서로 고유 이름을
만듭니다. SELECT와 `type.<컬럼명>`에는 이 이름을 사용합니다.
[원격 실습](/kr/dbms-v2/files/read/remote-read/)에서 생성한 `/tmp/dfq-read-lab/sql/http.sql`로 확인합니다.

<a id="dfe--copy"></a>

## 내보낸 파일 다시 읽기

[COPY → TSV](/kr/dbms-v2/files/export/formats/tsv/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/)

## 관련 문서

- [구조와 컬럼 확인](/kr/dbms-v2/files/read/inspect/)
- [구조화된 값과 원문 추출](/kr/dbms-v2/files/read/extract/)
- [권한과 운영](/kr/dbms-v2/files/read/operations/)
