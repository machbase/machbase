---
type: dbms
title: Parquet 파일 저장
weight: 50
toc: true
description: 분석용 열 타입을 유지하면서 결측값을 포함한 정수 열을 Parquet에 저장합니다.
nextstep: files/read/formats/parquet
aliases:
  - /dbms/dfe/formats/parquet/
  - /dbms-9.0/dfe/formats/parquet/
---

{{< dbms_since "v9.0.0" >}}

파일을 다른 SQL 엔진이나 분석 프로그램으로 옮겨도 같은 열을 정수로 읽어야 할 때 적합합니다. 예제에서는 `v`에 SQL NULL이 있어도 정수 타입을 유지합니다. 결과는 Zstd로 압축한 열 단위 파일입니다.

| 시작에 필요한 것 | 저장한 파일 |
|---|---|
| 스칼라 측정값 · [`mixed.csv` 준비](/kr/dbms/files/export/getting-started/#prepare-export) | `out.parquet` |
| [숫자 배열](#array-export) · [`DOC_SENSOR` 생성·입력](/kr/dbms/files/export/types/#sensor-example) | `sensor.parquet` |

전체 형식의 [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)을 실행했다면 `out.parquet`가 이미 있습니다.
파일이 있으면 COPY를 반복하지 말고 [재조회](#dfq로-재조회하기)부터 확인하세요.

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

입력이 0행인 경우의 파일 구조 · 스키마만 저장

## DFQ로 재조회하기

파일이 정수형을 선언하므로 다시 읽을 때 CSV의 `type.v=LONG`이나 `null_values=NULL`을 추가할 필요가 없습니다.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.parquet',
              'format=parquet');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL 한 건을 제외한 10, 20, 0의 평균은 10입니다. [원본 집계](/kr/dbms/files/export/getting-started/#mixedcsv-확인하기)와 대조합니다.

Arrow가 필요합니다. SQL NULL과 DECIMAL 정밀도와 스케일, UTC 나노초 시각을 보존합니다. 지원하지 않는 표현식 결과는 내보내기 전에 지원되는 스칼라 타입으로 변환합니다.

## /srv/export에서 Python으로 확인하기

PyArrow에서 `v`를 꺼내면 두 번째 값이 `None`인 네 원소의 목록입니다. SQL 결과와 함께 비교하세요.
[검증 패키지 설치](/kr/dbms/files/export/formats/#8개-파일-확인하기) 후 출력 파일이 있는 디렉터리에서 실행하세요.

```python
import pyarrow.parquet as pq
table = pq.read_table('out.parquet')
values = table['v'].to_pylist()
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms/files/export/types/#sensor-example)에서 `CREATE LOG TABLE DOC_SENSOR`와 네 건의 INSERT까지만 실행하세요.
단일 형식으로 확인하려면 아래의 COPY와 SELECT를 차례로 실행합니다.
[배열 전체 실습](/kr/dbms/files/export/#array-lab)의 10번 SQL로 파일을 이미 생성했다면 **SELECT만** 실행합니다.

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

[Parquet 입력 옵션](/kr/dbms/files/read/formats/parquet/) · [출력 포맷별 상세 사용법](/kr/dbms/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms/files/export/types/)
