---
type: dbms-v2
title: ABS
weight: 200
toc: true
hiddenNav: true
funcgroup: 수학
description: 기준 온도와 실제 온도의 차이에서 부호를 제거합니다. 상승과 하락의 크기만 비교할 때 사용합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT ABS(21.5 - 23.0);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `1.5`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

숫자형 컬럼의 절댓값을 실수로 반환합니다.

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 변화량의 크기는 ABS로 구합니다.
`ABS(value - LAG(value, 1) OVER (ORDER BY time))`
[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#window-scalar)

```sql
ABS(column_expr)
```

```sql
Mach> CREATE LOG TABLE abs_table (c1 INTEGER, c2 DOUBLE, c3 VARCHAR(10));
Created successfully.

Mach> INSERT INTO abs_table VALUES(1, 1.0, '');
1 row(s) inserted.

Mach> INSERT INTO abs_table VALUES(2, 2.0, 'sqltest');
1 row(s) inserted.

Mach> INSERT INTO abs_table VALUES(3, 3.0, 'sqltest');
1 row(s) inserted.

Mach> SELECT ABS(c1), ABS(c2) FROM abs_table;
SELECT ABS(c1), ABS(c2) from abs_table;
ABS(c1)                     ABS(c2)
-----------------------------------------------------------
3                           3
2                           2
1                           1
[3] row(s) selected.
```
