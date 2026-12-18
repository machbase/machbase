---
type: dbms-v2
title: NPY 파일 저장
weight: 60
toc: true
original: /kr/dbms/dfe/formats/npy/
description: SQL 행을 구조화 NumPy 배열의 레코드로 옮기고 NULL을 표현한 NaN을 복원합니다.
nextstep: files/read/formats/npy
---

{{< dbms_since "v9.0.0" >}}

한 번에 한 배열을 읽는 NumPy 코드에 전달할 때 적합합니다. 결과 한 행이 구조화 배열의 레코드 한 개가 되며, little-endian과 C 순서를 사용합니다. 독립 배열을 컬럼마다 저장하려면 [NPZ](/kr/dbms-v2/files/export/formats/npz/)를 사용하세요.

| 시작에 필요한 것 | 저장한 파일 |
|---|---|
| 스칼라 측정값 · [`mixed.csv` 준비](/kr/dbms-v2/files/export/getting-started/#prepare-export) | `out.npy` |
| [숫자 배열](#array-export) · [`DOC_SENSOR` 생성·입력](/kr/dbms-v2/files/export/types/#sensor-example) | `sensor.npy` |

전체 형식의 [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)을 실행했다면 `out.npy`가 이미 있습니다.
파일이 있으면 COPY를 반복하지 말고 [재조회](#dfq로-재조회하기)부터 확인하세요.

## mixed.csv 내보내기

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.npy'
FORMAT NPY;
```

```text
shape (4,)
(id, v): (1, 10.), (2, NaN), (3, 20.), (4, 0.)
```

입력이 0행인 경우의 파일 구조 · shape (0,)

## DFQ로 재조회하기

파일의 `shape (4,)`는 레코드 네 건입니다. `v`의 두 번째 원소가 NaN이므로 NULL로 해석한 후 LONG으로 되돌립니다.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL 한 건을 제외한 10, 20, 0의 평균은 10입니다. [원본 집계](/kr/dbms-v2/files/export/getting-started/#mixedcsv-확인하기)와 대조합니다.

이 예제의 `v`는 NULL이 있어 `float64`로 저장됩니다. `nan_as_null=true`로 NULL을 복원합니다. 실제 NaN도 결측값이 되므로 주의하세요. NULL이 있는 문자열은
[Parquet](/kr/dbms-v2/files/export/formats/parquet/)을 사용합니다.

pickle 없이 필드 이름으로 읽습니다. 고정 폭 Unicode는 가장 긴 값에 맞춰 각 행의 공간을 확보합니다. 바이너리 길이는 모두 같아야 합니다.

## /srv/export에서 Python으로 확인하기

`rows["v"]`로 같은 이름의 필드만 선택합니다. 두 번째 원소는 부동소수점 NaN, 네 번째는 0입니다.
[검증 패키지 설치](/kr/dbms-v2/files/export/formats/#8개-파일-확인하기) 후 출력 파일이 있는 디렉터리에서 실행하세요.

```python
import numpy as np
rows = np.load('out.npy', allow_pickle=False)
values = rows['v'].tolist()
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)에서 `CREATE LOG TABLE DOC_SENSOR`와 네 건의 INSERT까지만 실행하세요.
단일 형식으로 확인하려면 아래의 COPY와 SELECT를 차례로 실행합니다.
[배열 전체 실습](/kr/dbms-v2/files/export/#array-lab)의 10번 SQL로 파일을 이미 생성했다면 **SELECT만** 실행합니다.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.npy' FORMAT NPY;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npy', 'format=npy')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

구조화 배열에서 가장 긴 행에 맞춰 빈 자리를 채웁니다. 길이 필드가 -1이면 NULL, 0이면 빈 배열입니다. 실제 길이만큼 읽고 유효 비트로 원소 NULL을 복원합니다. 배열당
3개 필드를 사용하며 스칼라를 포함해 최대 4,096개입니다.

Machbase가 기록한 원소 타입과 선언 상한은 READ가 자동으로 복원합니다.
[선택한 위치만 읽을 때의 결과](/kr/dbms-v2/files/export/types/#numpy-fields)에서 원소가 NULL인 경우와 길이가 짧은 경우를 구분하세요.

파일이 있는 디렉터리에서 실행합니다.

```python
import numpy as np

data = np.load("sensor.npy", allow_pickle=False)
print(data.dtype.names)
print(data["__machbase_arrays0_v1_1_3"].tolist())
```

보조 이름은 예제의 컬럼 순서와 상한을 기준으로 합니다. [전체 복원 코드](/assets/dbms-9.0/dfe/python/verify_arrays.py)에서 유효 비트 처리도
확인할 수 있습니다.

[NPY 입력 옵션](/kr/dbms-v2/files/read/formats/npy/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
