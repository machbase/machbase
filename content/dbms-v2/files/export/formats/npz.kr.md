---
type: dbms-v2
title: NPZ 저장
weight: 70
toc: true
original: /kr/dbms/dfe/formats/npz/
---

{{< dbms_since "v9.0.0" >}}

컬럼별 NPY를 DEFLATE로 압축한 ZIP 파일.

[시작하기](/kr/dbms-v2/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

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

0행 → 빈 배열

## DFQ로 재조회하기

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.npz',
              'format=npz', 'arrays_as_columns=true',
              'nan_as_null=true');
```

기대 결과 → `4, 3, 30, 10`

v에 NULL이 있어 float64로 승격됩니다. `nan_as_null=true`로 NULL을 복원합니다. 실제 NaN도 결측값이 되므로 주의하세요. NULL이 있는 문자열은
Parquet을 사용합니다.

일반 NPZ 파일에서 `arrays_as_columns=true`는 길이가 같은 1차원 스칼라 배열을 열로 결합합니다. `array=`와 함께 지정하면 오류입니다. id만 읽으려면
다음 문장을
사용합니다. 별칭에 경로 구분자를 넣지 마세요.

```sql
SELECT * FROM READ('/srv/export/out.npz', 'format=npz', 'array=id');
```

## /srv/export에서 Python으로 확인하기

```python
import numpy as np
with np.load('out.npz', allow_pickle=False) as arrays:
    values = arrays['v'].tolist()
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)의 `DOC_SENSOR` 테이블을 사용합니다. 기존 파일을 덮어쓰지 않도록 새 경로를 사용합니다.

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

파일이 있는 디렉터리에서 실행합니다.

```python
import numpy as np

with np.load("sensor.npz", allow_pickle=False) as data:
    print(data.files)
    print(data["__machbase_arrays0_v1_1_3_offsets"].tolist())
```

보조 이름은 예제의 컬럼 순서와 상한을 기준으로 합니다. [전체 복원 코드](/assets/dbms-9.0/dfe/python/verify_arrays.py)에서 유효 비트 처리도
확인할 수 있습니다.

[DFQ NPZ](/kr/dbms-v2/files/read/formats/npz/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
