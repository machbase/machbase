---
type: docs
title: '13.4.5 PARQUET'
weight: 50
toc: true
aliases:
  - /dbms-9.0/dfe/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

분석용 타입 정보와 Zstd 압축을 갖춘 컬럼 저장.

[13.1 시작하기](/kr/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## mixed.csv 내보내기

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.parquet'
FORMAT PARQUET;
```

```text
id: int64    [1, 2, 3, 4]
v: int64     [10, null, 20, 0]
```

0행 → 스키마만 저장

## DFQ로 재조회하기

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.parquet',
              'format=parquet');
```

기대 결과 → `4, 3, 30, 10`

Arrow가 필요합니다. SQL NULL과 DECIMAL 정밀도·스케일, UTC 나노초 시각을 보존합니다. 지원하지 않는 표현식 결과는 내보내기 전에 지원되는 스칼라 타입으로 변환합니다.

## /srv/export에서 Python으로 확인하기

```python
import pyarrow.parquet as pq
table = pq.read_table('out.parquet')
values = table['v'].to_pylist()
print(values)
```

[DFQ PARQUET](/kr/dbms/dfq/formats/parquet/) · [13.4 출력 포맷별 상세 사용법](/kr/dbms/dfe/formats/) · [13.5 데이터 타입과 NULL 처리](/kr/dbms/dfe/types/)
