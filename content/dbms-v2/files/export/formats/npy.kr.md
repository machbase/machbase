---
type: dbms-v2
title: NPY 저장
weight: 60
toc: true
original: /kr/dbms/dfe/formats/npy/
---

{{< dbms_since "v9.0.0" >}}

행마다 레코드 하나인 little-endian C 순서의 구조화 배열.

[시작하기](/kr/dbms-v2/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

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

0행 → shape (0,)

## DFQ로 재조회하기

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

기대 결과 → `4, 3, 30, 10`

v에 NULL이 있어 float64로 승격됩니다. `nan_as_null=true`로 NULL을 복원합니다. 실제 NaN도 결측값이 되므로 주의하세요. NULL이 있는 문자열은
Parquet을 사용합니다.

pickle 없이 필드 이름으로 읽습니다. 고정 폭 Unicode는 가장 긴 값에 맞춰 각 행의 공간을 확보합니다. 바이너리 길이는 모두 같아야 합니다.

## /srv/export에서 Python으로 확인하기

```python
import numpy as np
rows = np.load('out.npy', allow_pickle=False)
values = rows['v'].tolist()
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)의 `DOC_SENSOR` 테이블을 사용합니다. 기존 파일을 덮어쓰지 않도록 새 경로를 사용합니다.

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

파일이 있는 디렉터리에서 실행합니다.

```python
import numpy as np

data = np.load("sensor.npy", allow_pickle=False)
print(data.dtype.names)
print(data["__machbase_arrays0_v1_1_3"].tolist())
```

보조 이름은 예제의 컬럼 순서와 상한을 기준으로 합니다. [전체 복원 코드](/assets/dbms-9.0/dfe/python/verify_arrays.py)에서 유효 비트 처리도
확인할 수 있습니다.

[DFQ NPY](/kr/dbms-v2/files/read/formats/npy/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
