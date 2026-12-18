---
type: dbms-v2
title: CSV 파일 저장
weight: 10
toc: true
original: /kr/dbms/dfe/formats/csv/
description: 쉼표로 구분한 두 열을 저장하고, NULL·빈 문자열·숫자 0을 구분해 다시 읽습니다.
nextstep: files/read/formats/csv
---

{{< dbms_since "v9.0.0" >}}

스프레드시트나 텍스트 편집기와 데이터를 교환할 때 사용합니다. 수신 도구가 인용 여부를 무시하면 `NULL`과 `"NULL"`의 의미가 달라질 수 있습니다. [NULL 표식](/kr/dbms-v2/files/export/types/#csv--tsv)을 먼저 합의하세요.

| 시작에 필요한 것 | 저장한 파일 |
|---|---|
| 스칼라 측정값 · [`mixed.csv` 준비](/kr/dbms-v2/files/export/getting-started/#prepare-export) | `out.csv` |
| [숫자 배열](#array-export) · [`DOC_SENSOR` 생성·입력](/kr/dbms-v2/files/export/types/#sensor-example) | `sensor.csv` |

전체 형식의 [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)을 실행했다면 `out.csv`가 이미 있습니다.
파일이 있으면 COPY를 반복하지 말고 [재조회](#dfq로-재조회하기)부터 확인하세요.

## mixed.csv 내보내기

```sql
COPY (
    SELECT id, v FROM READ('/srv/export/mixed.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG')
    ORDER BY id
)
TO FILE '/srv/export/out.csv'
FORMAT CSV;
```

```text
"id","v"
1,10
2,NULL
3,20
4,0
```

입력이 0행인 경우의 파일 구조 · 헤더만 저장

## DFQ로 재조회하기

두 번째 행의 `NULL`은 따옴표가 없어 결측을 뜻합니다. 4번째 행의 0은 유효한 측정값입니다.

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

| rows_total | rows_valid | sum_v | avg_v |
|---:|---:|---:|---:|
| 4 | 3 | 30 | 10 |

NULL 한 건을 제외한 10, 20, 0의 평균은 10입니다. [원본 집계](/kr/dbms-v2/files/export/getting-started/#mixedcsv-확인하기)와 대조합니다.

SQL NULL은 인용하지 않습니다. `"NULL"`은 문자열 NULL, `""`은 빈 문자열입니다. 인용된 필드 안의 큰따옴표는 두 번 씁니다. 예제를 다시 읽을 때
header와 null_values를 지정합니다.

UTF-8 텍스트의 줄 끝은 LF입니다. DECIMAL은 고정소수점, DATETIME은 소수점 아래 9자리의 UTC ISO 시각, 바이너리는 소문자 16진수로 씁니다.
잘못된
UTF-8이나 비유한 실수는 저장 전에 오류가 발생합니다.

## /srv/export에서 Python으로 확인하기

Pandas에서 분석할 파일은 `out.csv`입니다. 아래 코드는 `NULL`을 결측으로 읽습니다. 인용된 문자열 `"NULL"`까지 구분해야 한다면 원본의 인용 규칙을 유지하는 도구로 대조하세요.
[검증 패키지 설치](/kr/dbms-v2/files/export/formats/#8개-파일-확인하기) 후 출력 파일이 있는 디렉터리에서 실행하세요.

```python
import pandas as pd
df = pd.read_csv('out.csv', sep=',', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
print(values)
```

## 숫자 배열 저장과 복원 {#array-export}

[센서 실습](/kr/dbms-v2/files/export/types/#sensor-example)에서 `CREATE LOG TABLE DOC_SENSOR`와 네 건의 INSERT까지만 실행하세요.
단일 형식으로 확인하려면 아래의 COPY와 SELECT를 차례로 실행합니다.
[배열 전체 실습](/kr/dbms-v2/files/export/#array-lab)의 10번 SQL로 파일을 이미 생성했다면 **SELECT만** 실행합니다.

```sql
COPY (SELECT id, a FROM DOC_SENSOR ORDER BY id)
TO FILE '/srv/export/sensor.csv' FORMAT CSV;

SELECT id, a, ARRAY_LENGTH(a) AS n
FROM READ('/srv/export/sensor.csv', 'format=csv',
    'header=true', 'null_values=NULL',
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

배열은 인용한 JSON 배열로 씁니다. 배열 전체가 NULL이면 따옴표 없이 `NULL`로 씁니다. 헤더를 읽고 `null_values=NULL`을 지정하세요.

출력된 필드 이름과 대소문자를 맞춥니다. `project.a=a`로 필드를 선택하고 `type.a=DOUBLE[3]`로 원래 원소 타입과 선언 상한을 지정합니다.

저장된 파일의 내용입니다.

```text
"id","a"
1,"[1,null,3]"
2,"[]"
3,NULL
4,"[1,2]"
```

[CSV 입력 옵션](/kr/dbms-v2/files/read/formats/csv/) · [출력 포맷별 상세 사용법](/kr/dbms-v2/files/export/formats/) · [데이터 타입과 NULL 처리](/kr/dbms-v2/files/export/types/)
