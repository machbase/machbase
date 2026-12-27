---
type: dbms
title: ROUND
weight: 294
toc: true
hiddenNav: true
funcgroup: 수학
description: 소수점 아래 표시할 자릿수에 맞춰 수치를 반올림합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT ROUND(12.346,2);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `12.35`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

DOUBLE은 저장된 이진 값을 기준으로 계산합니다. `1.4999999999999994`는 절반에 못 미치므로 정수로 반올림해도 1입니다. 아래 결과는 `1`, `-2`, `-1`입니다. 십진 자릿수가 중요한 금액에는 DECIMAL을 사용하세요.

```sql
SELECT ROUND(CAST('1.4999999999999994' AS DOUBLE), 0),
       ROUND(CAST('-1.5' AS DOUBLE), 0),
       TRUNC(CAST('-1.5' AS DOUBLE), 0);
```

입력 값의 지정한 자릿수(입력 자릿수 + 1)를 반올림한 결과를 반환합니다. 자릿수를 생략하면 소수점 0자리에서 반올림합니다. 음수를 지정해 정수부 자리에서 반올림할 수 있습니다.

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 반올림할 자리 수와 이전 값이 0인 경우의 처리를 확인하세요.
`ROUND(LAG(value, 1) OVER (ORDER BY time), 2)`
[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms/sql/syntax/window-function-over-syntax/#window-ratio)

```sql
ROUND(column_name, [decimals])
```

```sql
Mach> CREATE LOG TABLE round_table (c1 DOUBLE);
Created successfully.

Mach> INSERT INTO round_table VALUES (1.994);
1 row(s) inserted.

Mach> INSERT INTO round_table VALUES (1.995);
1 row(s) inserted.

Mach> SELECT c1, ROUND(c1, 2) FROM round_table;
c1                          ROUND(c1, 2)
-----------------------------------------------------------
1.995                       2
1.994                       1.99
```
