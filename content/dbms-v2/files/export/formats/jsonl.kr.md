---
type: dbms-v2
title: JSONL 저장
weight: 40
toc: true
original: /kr/dbms/dfe/formats/jsonl/
---

{{< dbms_since "v9.0.0" >}}

한 줄에 한 객체씩 순차 처리.

[시작하기](/kr/dbms-v2/files/export/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

## mixed.csv 내보내기

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.jsonl'
FORMAT JSONL;
```

```text
{"id":1,"v":10}
{"id":2,"v":null}
{"id":3,"v":20}
{"id":4,"v":0}
```

0행 → 0바이트

## DFQ로 재조회하기

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.jsonl',
              'format=jsonl', 'type.id=LONG', 'type.v=LONG');
```

기대 결과 → `4, 3, 30, 10`

SQL NULL은 JSON null입니다. DECIMAL, DATETIME, 바이너리는 JSON 문자열이 됩니다. 키가 컬럼 하나를 식별하도록 서로 다른 별칭을 사용하세요.

UTF-8 텍스트의 줄 끝은 LF입니다. DECIMAL은 고정소수점, DATETIME은 소수점 아래 9자리의 UTC ISO 시각, 바이너리는 소문자 16진수로 씁니다. 잘못된
UTF-8이나 비유한 실수는 저장 전에 오류가 발생합니다.

## /srv/export에서 Python으로 확인하기

```python
import json
with open('out.jsonl', encoding='utf-8') as stream:
    rows = [json.loads(line) for line in stream]
values = [row['v'] for row in rows]
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)의 `DOC_SENSOR` 테이블을 사용합니다. 기존 파일을 덮어쓰지 않도록 새 경로를 사용합니다.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.jsonl' FORMAT JSONL;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.jsonl', 'format=jsonl',
    'project.id=id', 'project.a=a',
    'type.a=DOUBLE[3]')
ORDER BY id;
```

| id | a | n |
|---:|---|---:|
| 1 | `[1,null,3]` | 3 |
| 2 | `[]` | 0 |
| 3 | `NULL` | NULL |
| 4 | `[1,2]` | 2 |

객체 필드 `a`에는 숫자 배열이 들어갑니다. `null`은 배열 전체가 NULL인 경우이고 `[1,null,3]`은 두 번째 원소만 NULL인 경우입니다.

출력된 필드 이름과 대소문자를 맞춥니다. `project.a=a`로 필드를 선택하고 `type.a=DOUBLE[3]`로 원래 원소 타입과 선언 상한을 지정합니다.

저장된 파일의 내용입니다.

```text
{"id":1,"a":[1,null,3]}
{"id":2,"a":[]}
{"id":3,"a":null}
{"id":4,"a":[1,2]}
```

[DFQ JSONL](/kr/dbms-v2/files/read/formats/jsonl/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
