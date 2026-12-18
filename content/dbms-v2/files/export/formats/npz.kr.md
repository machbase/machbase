---
type: dbms-v2
title: NPZ 파일 저장
weight: 70
toc: true
original: /kr/dbms/dfe/formats/npz/
description: 컬럼마다 배열 하나를 저장하고 같은 위치의 원소를 다시 SQL 한 행으로 연결합니다.
nextstep: files/read/formats/npz
---

{{< dbms_since "v9.0.0" >}}

하나의 ZIP 안에 각 열을 NPY 멤버로 압축해 보관합니다. 압축 방식은 DEFLATE입니다. 원래 열 순서보다 이름으로 접근하는 NumPy 코드에 맞습니다.

| 시작에 필요한 것 | 저장한 파일 |
|---|---|
| 스칼라 측정값 · [`mixed.csv` 준비](/kr/dbms-v2/files/export/getting-started/#prepare-export) | `out.npz` |
| [숫자 배열](#array-export) · [`DOC_SENSOR` 생성·입력](/kr/dbms-v2/files/export/types/#sensor-example) | `sensor.npz` |

전체 형식의 [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)을 실행했다면 `out.npz`가 이미 있습니다.
파일이 있으면 COPY를 반복하지 말고 [재조회](#dfq로-재조회하기)부터 확인하세요.

## mixed.csv 내보내기

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.npz'
FORMAT NPZ;
```

```text
id.npy   [1, 2, 3, 4]
v.npy    [10., NaN, 20., 0.]
```

입력이 0행인 경우의 파일 구조 · 빈 배열

## DFQ로 재조회하기

`id.npy`와 `v.npy`의 두 번째 원소가 한 행을 이룹니다. `arrays_as_columns=true`로 묶고 `nan_as_null=true`로 수치 결측을 복원합니다.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL 한 건을 제외한 10, 20, 0의 평균은 10입니다. [원본 집계](/kr/dbms-v2/files/export/getting-started/#mixedcsv-확인하기)와 대조합니다.

이 예제의 `v`는 NULL이 있어 `float64`로 저장됩니다. `nan_as_null=true`로 NULL을 복원합니다. 실제 NaN도 결측값이 되므로 주의하세요. NULL이 있는 문자열은
[Parquet](/kr/dbms-v2/files/export/formats/parquet/)을 사용합니다.

일반 NPZ 파일에서 `arrays_as_columns=true`는 길이가 같은 1차원 스칼라 배열을 열로 결합합니다. `array=`와 함께 지정하면 오류입니다. id만 읽으려면
다음 SQL을 실행합니다. 별칭에 경로 구분자를 넣지 마세요.

```sql
SELECT * FROM READ('/srv/export/out.npz', 'format=npz', 'array=id');
```

## /srv/export에서 Python으로 확인하기

Python에서는 `arrays["v"]`로 한 열을 선택합니다. 모든 멤버를 한 행으로 묶는 SQL 예제와 비교하세요.
[검증 패키지 설치](/kr/dbms-v2/files/export/formats/#8개-파일-확인하기) 후 출력 파일이 있는 디렉터리에서 실행하세요.

```python
import numpy as np
with np.load('out.npz', allow_pickle=False) as arrays:
    values = arrays['v'].tolist()
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)에서 `CREATE LOG TABLE DOC_SENSOR`와 네 건의 INSERT까지만 실행하세요.
단일 형식으로 확인하려면 아래의 COPY와 SELECT를 차례로 실행합니다.
[배열 전체 실습](/kr/dbms-v2/files/export/#array-lab)의 10번 SQL로 파일을 이미 생성했다면 **SELECT만** 실행합니다.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

배열마다 값, 시작 위치, 유효 비트, JSON 스키마의 4개 멤버를 함께 보관합니다. 스칼라를 포함해 최대 4,096개입니다. 0부터 세는 행 i의 값은
`values[offsets[i]:offsets[i+1]]`입니다. `i + offsets[i]` 비트는 배열, 다음 비트부터는 각 원소의 유효 여부입니다.

Machbase가 기록한 원소 타입과 선언 상한은 READ가 자동으로 복원합니다.
[선택한 위치만 읽을 때의 결과](/kr/dbms-v2/files/export/types/#numpy-fields)에서 원소가 NULL인 경우와 길이가 짧은 경우를 구분하세요.

파일이 있는 디렉터리에서 실행합니다.

```python
import numpy as np

with np.load("sensor.npz", allow_pickle=False) as data:
    print(data.files)
    print(data["__machbase_arrays0_v1_1_3_offsets"].tolist())
```

보조 이름은 예제의 컬럼 순서와 상한을 기준으로 합니다. [전체 복원 코드](/assets/dbms-9.0/dfe/python/verify_arrays.py)에서 유효 비트 처리도
확인할 수 있습니다.

[NPZ 입력 옵션](/kr/dbms-v2/files/read/formats/npz/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
