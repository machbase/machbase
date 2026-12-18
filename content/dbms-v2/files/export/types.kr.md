---
type: dbms-v2
title: 파일의 타입·NULL·배열 보존
weight: 50
toc: true
original: /kr/dbms/dfe/types/
description: 데이터 타입에 맞는 형식을 고르고 NULL, 정밀도, 원소 순서와 날짜의 의미가 유지되는지 확인합니다.
nextstep: files/export/formats
---

{{< dbms_since "v9.0.0" >}}

값을 내보낸 뒤에는 원래 행 수와 컬럼 이름 외에도 아래 조건을 대조하세요.
텍스트와 숫자가 섞인 파일을 공유할 때는 결과를 읽을 도구의 자동 형 변환 규칙도 확인합니다.

| 지키려는 정보 | 읽고 쓸 때의 기준 |
|---|---|
| SQL NULL과 문자 `NULL` | CSV에서 인용 여부와 `null_values=NULL` 확인 |
| DECIMAL 정밀도와 스케일 | [Parquet](/kr/dbms-v2/files/export/formats/parquet/) 사용 |
| 숫자 0과 결측 | [스칼라 NULL과 NaN](#scalar-null) 비교 |
| 배열 전체, 빈 배열과 NULL 원소 | [숫자 배열 예제](#numeric-arrays)에서 구조와 길이 확인 |
| 외부 도구에서 쓰는 개별 축 값 | [HDF5의 축별 컬럼](#hdf5-array) 사용 |
| 시각의 소수 초와 지역 시계값 | [날짜·시각 저장 타입](#file90) 확인 |

UTF-8 텍스트의 줄 끝은 LF입니다. DECIMAL은 고정소수점, DATETIME은 소수점 아래 9자리의 UTC ISO 시각, 바이너리는 소문자 16진수로 씁니다. 잘못된
UTF-8이나 비유한 실수는 저장 전에 오류가 발생합니다.

## CSV / TSV

다음은 `header=true`, `null_values=NULL`을 지정하고 `allow_quoted_nulls`를 기본값으로 둘 때의 구분입니다.

| 파일의 한 필드 | 읽은 값 |
|---|---|
| `NULL` | SQL NULL |
| `"NULL"` | 길이 4인 문자열 |
| `""` | 길이 0인 문자열 |
| `0` | 숫자 타입으로 읽을 때 0 |

인용된 필드 안의 큰따옴표는 두 번 씁니다. [빈 값 보존과 NULL 변환](/kr/dbms-v2/files/read/formats/csv/#empty-load)을 비교하세요.

## JSON / JSONL

SQL NULL은 JSON null입니다. DECIMAL, DATETIME, 바이너리는 JSON 문자열이 됩니다. 키가 컬럼 하나를 식별하도록 서로 다른 별칭을 사용하세요.

## NPY, NPZ, HDF5 스칼라의 결측값과 정밀도 {#scalar-null}

[mixed.csv](/kr/dbms-v2/files/export/getting-started/) · v에 NULL이 있어 float64로 승격됩니다. nan_as_null=true로 NULL을 복원합니다. 실제 NaN도 결측값이 되므로 주의하세요. NULL이 있는 문자열은 Parquet을 사용합니다.

| SQL 타입 | 저장 규칙 |
| --- | --- |
| 정수 | NULL이 없으면 폭과 부호를 유지합니다. NULL이 있으면 모든 정상 값을 float64로 정확히 표현할 수 있어야 합니다. |
| FLOAT, DOUBLE | 폭을 유지합니다. 실제 NaN과 SQL NULL이 함께 있으면 거부합니다. |
| DATETIME | NumPy → `datetime64[ns]`, NaT / HDF5 → UTC epoch INT64 ns, `units`, `_FillValue` |
| VARCHAR, TEXT, DECIMAL | NumPy는 고정 폭 Unicode, HDF5는 가변 길이 UTF-8입니다. DECIMAL은 고정소수점 문자열입니다. NULL은 거부합니다. |
| BINARY | NumPy는 동일 길이, HDF5는 가변 길이 바이트 배열입니다. NULL은 거부합니다. |

NULL과 함께 저장할 때 `9007199254740993`은 정확히 변환할 수 없어 실패하고 `9007199254740994`는 성공합니다. 마지막 행에서 첫 NULL이
나와도 앞선 값까지 검사합니다. 행을 제외해도 되는 경우에만 WHERE v IS NOT NULL로 필터링합니다.

[READ](/kr/dbms-v2/files/read/read-options/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [DFQ와 DFE를 이용한 파일 변환](/kr/dbms-v2/files/export/conversion/)

## 숫자 배열 저장과 복원 {#numeric-arrays}

Machbase 9.0 Standard Edition에서는 센서 파형처럼 한 행에 여러 측정값이 있는 숫자 배열을 `COPY`로 저장하고 `READ`로 다시 읽을 수 있습니다.
배열 하나가 한 컬럼에 들어갑니다. 한 행에 ID 같은 스칼라 값과 여러 배열을 함께 저장할 수 있습니다.

| 원소 종류 | 지원 타입 |
|---|---|
| 부호 있는 정수 | SHORT, INTEGER, LONG |
| 부호 없는 정수 | USHORT, UINTEGER, ULONG |
| 실수 | FLOAT, DOUBLE |

`DECIMAL` 배열은 저장할 수 없습니다. 스칼라 DECIMAL은 기존 포맷별 규칙을 따릅니다.
[BINARY](#scalar-null)는 바이트 단위로 저장합니다.

**저장할 데이터 선택**

한 행의 배열 전체를 저장하려면 `SELECT id, a`를 사용합니다. 개별 측정값을 별도 열로 저장하려면 `SELECT id, a[0], a[1], a[2]`처럼 원소를 선택합니다.

<figure class="v2-figure">
<figcaption>NULL 원소, 빈 배열, 배열 전체의 NULL 구분</figcaption>
<div class="flow-frame">
<svg role="img" aria-label="첫 행은 원소 세 개 중 가운데가 NULL입니다. 나머지는 빈 배열, 배열 전체가 NULL인 경우, 원소가 두 개인 배열입니다." viewBox="0 0 760 246" xmlns="http://www.w3.org/2000/svg">
<title>센서 배열의 길이와 결측 구분</title>
<text x="71" y="30" class="flow-label">ID</text>
<text x="201" y="30" class="flow-label">A[0]</text><text x="319" y="30" class="flow-label">A[1]</text><text x="437" y="30" class="flow-label">A[2]</text>
<text x="616" y="30" class="flow-label">ARRAY_LENGTH(A)</text>
<g fill="var(--tint)"><rect x="148" y="46" width="106" height="34" rx="7"/><rect x="384" y="46" width="106" height="34" rx="7"/><rect x="148" y="184" width="106" height="34" rx="7"/><rect x="266" y="184" width="106" height="34" rx="7"/></g>
<rect x="266" y="46" width="106" height="34" rx="7" fill="var(--sand)"/>
<rect x="148" y="92" width="342" height="34" rx="7" fill="var(--wash)" stroke="var(--line)"/>
<rect x="148" y="138" width="342" height="34" rx="7" fill="var(--sand)"/>
<rect x="384" y="184" width="106" height="34" rx="7" fill="var(--wash)" stroke="var(--line)" stroke-dasharray="4 4"/>
<text x="71" y="69">1</text><text x="71" y="115">2</text><text x="71" y="161">3</text><text x="71" y="207">4</text>
<text x="201" y="69">1</text><text x="319" y="69">NULL</text><text x="437" y="69">3</text>
<text x="319" y="115">[] · 원소 없음</text><text x="319" y="161">NULL · 배열 값 없음</text>
<text x="201" y="207">1</text><text x="319" y="207">2</text><text x="437" y="207" class="flow-detail">위치 없음</text>
<text x="616" y="69">3</text><text x="616" y="115">0</text><text x="616" y="161">NULL</text><text x="616" y="207">2</text>
</svg>
</div>
<div class="flow-compact">
<div><strong>ID 1 · 길이 3</strong><br>[1, NULL, 3]은 NULL도 자리를 차지합니다.</div>
<div><strong>ID 2 · 길이 0</strong><br>[]는 원소가 없는 배열입니다.</div>
<div><strong>ID 3 · 길이 NULL</strong><br>배열 자체가 NULL입니다.</div>
<div><strong>ID 4 · 길이 2</strong><br>[1, 2]에는 세 번째 자리가 없습니다.</div>
</div>
<p>특정 열만으로는 배열의 상태를 판별하기 어렵습니다. 원소의 NULL과 위치가 없는 경우를 구분하려면 배열과 실제 길이를 함께 읽습니다.</p>
</figure>

### 센서 배열을 HDF5로 저장하기 {#sensor-example}

`DOUBLE[3]`의 3은 행마다 저장할 수 있는 최대 원소 수입니다.
[형식별 배열 예제](/kr/dbms-v2/files/export/formats/#array-formats)의 입력 테이블만 필요하다면 아래에서 CREATE 한 문장과 INSERT 네 문장까지만 실행합니다.
이미 `10-array-export.sql`을 실행했다면 테이블은 정리됐고 각 파일은 남아 있으므로 `11-array-read.sql`로 확인합니다.

다음 예제는 DB 서버에 쓰기 가능한 `/srv/export` 디렉터리, 새 파일 이름과 사용하지 않는
테이블 이름을 사용합니다.

```sql
CREATE LOG TABLE DOC_SENSOR (id INTEGER, a DOUBLE[3]);
INSERT INTO DOC_SENSOR VALUES (1, [1, NULL, 3]);
INSERT INTO DOC_SENSOR VALUES (2, []);
INSERT INTO DOC_SENSOR VALUES (3, NULL);
INSERT INTO DOC_SENSOR VALUES (4, [1, 2]);

COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.h5' FORMAT HDF5;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.h5', 'format=hdf5',
    'group=/')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

`ARRAY_LENGTH`는 배열의 실제 위치 수를 셉니다. 첫 행은 NULL 원소까지 세어 길이가 3입니다. 빈 배열은 길이가 0이고 배열 자체가 NULL이면 길이도 NULL입니다. 마지막 행은 두 원소만 저장합니다.

다른 [출력 포맷](/kr/dbms-v2/files/export/formats/#array-formats)을 더 시험하려면 테이블을 유지하세요. 실습을 마친 뒤 다음 문장으로 정리합니다.

```sql
DROP TABLE DOC_SENSOR;
```

### NPY·NPZ에서 일부 축만 읽을 때 {#numpy-fields}

두 번째 축의 측정값이 없는 이유를 알려면 배열 전체와 길이를 함께 봅니다.
[입력과 반출, 조회, 정리 SQL](/assets/dbms-v2/array-fields.sql)에서 새 실습 테이블 `V2_AXES`와 출력 경로를 확인하세요.
이 예제는 앞의 `DOC_SENSOR`와 **입력 순서와 길이가 다릅니다**.
서버에서 쓸 수 있고 다시 읽을 수 있는 전용 디렉터리를 준비합니다.
`axes.npy`와 `axes.npz`가 없는지 확인하고, 두 파일을 결합하는 단계까지 실행할 때는
`more.npy`와 `more.npz`도 새 이름을 사용하세요.

```sql
CREATE LOG TABLE V2_AXES (id INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES VALUES (1, [1, NULL, 3, 4]);
INSERT INTO V2_AXES VALUES (2, NULL);
INSERT INTO V2_AXES VALUES (3, [5]);
INSERT INTO V2_AXES VALUES (4, []);
EXEC TABLE_FLUSH(V2_AXES);

COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npy' FORMAT NPY;
COPY (SELECT id, a FROM V2_AXES ORDER BY id)
TO FILE '/srv/export/axes.npz' FORMAT NPZ;
```

#### 배열과 길이를 함께 확인

```sql
SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npy', 'format=npy')
ORDER BY id;
```

| ID | A | 길이 | A[0] | A[1] | A[3] |
|---:|---|---:|---:|---:|---:|
| 1 | `[1, NULL, 3, 4]` | 4 | 1 | NULL | 4 |
| 2 | NULL | NULL | NULL | NULL | NULL |
| 3 | `[5]` | 1 | 5 | NULL | NULL |
| 4 | `[]` | 0 | NULL | NULL | NULL |

`A[1]`만 보면 네 행이 모두 NULL입니다. 1번은 **두 번째 자리가 있으나 값이 없고**,
2번은 배열 자체가 NULL입니다. 3번은 실제 길이가 1이므로 두 번째 자리가 없습니다.
4번은 배열이 있지만 길이가 0입니다. 파일에 자리를 맞추려고 저장한 여분의 바이트를
측정값 0으로 해석하지 마세요.

#### 필요한 축만 결과 열로 받기

아래 NPY 예제의 `x`, `y`, `w`는 각각 0, 1, 3번 원소입니다. 2번은 선택하지 않습니다.

```sql
SELECT id, x, y, w
FROM READ('/srv/export/axes.npy', 'format=npy',
          'project.id=id', 'project.x=a[0]', 'project.y=a[1]', 'project.w=a[3]',
          'type.x=DOUBLE', 'type.y=DOUBLE', 'type.w=DOUBLE')
ORDER BY id;
```

첫 행은 `(1, 1, NULL, 4)`, 세 번째 행은 `(3, 5, NULL, NULL)`입니다.
한 위치의 NULL과 길이 부족을 구별해야 한다면 배열을 통째로 읽는 첫 번째 조회를 사용하세요.

#### NPZ의 여러 배열을 열로 결합

```sql
SELECT id, a, ARRAY_LENGTH(a) AS len, a[0], a[1], a[3]
FROM READ('/srv/export/axes.npz', 'format=npz', 'arrays_as_columns=true')
ORDER BY id;

SELECT COUNT(*) AS named_rows
FROM READ('/srv/export/axes.npz', 'format=npz',
          'arrays_as_columns=true', 'filename=true')
WHERE filename IS NOT NULL;
```

첫 번째 결과는 위 NPY 표와 같습니다. 마지막 조회의 4는 파일 이름이 있는 **행 수**입니다.
파일은 하나입니다.

#### 추가 열이 있는 두 번째 파일 결합 {#numpy-union}

새 측정에는 설비 구역을 뜻하는 `k` 열을 추가했습니다. NPY끼리, NPZ끼리 같은 형식의 두 파일을
읽습니다. 기본값 `union_by_name=true`를 사용하고 공통 열의 타입과 배열 선언이 서로 같아야 합니다.
배열은 파일마다 `DOUBLE[4]`로 선언하지만 실제 값의 길이는 행마다 달라도 됩니다.

```sql
CREATE LOG TABLE V2_AXES_EXTRA (id INTEGER, k INTEGER, a DOUBLE[4]);
INSERT INTO V2_AXES_EXTRA VALUES (5, 20, [3]);
EXEC TABLE_FLUSH(V2_AXES_EXTRA);

COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npy' FORMAT NPY;
COPY (SELECT id, k, a FROM V2_AXES_EXTRA)
TO FILE '/srv/export/more.npz' FORMAT NPZ;

SELECT id, k, a
FROM READ('/srv/export/axes.npy', '/srv/export/more.npy', 'format=npy')
ORDER BY id;
SELECT id, k, a
FROM READ('/srv/export/axes.npz', '/srv/export/more.npz',
          'format=npz', 'arrays_as_columns=true')
ORDER BY id;
```

| ID | k | a |
|---:|---:|---|
| 1 | NULL | `[1, NULL, 3, 4]` |
| 2 | NULL | NULL |
| 3 | NULL | `[5]` |
| 4 | NULL | `[]` |
| 5 | 20 | `[3]` |

두 쿼리의 결과는 같습니다. 처음 네 행은 원본에 `k` 열이 없어서 NULL입니다.
5번의 `k`만 20입니다. `union_by_name=false`이면 열 수나 순서가 다른 입력이 거부될 수 있습니다.
여러 파일을 대조할 때는 공통 키와 `filename`을 같이 확인하세요.

#### 정리

실습을 마치면 직접 만든 테이블만 삭제합니다. 두 번째 파일 실습을 생략했다면 첫 번째 삭제문도 건너뜁니다.
다시 실습하려면 출력 파일 이름도 바꿉니다.

```sql
DROP TABLE V2_AXES_EXTRA;
DROP TABLE V2_AXES;
```

### HDF5에 배열 원소를 열로 나누어 저장하기 {#hdf5-array}

세 축의 측정값을 따로 저장하려면 `A[0]`처럼 배열 이름 뒤에 0부터 시작하는 원소 번호를 씁니다.
행을 구분할 수 있도록 `ID`도 함께 저장합니다. 사용하지 않는 테이블 이름과 서버에서 쓰기 가능한 새 파일 경로를 지정하세요.

```sql
CREATE LOG TABLE DOC_AXES (ID INTEGER, A DOUBLE[3]);
INSERT INTO DOC_AXES VALUES (1, [1,10,100]);
INSERT INTO DOC_AXES VALUES (2, [2,20,200]);
INSERT INTO DOC_AXES VALUES (3, [3,30,300]);

COPY (
    SELECT ID, A[0], A[1], A[2]
    FROM DOC_AXES
)
TO FILE '/tmp/doc_axes.h5' FORMAT HDF5;
```

파일에는 `ID`와 세 개의 DOUBLE 열이 생깁니다. 별칭을 생략했으므로 `A[0]`이 그대로 열 이름이 됩니다.
다시 읽을 때는 `"A[0]"`처럼 열 이름 전체를 큰따옴표로 감쌉니다.

```sql
SELECT ID, "A[0]", "A[1]", "A[2]"
FROM READ('/tmp/doc_axes.h5', 'format=hdf5', 'group=/')
ORDER BY ID;

DROP TABLE DOC_AXES;
```

| ID | `A[0]` | `A[1]` | `A[2]` |
|---:|---:|---:|---:|
| 1 | 1 | 10 | 100 |
| 2 | 2 | 20 | 200 |
| 3 | 3 | 30 | 300 |

이 방법은 선택한 원소의 값을 보존합니다. 원래 배열의 구조와 길이는 파일에 남지 않습니다.
예를 들어 원소가 두 개인 행에서 `A[2]`는 NULL이 됩니다. 행마다 길이가 다르면 내보낼 위치를 먼저 확인하세요.

## 파일에서 타입 유지하기 {#file90}

{{< dbms_since "v9.0.0" >}}

| SQL | CSV, TSV, JSON, JSONL | Parquet | NPY, NPZ | HDF5 |
|---|---|---|---|---|
| BOOLEAN | true / false | bool | bool | enum |
| DATE | YYYY-MM-DD | date32 | datetime64[D] | ISO |
| TIME | HH:mm:ss.fffffffff | time64[ns] | timedelta64[ns] | ISO |
| TIMESTAMP WITHOUT TIME ZONE | YYYY-MM-DD HH:mm:ss.fffffffff | ISO + metadata | Unicode | ISO + metadata |

다음은 Standard Edition에서 Parquet으로 저장한 뒤 다시 읽는 예입니다. 서버에서 쓰기 가능한 새 경로를 사용하세요. 두 문장에서 같은 경로를 지정합니다.

```sql
COPY (SELECT TRUE AS enabled, DATE '2024-02-29' AS work_day,
             TIME '09:30:00.123456789' AS starts_at,
             CAST('2024-02-29 09:30:00' AS TIMESTAMP WITHOUT TIME ZONE) AS booked)
TO FILE '/tmp/doc90_schedule.parquet' FORMAT PARQUET;
SELECT * FROM READ('file:///tmp/doc90_schedule.parquet');
```

조회 결과는 `true`, `2024-02-29`, `09:30:00.123456789`, `2024-02-29 09:30:00.000000000`입니다. 예약 일시에 시차가 붙지
않습니다. NULL이 있는 BOOLEAN은 NumPy와 HDF5에서 0, 1, NaN으로 저장합니다.
