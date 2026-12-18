---
type: dbms-v2
title: PARQUET 저장
weight: 50
toc: true
original: /kr/dbms/dfe/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

분석용 타입 정보와 Zstd 압축을 갖춘 컬럼 저장.

[시작하기](/kr/dbms-v2/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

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

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)의 `DOC_SENSOR` 테이블을 사용합니다. 기존 파일을 덮어쓰지 않도록 새 경로를 사용합니다.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.parquet' FORMAT PARQUET;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.parquet', 'format=parquet')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

Parquet LIST는 행과 원소의 유효 여부를 구분합니다. PyArrow에서 `to_pylist()`로 빈 목록과 두 종류의 NULL을 확인합니다. 필드 메타데이터
`machbase.cardinality`는 선언 상한입니다.

Machbase가 기록한 원소 타입과 선언 상한은 READ가 자동으로 복원합니다.

파일이 있는 디렉터리에서 실행합니다.

```python
import pyarrow.parquet as pq

table = pq.read_table("sensor.parquet")
print(table.schema.field("a").metadata[b"machbase.cardinality"])
print(table["a"].to_pylist())
```

[DFQ PARQUET](/kr/dbms-v2/files/read/formats/parquet/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
