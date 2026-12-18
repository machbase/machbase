---
type: dbms-v2
title: ISNAN
weight: 250
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 계산 결과가 NaN인지 확인합니다. SQL NULL 판정과 구분합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT ISNAN(3.5);
```

**이 입력의 결과 타입**  `SHORT`

**예상 결과**  `0`

함께 보기 · [ISINF](/kr/dbms-v2/sql/functions/isinf/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

인자로 받은 숫자 값이 NaN 또는 Inf인지 판별합니다. NaN 또는 Inf이면 1, 그렇지 않으면 0을 반환합니다.

```sql
ISNAN(number)
ISINF(number)
```

다음 예제는 테이블에 이미 `NaN` 및 `Inf` 값이 들어 있는 경우를 가정합니다.
SQL `INSERT` 문에서 `nan` 또는 `inf` 토큰을 값으로 직접 입력할 수는 없습니다.

```sql
Mach> SELECT * FROM test;
I1                          I2                          I3
------------------------------------------------------------------------
1                           1                           1
nan                         inf                         0
NULL                        NULL                        NULL
[3] row(s) selected.


Mach> SELECT ISNAN(i1), ISNAN(i2), ISNAN(i3), i3 FROM test ;
ISNAN(i1)   ISNAN(i2)   ISNAN(i3)   i3
-----------------------------------------------------
0           0           0           1
1           0           0           0
NULL        NULL        NULL        NULL
[3] row(s) selected.

Mach> SELECT * FROM test WHERE ISNAN(i1) = 1;
I1                          I2                          I3
------------------------------------------------------------------------
nan                         inf                         0
[1] row(s) selected.
```
