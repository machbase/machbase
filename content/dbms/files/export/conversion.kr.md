---
type: dbms
title: READ와 COPY로 파일 형식 변환
weight: 80
toc: true
description: 테이블 생성 없이 파일에서 필요한 열을 골라 분석용 형식으로 변환하고 결측값과 시간 정밀도를 대조합니다.
nextstep: files/export/types
aliases:
  - /dbms/dfe/conversion/
  - /dbms-9.0/dfe/conversion/
---

{{< dbms_since "v9.0.0" >}}

서버의 `/srv/export/mixed.csv`에서 시작합니다. 테이블을 만들지 않고
`READ`로 입력을 해석한 뒤 `COPY TO FILE`로 필요한 열을 새 파일에 저장합니다.
두 번째 변환부터는 바로 앞 단계에서 생성한 파일을 사용합니다.

{{< dbms-path "스칼라 파일 변환" "mixed.csv" "mixed.parquet" "mixed.npz" "mixed.h5" "mixed.npy" >}}

행 수가 모두 4여도 NULL이 숫자 0으로 바뀌면 유효값 건수와 평균이 달라집니다.
각 단계에서 [4행, 유효 측정 3개, 합계 30, 평균 10](/kr/dbms/files/export/getting-started/#mixedcsv-확인하기)인지 대조합니다.

[시작하기](/kr/dbms/files/export/getting-started/) · [04-conversion.sql](/assets/dbms-9.0/dfe/sql/04-conversion.sql)

| DFQ → READ | DFE → COPY |
| --- | --- |
| CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5, MCAP, LeRobot | CSV, TSV, JSON, JSONL, Parquet, NPY, NPZ, HDF5 |

MCAP과 LeRobot은 지원하는 스칼라 필드를 먼저 선택합니다. [CSV를 필터링해 TSV로 저장](/kr/dbms/files/export/local/)할 수도 있습니다.

## CSV → Parquet → JSON / JSONL

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/mixed.parquet'
FORMAT PARQUET;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.json'
FORMAT JSON;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.jsonl'
FORMAT JSONL;
```

위의 두 텍스트 출력은 같은 네 레코드입니다. `mixed.json`에서는 하나의 배열을 읽고,
`mixed.jsonl`에서는 줄마다 한 객체를 읽습니다.

## Parquet → NPZ → HDF5 → NPY

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.parquet',
                  'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/mixed.npz'
FORMAT NPZ;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.npz',
                  'format=npz', 'arrays_as_columns=true',
                  'nan_as_null=true')
    ORDER BY id
)
TO FILE '/srv/export/mixed.h5'
FORMAT HDF5;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.h5',
                  'format=hdf5', 'group=/', 'nan_as_null=true',
                  'fill_value_as_null=true')
    ORDER BY id
)
TO FILE '/srv/export/mixed.npy'
FORMAT NPY;

SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/mixed.npy',
              'format=npy', 'nan_as_null=true', 'type.v=LONG');
```

마지막 결과는 4, 3, 30, 10입니다. `arrays_as_columns`로 같은 위치의 NPZ 값을 결합합니다. v를 LONG으로 복원하기 전에 NaN을 NULL로 읽습니다.

## S3 → CSV / CSV → S3

[S3 객체 저장](/kr/dbms/files/export/s3/) · [06-s3.sql](/assets/dbms-9.0/dfe/sql/06-s3.sql)

첫 문장은 S3에서 `events.parquet`을 조회한 뒤 기기별 평균을 로컬 CSV로 저장합니다.
[S3 저장 예제](/kr/dbms/files/export/s3/#저장하고-확인하기)를 완료했다면 결과는 A와 B의 두 행입니다.
두 번째 문장은 로컬 `mixed.csv`의 네 행을 S3에 저장합니다.
입력 프로필은 `source.s3.profile`, 출력 프로필은 `target.s3.profile`로 구분하세요.
아래 버킷과 프로필은 시험 환경에 맞게 바꿔 실행합니다.

```sql
COPY (
    SELECT device_id, AVG(reading) AS avg_v
    FROM READ('s3://sensor-archive/daily/events.parquet',
              'format=parquet', 'source.s3.profile=archive-writer')
    GROUP BY device_id ORDER BY device_id
)
TO FILE '/srv/export/remote-summary.csv'
FORMAT CSV;

COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE 's3://sensor-archive/daily/mixed.parquet'
FORMAT PARQUET
WITH ('target.s3.profile=archive-writer');
```

## 날짜와 시각의 정밀도

{{< dbms_since "v9.0.0" >}}

Parquet에서 TIME은 time64[ns]이고 시간대 없는 TIMESTAMP는 타입과 정밀도 정보를 가진 ISO 문자열입니다.

[파일별 매핑](/kr/dbms/files/export/types/#file90)

## 숫자 배열 저장과 복원 {#convert-array}

[배열 실습](/kr/dbms/files/export/#array-lab)의 `10-array-export.sql`로 입력 파일을 먼저 만드세요. 세 결과 모두 ID 순서로 길이가 3, 0, NULL, 2입니다.

### CSV → Parquet

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.csv', 'format=csv',
        'header=true', 'null_values=NULL',
        'project.id=id', 'project.a=a',
        'type.a=DOUBLE[3]')
    ORDER BY id
)
TO FILE '/srv/export/from_csv.parquet' FORMAT PARQUET;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_csv.parquet', 'format=parquet')
ORDER BY id;
```

### HDF5 → NPZ

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.h5', 'format=hdf5',
        'group=/')
    ORDER BY id
)
TO FILE '/srv/export/from_hdf5.npz' FORMAT NPZ;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_hdf5.npz', 'format=npz',
    'arrays_as_columns=true')
ORDER BY id;
```

```python
from verify_arrays import numpy_rows
from pathlib import Path

print(list(numpy_rows(Path("/srv/export/from_hdf5.npz"))))
```

위 Python 예제는 [verify_arrays.py](/assets/dbms-9.0/dfe/python/verify_arrays.py)가 있는 디렉터리에서 실행합니다.

### Parquet → CSV

```sql
COPY (
    SELECT id, a FROM READ('/srv/export/sensor.parquet', 'format=parquet')
    ORDER BY id
)
TO FILE '/srv/export/from_parquet.csv' FORMAT CSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/from_parquet.csv', 'format=csv',
    'header=true', 'null_values=NULL',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```
