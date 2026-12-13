---
type: docs
title: '13.4.7 NPZ'
weight: 70
toc: true
aliases:
  - /dbms-9.0/dfe/formats/npz/
---

{{< dbms_since "v9.0.0" >}}

컬럼별 NPY를 DEFLATE로 압축한 ZIP 파일.

[13.1 시작하기](/kr/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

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

길이가 같은 1차원 스칼라 배열에만 `arrays_as_columns=true`를 사용합니다. `array=`와 함께 지정하면 오류입니다. id만 읽으려면 다음 문장을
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

[DFQ NPZ](/kr/dbms/dfq/formats/npz/) · [13.4 출력 포맷별 상세 사용법](/kr/dbms/dfe/formats/) · [13.5 데이터 타입과 NULL 처리](/kr/dbms/dfe/types/)
