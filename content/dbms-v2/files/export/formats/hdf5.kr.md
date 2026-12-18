---
type: dbms-v2
title: HDF5 파일 저장
weight: 80
toc: true
original: /kr/dbms/dfe/formats/hdf5/
description: 열별 데이터셋으로 저장한 측정값을 전체 그룹 또는 특정 데이터셋만 지정해 다시 읽습니다.
nextstep: files/read/formats/hdf5
---

{{< dbms_since "v9.0.0" >}}

여러 측정 열을 HDF5에서 이름별로 접근할 때 적합합니다. `COPY`는 루트 그룹 아래에 같은 행 차원을 공유하는 데이터셋을 만들고, 압축하지 않은 청크 단위로 저장합니다.

| 시작에 필요한 것 | 저장한 파일 |
|---|---|
| 스칼라 측정값 · [`mixed.csv` 준비](/kr/dbms-v2/files/export/getting-started/#prepare-export) | `out.h5` |
| [숫자 배열](#array-export) · [`DOC_SENSOR` 생성·입력](/kr/dbms-v2/files/export/types/#sensor-example) | `sensor.h5` |

전체 형식의 [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)을 실행했다면 `out.h5`가 이미 있습니다.
파일이 있으면 COPY를 반복하지 말고 [재조회](#dfq로-재조회하기)부터 확인하세요.

## mixed.csv 내보내기

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.h5'
FORMAT HDF5;
```

```text
/row_0    (dimension scale)
/id       [1, 2, 3, 4]
/v        [10., NaN, 20., 0.]
```

입력이 0행인 경우의 파일 구조 · 빈 데이터셋

## DFQ로 재조회하기

`/row_0`은 행 차원을 표현합니다. 전체 결과는 `group=/`, 측정값 한 열은 `dataset=/v`를 지정하여 확인합니다.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL 한 건을 제외한 10, 20, 0의 평균은 10입니다. [원본 집계](/kr/dbms-v2/files/export/getting-started/#mixedcsv-확인하기)와 대조합니다.

이 예제의 `v`는 NULL이 있어 `float64`로 저장됩니다. `nan_as_null=true`로 NULL을 복원합니다. 실제 NaN도 결측값이 되므로 주의하세요. NULL이 있는 문자열은
[Parquet](/kr/dbms-v2/files/export/formats/parquet/)을 사용합니다.

HDF5 지원이 필요합니다. 그룹 조회는 데이터셋 이름순이므로 원하는 순서대로 SELECT에 컬럼을 나열합니다. v만 읽으려면 `group=/` 대신 `dataset=/v`를
사용합니다. 이름에 슬래시를 넣지 마세요.

```sql
SELECT COUNT(v) FROM READ('/srv/export/out.h5', 'format=hdf5',
    'dataset=/v', 'names=v', 'nan_as_null=true');
```

## /srv/export에서 Python으로 확인하기

h5py에서는 파일의 루트에서 `v` 데이터셋만 선택합니다. NaN이 저장된 위치와 원본의 NULL 위치가 같은지 확인하세요.
[검증 패키지 설치](/kr/dbms-v2/files/export/formats/#8개-파일-확인하기) 후 출력 파일이 있는 디렉터리에서 실행하세요.

```python
import h5py
with h5py.File('out.h5', 'r') as h5:
    values = h5['v'][:].tolist()
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)에서 `CREATE LOG TABLE DOC_SENSOR`와 네 건의 INSERT까지만 실행하세요.
단일 형식으로 확인하려면 아래의 COPY와 SELECT를 차례로 실행합니다.
[배열 전체 실습](/kr/dbms-v2/files/export/#array-lab)의 10번 SQL로 파일을 이미 생성했다면 **SELECT만** 실행합니다.

```sql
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

컬럼마다 1차원 데이터셋을 만듭니다. NULL이 아닌 배열이 하나 이상 있고 그 길이가 모두 같은 양수이면 ARRAY를 사용합니다. 길이가 다르거나 빈 배열이 있으면 VLEN을
사용합니다. 전체가 NULL이거나 0행인 경우도 VLEN입니다.

`machbase.validity`가 `all`이면 모두 유효합니다. 그 외에는 속성이 가리키는 마스크를 읽습니다. 각 행의 첫 바이트는 배열 자체의 유효 여부이고 이후 바이트는
하위 비트부터 원소 하나당 1비트를 씁니다. 1은 유효한 값입니다.

Machbase가 기록한 원소 타입과 선언 상한은 READ가 자동으로 복원합니다.

파일이 있는 디렉터리에서 실행합니다.

```python
import h5py
import numpy as np

with h5py.File("sensor.h5") as f:
    a = f["a"]
    path = a.attrs["machbase.validity"]
    for i, values in enumerate(a):
        result = values.tolist()
        if path != b"all":
            mask = f[path][i]
            bits = np.unpackbits(mask[1:], bitorder="little")
            result = [x if b else None for x, b in zip(result, bits)] if mask[0] else None
        print(f["id"][i], result)
```

[HDF5 입력 옵션](/kr/dbms-v2/files/read/formats/hdf5/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
