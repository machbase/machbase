---
type: docs
title: '13.4.8 HDF5'
weight: 80
toc: true
aliases:
  - /dbms-8.9/dfe/formats/hdf5/
---

{{< dbms_since "v8.9.0" >}}

루트 그룹에 공통 행 차원을 가진 청크 단위 무압축 데이터셋.

[13.1 시작하기](/kr/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-8.9/dfe/sql/03-formats.sql)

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

0행 → 빈 데이터셋

## DFQ로 재조회하기

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.h5',
              'format=hdf5', 'group=/', 'nan_as_null=true',
              'fill_value_as_null=true');
```

기대 결과 → `4, 3, 30, 10`

v에 NULL이 있어 float64로 승격됩니다. `nan_as_null=true`로 NULL을 복원합니다. 실제 NaN도 결측값이 되므로 주의하세요. NULL이 있는 문자열은
Parquet을 사용합니다.

HDF5 지원이 필요합니다. 그룹 조회는 데이터셋 이름순이므로 원하는 순서대로 SELECT에 컬럼을 나열합니다. v만 읽으려면 `group=/` 대신 `dataset=/v`를
사용합니다. 이름에 슬래시를 넣지 마세요.

```sql
SELECT COUNT(v) FROM READ('/srv/export/out.h5', 'format=hdf5',
    'dataset=/v', 'names=v', 'nan_as_null=true');
```

## /srv/export에서 Python으로 확인하기

```python
import h5py
with h5py.File('out.h5', 'r') as h5:
    values = h5['v'][:].tolist()
print(values)
```

[DFQ HDF5](/kr/dbms/dfq/formats/hdf5/) · [13.4 출력 포맷별 상세 사용법](/kr/dbms/dfe/formats/) · [13.5 데이터 타입과 NULL 처리](/kr/dbms/dfe/types/)
