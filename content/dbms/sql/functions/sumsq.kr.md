---
type: dbms
title: SUMSQ
weight: 310
toc: true
hiddenNav: true
funcgroup: 집계
description: 유효한 측정값을 각각 제곱한 뒤 더합니다.
---

**Machbase 9.0 Standard 실행 예제**

[처음 한 번만 측정값 다섯 건 준비](/assets/dbms/functions/setup.sql) · [입력값과 예상 결과 확인](/kr/dbms/sql/functions/sample-data/)

아래 쿼리는 `V2_FN`의 ID 순서로 10, 20, 20, 50, NULL을 읽습니다.

```sql
SELECT SUMSQ(v)
FROM (SELECT id, v, label FROM V2_FN ORDER BY id) S;
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `3400`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

LONG·ULONG의 `SUM`, `SUMSQ`, 곱셈은 중간 계산이 [유효 범위](/kr/dbms/sql/types/#integer-storage)를 벗어나거나 NULL 예약값에 닿으면 오류를 반환합니다.
집계는 NULL을 건너뜁니다. 큰 값은 **계산 전에** `SUM(CAST(V AS DECIMAL(38,0)))`로 합산하세요. 제곱합은 `SUM(CAST(V AS DECIMAL(38,0)) * CAST(V AS DECIMAL(38,0)))`로 계산할 수 있습니다.

SUMSQ는 숫자 값들의 제곱합을 반환합니다.

```sql
SUMSQ(value)
```

```sql
Mach> CREATE LOG TABLE sumsq_table (c1 INTEGER, c2 INTEGER);
Created successfully.

Mach> INSERT INTO sumsq_table VALUES (1, 1);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (1, 2);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (1, 3);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (2, 4);
1 row(s) inserted.

Mach> INSERT INTO sumsq_table VALUES (2, 5);
1 row(s) inserted.

Mach> SELECT c1, SUMSQ(c2) FROM sumsq_table GROUP BY c1;
c1          SUMSQ(c2)
------------------------------------
2           41
1           14
[2] row(s) selected.
```
