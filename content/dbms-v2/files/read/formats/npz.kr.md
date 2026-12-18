---
type: dbms-v2
title: NPZ 읽기
weight: 70
toc: true
original: /kr/dbms/dfq/formats/npz/
description: 여러 배열이 들어 있는 한 파일에서 배열을 선택하거나 길이가 같은 배열을 열로 결합합니다.
nextstep: files/export/formats/npz
---

{{< dbms_since "v9.0.0" >}}

`arrays.npz` 안에는 관측 레코드와 행렬이 함께 있습니다. [배열 목록](#example-4)으로 멤버를 확인한 뒤
`array=`에 확장자 `.npy`를 뺀 이름을 적습니다. 배열 이름은 대소문자를 구분합니다.

| 목적 | 지정할 값 | 얻는 결과 |
|---|---|---|
| 레코드 집계 | [`array=main`](#example-1) | `id`와 `v`가 있는 5행 |
| 행렬 조회 | [`array=matrix`](#example-6) | 행마다 `C1`과 `C2` |
| COPY로 저장한 열 단위 파일 복원 | [`arrays_as_columns=true`](#read-copy-array) | 같은 위치의 값을 한 행으로 결합 |

하나를 고르는 `array=`와 열로 묶는 `arrays_as_columns=true`는 함께 지정할 수 없습니다.

## 실습 준비

[실습 파일 묶음](/assets/dbms-9.0/dfq/samples.zip)을 **DB 서버**의 빈 `/srv/dfq`에 풉니다. 경로를 바꿨다면
SQL의 `/srv/dfq`도 바꿉니다. [접속과 권한 확인](/kr/dbms-v2/files/read/getting-started/) 후 SQL을 한 문장씩 실행합니다.

`arrays.npz` 안의 `main`과 `matrix`는 쓰임새가 다릅니다. 첫 쿼리는 `main`만 읽고 `matrix`는 [예제 6](#example-6)에서 선택합니다.
기본 센서 샘플에서 `id`는 1~5이고 `v`는 ID의 10배입니다. 따라서 ID의 합은 15, 측정값의 합은 150입니다.
다른 파일의 배열과 함께 읽으려면 선택한 배열의 타입과 차원을 먼저 확인합니다.

<a id="example-1"></a>

### 1. 구조화 배열의 숫자 집계

원본 structured dtype의 id와 v를 SQL 컬럼으로 받습니다.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'parallel=false') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/npz/01.sql)

## 작업별 빠른 찾기

| 목적 | 조합한 설정 | 예제 |
|---|---|---|
| 구조화 배열의 숫자 집계 | `format`, `array`, `parallel` | [예제 1](#example-1) |
| 출력 별칭과 타입 지정 | `format`, `array`, `names`, `type.key` | [예제 2](#example-2) |
| 필요한 레코드 필드만 선택 | `format`, `array`, `project.key`, `project.reading` | [예제 3](#example-3) |
| 배열 구조와 압축 확인 | `format`, `mode`, `view` | [예제 4](#example-4) |
| 행 하나를 envelope로 조회 | `format`, `array`, `columns`, `target`, `row` | [예제 5](#example-5) |
| 행렬 배열을 컬럼으로 조회 | `format`, `array`, `parallel` | [예제 6](#example-6) |
| 선택 배열의 강한 일관성 조회 | `format`, `array`, `source.consistency` | [예제 7](#example-7) |

[전체 옵션](#전체-포맷-옵션) · [오류와 해결](#오류와-해결) · [타입과 구조](#타입-구조-표현의-상세-규칙) · [바이트 추출](#field-bytes) · [COPY 파일의 배열 복원](#read-copy-array)

긴 출력은 앞부분만 표시합니다. 실제 반환 행 수와 표시한 예시 행 수를 구분하세요.

## 파일과 조회 대상

```text
arrays.npz (ZIP)
 ├─ main.npy   → array=main   → structured id/v, 5행
 └─ matrix.npy → array=matrix → shape [5,2], C1/C2

 mode=inspect + view=arrays → 배열 이름과 dtype, shape, 압축 목록
 array 선택                → 선택 member의 데이터 조회
```

## 옵션 조합 예제

<a id="example-2"></a>

### 2. 출력 별칭과 타입 지정

원본 순서대로 별칭을 정하고 ID를 정수로 읽습니다.

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'names=key,reading',
 'type.key=LONG') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/npz/02.sql)

<a id="example-3"></a>

### 3. 필요한 레코드 필드만 선택

출력 필드를 제한해 SQL에 사용합니다.

```sql
SELECT key,reading
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'project.key=id',
 'project.reading=v') ORDER BY key LIMIT 3;
```

| key | reading |
| --- | --- |
| 1 | 10 |
| 2 | 20 |
| 3 | 30 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/npz/03.sql)

<a id="example-4"></a>

### 4. 배열 구조와 압축 확인

목록은 헤더 정보이며 전체 payload의 검증 완료를 의미하지 않습니다.

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'mode=inspect',
 'view=arrays') ;
```

결과는 2행이며 반환 열은 `SOURCE`, `ARRAY_NAME`, `DTYPE`, `SHAPE`, `FORTRAN_ORDER`, `COMPRESSION`, `STORED_BYTES`, `UNCOMPRESSED_BYTES`, `VALIDATION`입니다.

반환 행 수: 2 · [SQL 다운로드](/assets/dbms-9.0/dfq/npz/04.sql)

<a id="example-5"></a>

### 5. 행 하나를 envelope로 조회

structured record를 구조를 유지한 값으로 받습니다.

```sql
SELECT DATA
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'columns=envelope',
 'target=rows',
 'row=0') ;
```

| DATA |
| --- |
| {"id":1,"v":10} |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/npz/05.sql)

<a id="example-6"></a>

### 6. 행렬 배열을 컬럼으로 조회

2차원 배열은 첫 축이 행, 두 번째 축이 C1과 C2 컬럼입니다.

```sql
SELECT C1,C2
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=matrix',
 'parallel=false') ORDER BY C1 LIMIT 3;
```

| C1 | C2 |
| --- | --- |
| 0 | 1 |
| 2 | 3 |
| 4 | 5 |

반환 행 수: 3 · [SQL 다운로드](/assets/dbms-9.0/dfq/npz/06.sql)

<a id="example-7"></a>

### 7. 선택 배열의 강한 일관성 조회

조회 중 파일이 교체될 수 있고 한 시점의 내용이 필요할 때 `source.consistency=strong`을 사용합니다. 전체 입력을 위한 [임시 디스크](/kr/dbms-v2/files/read/operations/#remote-read-spool) 여유를 확인하세요.

```sql
SELECT COUNT(*) AS N,SUM(v) AS TOTAL
FROM READ('/srv/dfq/arrays.npz', 'format=npz', 'array=main',
 'source.consistency=strong') ;
```

| N | TOTAL |
| --- | --- |
| 5 | 150 |

반환 행 수: 1 · [SQL 다운로드](/assets/dbms-9.0/dfq/npz/07.sql)

## 수치 배열 반환

NPZ 멤버의 구조화 레코드에서 1차원 수치 배열 필드를 선택합니다.
반환 타입은 `type.payload=DOUBLE[65536]`처럼 지정합니다. 중첩 배열이나 선언 상한을 넘는 입력의
처리는 [READ의 숫자 목록 변환](/kr/dbms-v2/files/read/read-options/#typed-numeric-array)을 참고하십시오.

## 시각 컬럼 읽기

{{< dbms_since "v9.0.0" >}}

시각에는 `type.t=TIME`, 지역 일시에는 `type.l=LOCAL_TIMESTAMP`를 사용합니다. NULL을 포함한 논리값은 `nan_as_null=true`와
`type.b=BOOLEAN`으로 복원합니다.

[파일 타입 지정](/kr/dbms-v2/files/read/read-options/#file90)

### COPY와 READ의 정밀도 확인

Standard Edition에서 서버가 쓸 수 있는 새 경로로 실행하세요. 다음 두 문장에서 같은 파일을 지정합니다.

```sql
COPY (SELECT TRUE AS b, DATE '2024-02-29' AS d, TIME '09:30:00.123456789' AS t,
             TIMESTAMP WITHOUT TIME ZONE '2024-02-29 09:30:00.123456789' AS l)
TO FILE '/tmp/mb90_round.npz' FORMAT NPZ;
SELECT b, d, t, l FROM READ('source=/tmp/mb90_round.npz', 'format=npz',
    'arrays_as_columns=true','nan_as_null=true','type.b=BOOLEAN','type.t=TIME','type.l=LOCAL_TIMESTAMP');
```

| b | d | t | l |
|---|---|---|---|
| true | 2024-02-29 | 09:30:00.123456789 | 2024-02-29 09:30:00.123456789 |

[형식별 저장 타입](/kr/dbms-v2/files/export/types/#file90)

## 필드의 바이트를 BINARY로 읽기 {#field-bytes}

[바이너리 실습](/kr/dbms-v2/files/read/#binary-lab)의 별도 파일을 준비하고 `TO_HEX`로 바이트를 확인합니다.

```sql
SELECT TO_HEX(id), TO_HEX(v)
FROM READ(
    '/srv/dfq/binary/samples/sensor.npz', 'format=npz', 'type.id=BINARY',
    'type.v=VARBINARY'
);
```

선택한 원소, 고정 배열과 구조화 레코드를 `numpy_bytes`와 같은 순서로 읽습니다. dtype의 폭과 바이트 순서를 유지합니다. 빅 엔디언 32비트 정수 123은
`0000007B`, 리틀 엔디언 16비트 정수 두 개 `[1,256]`은 `01000001`입니다. object dtype은 지원하지 않습니다.

## COPY로 저장한 숫자 배열 읽기 {#read-copy-array}

[숫자 배열의 일부 축을 읽는 실습](/kr/dbms-v2/files/export/types/#numpy-fields)에서 `A[1]`이 NULL인 네 행을
배열 길이와 함께 대조하세요. [두 파일에 있는 열이 다른 경우](/kr/dbms-v2/files/export/types/#numpy-union)도 확인할 수 있습니다.

이 절의 입력은 `/srv/dfq`의 기본 센서 샘플과 다릅니다. 아래 COPY 예제로 `/srv/export`에 배열 파일을 먼저 만드세요.
[숫자 배열 저장과 복원](/kr/dbms-v2/files/export/formats/npz/#array-export)

```sql
SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

Machbase가 기록한 원소 타입과 선언 상한은 READ가 자동으로 복원합니다.

## 오류와 해결

### 지원하지 않는 옵션 사용

```sql
SELECT *
FROM READ('/srv/dfq/arrays.npz',
 'format=npz',
 'array=main',
 'unknown_option=true');
```

예상 오류: `INVALID_OPTION`. `unknown_option`을 제거하세요. [옵션표](#전체-포맷-옵션)에서 정확한 이름과 대소문자를 확인합니다.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/npz/08.sql)

### 형식 또는 선택 조건 오류

```sql
SELECT *
FROM READ('/srv/dfq/bad.npz',
 'format=npz');
```

예상 오류: `CORRUPT_DATA`. `bad.npz`는 의도적으로 손상된 샘플입니다. 원본을 다시 받거나 정상 실습 파일로 바꿔 조회하세요.

[오류 SQL 다운로드](/assets/dbms-9.0/dfq/npz/09.sql)

## 전체 포맷 옵션

| 옵션 | 기본값 | 허용값과 범위 | 역할 |
|---|---|---|---|
| `array` | 지정하지 않음 | 형식별 규칙 참조 | NPZ member의 마지막 .npy를 제거한 논리 이름 |
| `nan_as_null` | false | true, false | 타입 변환 전에 실제 NaN을 포함한 모든 NaN을 SQL NULL로 읽습니다. |
| `arrays_as_columns` | false | true, false | 길이가 같은 1차원 스칼라 배열을 위치별로 결합합니다. `array=`와 함께 사용할 수 없습니다. COPY로 저장한 숫자 배열 컬럼은 보조 정보를 이용해 복원합니다. |
| `names` | 지정하지 않음 | CSV 인용을 사용하는 쉼표 목록 | 원본 순서대로 출력 컬럼명 지정 |
| `type.*` | 지정하지 않음 | VARCHAR,TEXT,SHORT,INTEGER,LONG,USHORT,UINTEGER,ULONG,FLOAT,DOUBLE,DECIMAL,NUMERIC,DATETIME,TIMESTAMP,JSON,BINARY,VARBINARY,BOOLEAN,DATE,TIME,LOCAL_TIMESTAMP | 열별 SQL 타입. `*` 자리에 열 이름 사용 |
| `filename` | false | true / false | 출처 파일명 컬럼 추가 |
| `union_by_name` | true | true / false | 여러 입력의 컬럼 결합 정책. 형식별 제약 확인 |
| `on_error` | error | error,skip | 복구 가능한 완전한 행의 변환 오류 처리. 손상 전체를 무시하는 기능 아님 |
| `max_uncompressed_bytes` | 1073741824 | 1~9223372036854775807 | 선택 압축 chunk/member의 해제 바이트 상한 |
| `max_spool_bytes` | 4294967296 | 1~9223372036854775807 | 실행 단위 spool 바이트 상한 |
| `parallel` | auto | auto / false (순차 실행) | 실제로 지원하는 값은 아래 조합 규칙 참조 |
| `threads` | 지정하지 않음 | 1~32 | 작업자 수 상한. 형식에 따라 순차 실행 가능 |
| `sources` | 지정하지 않음 | 쉼표 목록. 필요하면 큰따옴표로 인용 | 순서 있는 파일 목록. 위치 인자, `source`와 함께 사용 불가 |

[READ 공통 옵션](/kr/dbms-v2/files/read/read-options/)에서 `mode`, `columns`, `target`, `row`, `field`, `project.*`, `column.*`, `source`, `raw`를 확인합니다.
`parallel` 옵션이 있어도 실제 병렬 실행 여부는 형식과 입력에 따라 다릅니다.
현재 파일에서 가능한 작업은 [`view=capabilities`](/kr/dbms-v2/files/read/inspect/#목적별-탐색)로 확인하세요.

## 우선순위와 허용 조합

- `array=`에는 멤버 이름에서 마지막 `.npy`만 제거한 값을 사용합니다. 대소문자도 맞춥니다.
- 선택한 멤버의 CRC를 확인합니다. 다른 멤버의 손상 여부까지 확인하려면 각각 조회하세요.
- ZIP 자체가 손상된 경우에는 `on_error=skip`으로 해결할 수 없습니다.

[여러 파일](/kr/dbms-v2/files/read/multiple-files/#format-rules)을 읽을 때 URI는 같은 방식으로 하나씩 나열합니다. glob은 일반 경로에서만 사용합니다.
파일마다 선택한 배열의 데이터 타입과 차원이 호환되는지 확인합니다.

## 타입, 구조, 표현의 상세 규칙

### 선택 배열의 행과 컬럼 매핑

| 원본 배열 | `READ()`의 한 행 | 컬럼 |
|---|---|---|
| 0D scalar | 값 하나 | `VALUE` |
| 1D `(N,)` | scalar 하나 | `VALUE` |
| 2D `(N,M)`, `M≥1` | 두 번째 축의 값 | `C1` … `CM` |
| 2D `(N,0)` | 빈 배열 `[]` | `VALUE` JSON |
| 3D 이상 `(N,...)` | 나머지 축 전체의 배열 | `VALUE` JSON |
| structured 0D와 1D | record 하나 | 원본 필드 이름 |
| structured 2D 이상 | 각 필드의 나머지 축 배열 | 필드별 JSON 컬럼 |
| 첫 축의 길이 0 | 행 0개, dtype schema 유지 | 위 규칙에 따른 컬럼 |

### dtype별 SQL 타입

| NumPy dtype | 기본 SQL 타입 | 값 규칙 |
|---|---|---|
| `bool` | INTEGER | false=0, true=1 |
| `i1`, `i2` / `i4` / `i8` | SHORT / INTEGER / LONG | 부호 있는 정수 |
| `u1`, `u2` / `u4` / `u8` | USHORT / UINTEGER / ULONG | 부호 없는 정수 |
| `f4` / `f8` | FLOAT / DOUBLE | IEEE 원값. native에서는 NaN과 ±Infinity 구분 |
| `S` | BINARY | 고정 폭 원본 바이트와 0 padding까지 보존 |
| `U` | VARCHAR 또는 TEXT | UTF-32을 검증해 UTF-8로 전달; 끝의 NUL padding만 제거 |
| `datetime64` | DATETIME | UTC 기준 naive epoch 시각; NaT는 SQL NULL |
| `timedelta64` | LONG | 단위 변환 없는 원 tick; NaT는 SQL NULL |
| nested record, subarray, 고차원 slice | JSON | 원래 중첩 구조를 논리 C 순서로 전달 |

파일 경로를 첫 인자에 바로 쓸 수도 있습니다. 내용으로 형식을 감지하지만 판정이
모호하거나 파일명이 형식을 드러내지 않으면 `format=npy` 또는 `format=npz`를
명시합니다. 형식별 표준 프로파일 `profile=npy.standard@1`,
`profile=npz.standard@1`은 해당 형식만 고정하며 배열의 dtype, shape, NPZ 멤버까지
고정하지는 않습니다.

같은 프로파일로 1D 정수 배열과 2D 실수 배열을 각각 읽을 수 있습니다. NPZ에
여러 배열 중 하나만 읽으려면 프로파일을 사용해도 `array=`로 멤버를 선택합니다.

`FROM '파일명'`과 `DESC '파일명'`도 파일 인식을 시도합니다. 같은 이름의 실제 테이블이나
뷰가 있으면 그 관계를 먼저 해석합니다. SYS 이외 사용자는 서버 디렉터리에 대한
READ 권한이 필요합니다.

### 배열이 행과 컬럼으로 바뀌는 규칙

첫 축이 행입니다. 값은 원본이 Fortran 순서로 저장됐더라도 **논리적 C 순서**로
읽습니다. 저장 byte offset은 dtype, shape, 저장 순서를 사용해 계산합니다.

따라서 `(N,1)`도 scalar `VALUE`가 아니라 **`C1` 컬럼을 가진 객체 행**입니다.
빈 structured dtype은 첫 축의 행 수를 유지하고 `VALUE` JSON `{}`를 반환합니다.
structured 필드 안의 record와 subarray는 JSON으로 보존합니다. padding byte는
컬럼이 아니지만 원문 byte 추출에서는 유지합니다.

### NPZ 안의 배열 선택과 목록

NPZ에 배열이 하나면 자동으로 선택합니다. 둘 이상이면 `array=이름`으로 하나를 선택하거나 `arrays_as_columns=true`로 호환되는 배열을 결합합니다.
이름은 대소문자를 구분하고 ZIP 멤버 이름의 **마지막 `.npy`만 제거**한 것입니다.
따라서 `main`과 `main.npy`는 다른 선택입니다. `.npy`라는 멤버의 빈 논리 이름은
`'array='`로 명시할 수 있습니다.

목록의 같은 내용은 catalog의 `reader.arrays` JSON 배열에도 있습니다. catalog의
`shape`는 문자열이 아닌 JSON 숫자 배열이며 `validation`은 `header_only`입니다.

### NumPy dtype과 SQL 타입

형식은 NPY header의 dtype에서 결정합니다. 값을 표본으로 읽어 숫자나 날짜를
추측하지 않습니다. `mode=inspect,view=columns`로 결과 컬럼의 SQL 타입을 미리
확인할 수 있습니다.

바이트를 담는 SQL 타입은 **BINARY**이며 가변 길이 입력을 받습니다.
`type.컬럼=BINARY`와 `type.컬럼=VARBINARY`는 같은 선언입니다. `S`의 논리
`DATA`와 canonical JSON에서는 원본 바이트를 **base64 문자열**로 표현하고 `_META`의
encoding을 `base64`로 표시합니다. native BINARY와 논리 base64 문자열을 같은
값의 표시 형식으로 혼동하지 마십시오.

엔진의 각 정수 SQL 타입은 NULL 예약값을 가집니다. 예를 들어 `i8`의 최솟값이나
`u8`의 최댓값을 해당 기본 SQL 타입으로 읽으면 명시 오류이며, 더 넓은 타입이
있으면 지정하고 `i8`/`u8` 경계에는 DECIMAL을 쓸 수 있습니다. `i2`의 최솟값을
`INTEGER`로, `u4`의 최댓값을 `ULONG`으로 지정하는 식의 확장도 가능합니다.

FLOAT와 DOUBLE에도 각각 SQL NULL 예약 비트가 있습니다. `f4`의 최대 유한값이
기본 FLOAT의 예약값과 같으면 오류지만, `type.n=DOUBLE`을 지정하면
정확한 DOUBLE 값으로 읽을 수 있습니다. `f8`의 DOUBLE 예약값에는 더 넓은
native 실수 타입이 없으므로 원 bit가 필요하면 `numpy_bytes`를 사용합니다.
NULL 충돌 여부는 원본 dtype이 아니라 **선택한 SQL 출력 타입**을 기준으로
판정합니다.

`S0`과 `U0`은 각각 빈 byte와 빈 문자열이며 SQL NULL과 구분합니다. `U` 안의
끝 padding이 아닌 NUL 문자, 잘못된 UTF-32 코드포인트, native로 표현할 수 없는
값은 조용히 변환하지 않고 오류와 원본 바이트 조회 경로를 제공합니다.
기존 `JSON_EXTRACT_STRING` 함수는 빈 JSON 문자열을 추출하면 SQL NULL로
돌려주는 동작이 있으므로, 원본의 빈 값 여부는 native 컬럼이나 envelope의
`DATA` JSON 값을 직접 확인합니다. 빈 문자열 예제는 인라인 JSON 리터럴 대신
파일에서 읽은 `DATA`를 사용합니다.

### 이름 바꾸기, 중첩 필드, 명시 타입

`names=`는 출력 컬럼 **전체**의 이름을 순서대로 지정하는 CSV 방식 목록입니다.
컬럼 수가 맞아야 하며, 이름에 쉼표가 있으면 CSV 따옴표 규칙으로 값을 감쌉니다.
`filename=true`를 쓰면 끝에 파일명 컬럼이 추가되므로 그 이름도 `names=`에
포함합니다. 원본 이름의 대소문자와 Unicode를 유지합니다. SQL 컬럼으로 사용할 수
없는 원본 이름이나 SQL 식별자 충돌은 이름을 임의로 바꾸지 않고 오류로 알립니다.
`names=` 또는 `project.*=`의 안전한 별칭을 사용합니다.

`type.*`의 이름은 최종 출력 컬럼 이름입니다. `project.x=pose.x`를 사용하면
`type.x=INTEGER`처럼 원본 경로가 아닌 별칭 `x`에 지정합니다. 원 dtype과
subarray shape, byte order, 단위는 metadata에 남습니다. `dateformat`,
`timestampformat`, `encoding`, `header`, `delimiter`, `sample_size`는 바이너리
dtype 해석에 적용하지 않습니다.

`datetime64`는 원 tick과 단위로 UTC 기준 DATETIME을 계산합니다. `Y`/`M`은
달력의 연도와 월로, 다른 고정 단위는 정수 연산으로 변환합니다. 엔진의 시각 범위나
나노초 정밀도로 정확히 표현할 수 없으면 오류입니다. `type.ts=LONG`을 지정하면
변환 전 원 tick을 볼 수 있습니다. `timedelta64`는 변환하지 않은 LONG tick입니다.

`datetime64`와 `timedelta64`의 논리 `DATA`/canonical JSON은 시각 문자열이
아닌 **원 tick JSON 정수**입니다. NaT는 논리 JSON null과 native SQL NULL로
나타납니다. 선택한 scalar가 NaT이면 `_META.validity.fields`에 `reason=NaT`를
기록합니다. 전체 큰 배열의 NaT 위치를 metadata DOM으로 무제한 나열하지 않습니다.
이 정책은 `numpy_source.nat_reporting=selected_scalar_only`에 표시하며,
배열 전체의 dtype, shape, 단위와 원 bit는 별도로 보존합니다.

### 큰 값, 참조, 원본 바이트

일반 native JSON 셀은 실제 canonical 크기가 **32,768 byte 이하**일 때만
전달합니다. 임의의 행 크기 추정 기준으로 그보다 작은 값을 거부하지 않습니다.
`JSON_EXTRACT_STRING`과 `JSON_EXTRACT`의 반환 VARCHAR 한도도 32,768
byte입니다. 예를 들어 아래 고정 입력에서는 추출 문자열이 32,760 byte이고
전체 객체가 정확히 32,768 byte여서 둘 다 반환됩니다. 한도를 넘는 추출
결과는 자르거나 서버를 종료하지 않고 `Buffer size insufficient.` 오류를
반환합니다. 이는 원본 native JSON 셀의 허용 여부와 별개인 **함수 결과** 한도입니다.

큰 배열은 먼저 전체 JSON DOM을 만들지 않고, `_REFS`의 재조회 작업으로
접근합니다. 비유한 FLOAT/DOUBLE은 native SQL에서는 원 IEEE 값이지만 JSON
number로 나타낼 수 없습니다. 이 경우 envelope의 DATA는 SQL NULL,
`_META.selection.status`는 `REFERENCE`이고 `_REFS`에서
`raw_canonical=no`, `raw_numpy=yes`와 실행 가능한 조회 인자를 확인합니다.

`numpy_bytes`는 선택한 값의 **NPY payload 원본 바이트**를 논리적 C 순서로 모아
반환합니다. 각 scalar의 원본 바이트 order를 유지하며 `S`/`U` padding도 그대로입니다.
Fortran 저장 순서에서는 서로 떨어진 위치를 각 원소 offset으로 찾아 모읍니다.
NPZ에서 이는 선택 멤버를 해제한 뒤의 NPY payload byte이며 ZIP 안의 압축
byte나 원본 파일 offset이 아닙니다. `_OFFSET`도 이렇게 반환되는 byte열의 offset입니다.

`raw.representation=canonical_json`은 논리값의 UTF-8 JSON byte를 chunk로
반환합니다. 유한 값의 큰 배열에는 재결합 가능한 JSON을 제공하지만 NaN과 Infinity가
포함된 선택값은 첫 chunk 전에 명시 오류로 중단합니다. 형식을 지정하지 않은
`mode=raw`는 파일 자체의 물리 byte를 읽습니다. NPZ에 적용하면 ZIP 파일 byte입니다.

`_REFS`의 `locator.operations.raw_canonical` 또는 `raw_numpy`에서
`query_args`와 `example_sql`을 얻을 수 있습니다. 같은 값의 재조회에는 원래
source, target, 전역 row, 절대 field path, mapping, source revision guard가
필요합니다. 강한 snapshot을 요청한 경우 재조회 SQL이 같은 source 집합과
선택한 NPZ 배열을 확인하며, 파일이나 해석이 바뀌면 명시 오류를 냅니다.
NPZ 단일 배열 자동 선택은 재조회에 실제 선택 이름을 고정합니다. 여러 NPZ 파일이
서로 다른 단일 배열을 자동 선택한 경우에는 첫 파일 이름을 전체 파일에
강제하지 않고 파일별 선택과 전체 집합 guard를 보존합니다.
단일 NPZ 파일에서도 강한 일관성을 요청한 뒤 원본 파일이 교체되면
재조회는 `SOURCE_CHANGED` 오류를 내며, 임시로 풀어 놓은 멤버를 새
원본인 것처럼 취급하지 않습니다.

첫 SQL의 `replay_sql`을 새 질의로 실행하면 locator가 지정한 원본 바이트를 다시
조회합니다. 직접 표시할 수 없는 긴 설정은 `READ_SQL` 대신 `READ_TOKEN`을 확인합니다.

### 여러 파일, 오류 행, 실행 정책

주로 쓰는 인자는 다음과 같습니다. 각 항목을 별도의 `'name=value'` SQL 문자열로
전달합니다.

첫 위치형 파일 인자를 여러 개 쓰거나 `sources=` 목록과 glob을 사용할 수 있습니다.
같은 형식의 파일들을 요청 순서로 읽습니다. `union_by_name=true`가 기본이며
false면 파일별 컬럼 집합이 달라질 때 오류입니다. `filename=true`는 원본 파일명
컬럼을 끝에 붙입니다. `source.consistency=strong`은 모든 파일의 snapshot을
첫 결과 전 고정합니다. 일반 source 집합은 최대 4096파일, strong 다중 파일은
최대 256파일입니다. 자동 형식 판별에서 NPY와 NPZ가 섞이는 집합은 별도
`READ()`를 사용해 `UNION ALL`합니다.

`on_error=error`가 기본입니다. `on_error=skip`은 **완전한 행의 native 값 변환
실패**만 행 전체를 건너뜁니다. 헤더, dtype, ZIP 구조, CRC, I/O, 메모리, 취소 오류는
skip으로 숨기지 않습니다. 건너뛸 수 있는 오류를 보려면 같은 옵션으로
`mode=inspect,view=rejects`를 별도로 조회합니다.

`parallel=auto`와 `parallel=false`는 현재 순차 실행입니다. `parallel=true`는
지원하지 않는다는 오류를 냅니다. `threads`는 1~32 범위에서 검사하지만
작업자를 실제로 사용했다고 보고하지 않습니다.

### 구조 조회, 한도, 지원 범위

`data`, `list`, `schema`, `inspect`, `elements`, `nodes`, `raw`를 사용합니다.
`row=`는 원래 첫 축의 0 기반 행을 고르며 `target=rows`를 함께 지정합니다.
`field=`는 그 부모 논리값 안의 경로입니다. 예를 들어 고차원 slice의 자식 배열을
보고 싶으면 `mode=elements`와 명시 `row`, `field`를 씁니다. NPY/NPZ에는
JSON document target을 추가하지 않으며, 선택 배열의 `rows`가 기본 대상입니다.

NPZ는 stored, deflate, ZIP64 멤버를 읽습니다. object/pickle(중첩 포함), complex,
float16과 float128, 의미 없는 단독 void dtype, 암호화 ZIP, 중복 논리 멤버,
다중 disk ZIP, 지원하지 않는 압축 method는 읽기 오류 또는 미지원 형식 오류로
알립니다. 외부 `.npy.gz`, `.npy.zst`, `.npz.gz`, `.npz.zst` wrapping은 이 형식에
적용하지 않습니다. NPZ 내부 deflate와 구분합니다.

<a id="dfe--copy"></a>

## 내보낸 파일 다시 읽기

[반출 실습](/kr/dbms-v2/files/export/formats/npz/)에서 `/srv/export/out.npz`를 생성한 뒤 실행합니다. 기댓값은 전체 4행, 유효값 3건, 합계 30, 평균 10입니다.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

[COPY → NPZ](/kr/dbms-v2/files/export/formats/npz/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/)

## 관련 문서

- [구조와 컬럼 확인](/kr/dbms-v2/files/read/inspect/)
- [구조화된 값과 원문 추출](/kr/dbms-v2/files/read/extract/)
- [권한과 운영](/kr/dbms-v2/files/read/operations/)
