---
type: dbms-v2
title: 파일 반출 · 데이터 타입과 NULL 처리
weight: 50
toc: true
original: /kr/dbms/dfe/types/
---

{{< dbms_since "v9.0.0" >}}

NULL이 있는 컬럼과 DECIMAL 정밀도를 보존하려면 Parquet을 사용하세요. 텍스트로 교환할 때는 NULL 표기, 시간대, 바이너리 인코딩을 먼저 정합니다.

UTF-8 텍스트의 줄 끝은 LF입니다. DECIMAL은 고정소수점, DATETIME은 소수점 아래 9자리의 UTC ISO 시각, 바이너리는 소문자 16진수로 씁니다. 잘못된
UTF-8이나 비유한 실수는 저장 전에 오류가 발생합니다.

## CSV / TSV

SQL NULL은 인용하지 않습니다. `"NULL"`은 문자열 NULL, `""`은 빈 문자열입니다. 인용된 필드 안의 큰따옴표는 두 번 씁니다. 예제를 다시 읽을 때
header와 null_values를 지정합니다.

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
배열 하나가 한 컬럼에 들어갑니다. 같은 행에 ID 같은 스칼라와 여러 배열을 함께 저장할 수 있습니다.

| 원소 종류 | 지원 타입 |
|---|---|
| 부호 있는 정수 | SHORT, INTEGER, LONG |
| 부호 없는 정수 | USHORT, UINTEGER, ULONG |
| 실수 | FLOAT, DOUBLE |

`DECIMAL` 배열은 저장할 수 없습니다. 스칼라 DECIMAL은 기존 포맷별 규칙을 따릅니다.
[BINARY](#scalar-null)는 바이트 단위로 저장합니다.

**저장할 데이터 선택**

한 행의 배열 전체를 저장하려면 `SELECT id, a`를 사용합니다. 개별 측정값을 별도 열로 저장하려면 `SELECT id, a[0], a[1], a[2]`처럼 원소를 선택합니다.

### 센서 배열을 HDF5로 저장하기 {#sensor-example}

`DOUBLE[3]`의 3은 행마다 저장할 수 있는 최대 원소 수입니다. 다음 예제는 DB 서버에 쓰기 가능한 `/srv/export` 디렉터리, 새 파일 이름과 사용하지 않는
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

첫 행은 NULL 원소까지 세어 길이가 3입니다. 빈 배열은 길이가 0이고 배열 자체가 NULL이면 길이도 NULL입니다. 마지막 행은 두 원소만 저장합니다.

다른 [출력 포맷](/kr/dbms-v2/files/export/formats/#array-formats)을 더 시험하려면 테이블을 유지하세요. 실습을 마친 뒤 다음 문장으로 정리합니다.

```sql
DROP TABLE DOC_SENSOR;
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
