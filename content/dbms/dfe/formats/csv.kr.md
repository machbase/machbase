---
type: docs
title: '13.4.1 CSV'
weight: 10
toc: true
aliases:
  - /dbms-9.0/dfe/formats/csv/
---

{{< dbms_since "v9.0.0" >}}

헤더와 쉼표 구분 필드로 스프레드시트와 교환.

[13.1 시작하기](/kr/dbms/dfe/getting-started/) · [03-formats.sql](/assets/dbms-9.0/dfe/sql/03-formats.sql)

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

0행 → 헤더만 저장

## DFQ로 재조회하기

```sql
SELECT COUNT(*) AS rows_total, COUNT(v) AS rows_valid,
       SUM(v) AS sum_v, AVG(v) AS avg_v
FROM READ('/srv/export/out.csv',
              'format=csv', 'header=true', 'null_values=NULL',
              'type.id=LONG', 'type.v=LONG');
```

기대 결과 → `4, 3, 30, 10`

SQL NULL은 인용하지 않습니다. `"NULL"`은 문자열 NULL, `""`은 빈 문자열입니다. 인용된 필드 안의 큰따옴표는 두 번 씁니다. 예제를 다시 읽을 때
header와 null_values를 지정합니다.

UTF-8 텍스트의 줄 끝은 LF입니다. DECIMAL은 고정소수점, DATETIME은 소수점 아래 9자리의 UTC ISO 시각, 바이너리는 소문자 16진수로 씁니다. 잘못된
UTF-8이나 비유한 실수는 저장 전에 오류가 발생합니다.

## /srv/export에서 Python으로 확인하기

```python
import pandas as pd
df = pd.read_csv('out.csv', sep=',', keep_default_na=False, na_values=['NULL'])
values = df['v'].tolist()
print(values)
```

[DFQ CSV](/kr/dbms/dfq/formats/csv/) · [13.4 출력 포맷별 상세 사용법](/kr/dbms/dfe/formats/) · [13.5 데이터 타입과 NULL 처리](/kr/dbms/dfe/types/)
