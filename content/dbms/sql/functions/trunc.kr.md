---
type: dbms
title: TRUNC
weight: 327
toc: true
hiddenNav: true
funcgroup: 수학
description: 지정한 소수 자릿수 뒤를 잘라냅니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT TRUNC(12.349, 2);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `12.34`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

DOUBLE은 저장된 이진 값을 기준으로 계산합니다. `1.4999999999999994`는 절반에 못 미치므로 정수로 반올림해도 1입니다. 아래 결과는 `1`, `-2`, `-1`입니다. 십진 자릿수가 중요한 금액에는 DECIMAL을 사용하세요.

```sql
SELECT ROUND(CAST('1.4999999999999994' AS DOUBLE), 0),
       ROUND(CAST('-1.5' AS DOUBLE), 0),
       TRUNC(CAST('-1.5' AS DOUBLE), 0);
```

TRUNC 함수는 소수점 이하 n자리에서 잘라낸 값을 반환합니다.

n을 생략하면 0으로 간주하여 소수점을 모두 제거합니다. n이 음수이면 소수점 앞 n자리에서 잘라낸 값을 반환합니다.

```sql
TRUNC(number [, n])
```

```sql
Mach> CREATE LOG TABLE num_trunc_table (i1 DOUBLE);
Created successfully.

Mach> INSERT INTO num_trunc_table VALUES (158.799);
1 row(s) inserted.

Mach> SELECT TRUNC(i1, 1), TRUNC(i1, -1) FROM num_trunc_table;
TRUNC(i1, 1)                TRUNC(i1, -1)
-----------------------------------------------------------
158.7                       150
[1] row(s) selected.

Mach> SELECT TRUNC(i1, 2), TRUNC(i1, -2) FROM num_trunc_table;
TRUNC(i1, 2)                TRUNC(i1, -2)
-----------------------------------------------------------
158.79                      100
[1] row(s) selected.
```
