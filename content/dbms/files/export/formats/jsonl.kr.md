---
type: dbms
title: JSONL 파일 저장
weight: 40
toc: true
description: 센서 이벤트를 한 줄에 한 객체씩 저장하고 결과를 순차 처리합니다.
nextstep: files/read/formats/jsonl
aliases:
  - /dbms/dfe/formats/jsonl/
  - /dbms-9.0/dfe/formats/jsonl/
---

{{< dbms_since "v9.0.0" >}}

로그 분석기와 한 줄씩 데이터를 교환할 때 사용합니다. 전체 파일을 감싸는 바깥 배열이 없으므로 [JSON 배열](/kr/dbms/files/export/formats/json/)과 수신 방법이 다릅니다.

| 시작에 필요한 것 | 저장한 파일 |
|---|---|
| 스칼라 측정값 · [`mixed.csv` 준비](/kr/dbms/files/export/getting-started/#prepare-export) | `out.jsonl` |
| [숫자 배열](#array-export) · [`DOC_SENSOR` 생성·입력](/kr/dbms/files/export/types/#sensor-example) | `sensor.jsonl` |

전체 형식의 [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)을 실행했다면 `out.jsonl`가 이미 있습니다.
파일이 있으면 COPY를 반복하지 말고 [재조회](#dfq로-재조회하기)부터 확인하세요.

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

입력이 0행인 경우의 파일 구조 · 0바이트

## DFQ로 재조회하기

비어 있지 않은 네 줄이 각각 하나의 객체입니다. 두 번째 줄의 `null`과 네 번째 줄의 0은 다른 값입니다.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.jsonl',
              'format=jsonl', 'type.id=LONG', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL 한 건을 제외한 10, 20, 0의 평균은 10입니다. [원본 집계](/kr/dbms/files/export/getting-started/#mixedcsv-확인하기)와 대조합니다.

SQL NULL은 JSON null입니다. DECIMAL, DATETIME, 바이너리는 JSON 문자열이 됩니다. 키가 컬럼 하나를 식별하도록 서로 다른 별칭을 사용하세요.

UTF-8 텍스트의 줄 끝은 LF입니다. DECIMAL은 고정소수점, DATETIME은 소수점 아래 9자리의 UTC ISO 시각, 바이너리는 소문자 16진수로 씁니다.
잘못된
UTF-8이나 비유한 실수는 저장 전에 오류가 발생합니다.

## /srv/export에서 Python으로 확인하기

`json.loads`에 한 줄씩 전달합니다. 아래 예제는 네 행을 목록으로 확인합니다. 큰 파일은 한 줄을 읽을 때마다 필요한 값을 처리하세요.
[검증 패키지 설치](/kr/dbms/files/export/formats/#8개-파일-확인하기) 후 출력 파일이 있는 디렉터리에서 실행하세요.

```python
import json
with open('out.jsonl', encoding='utf-8') as stream:
    rows = [json.loads(line) for line in stream]
values = [row['v'] for row in rows]
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms/files/export/types/#sensor-example)에서 `CREATE LOG TABLE DOC_SENSOR`와 네 건의 INSERT까지만 실행하세요.
단일 형식으로 확인하려면 아래의 COPY와 SELECT를 차례로 실행합니다.
[배열 전체 실습](/kr/dbms/files/export/#array-lab)의 10번 SQL로 파일을 이미 생성했다면 **SELECT만** 실행합니다.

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

[JSONL 입력 옵션](/kr/dbms/files/read/formats/jsonl/) · [출력 포맷별 상세 사용법](/kr/dbms/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms/files/export/types/)
