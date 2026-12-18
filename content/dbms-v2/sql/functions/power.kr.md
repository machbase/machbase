---
type: dbms-v2
title: POWER
weight: 286
toc: true
hiddenNav: true
funcgroup: 수학
description: 밑과 지수를 지정해 거듭제곱을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT POWER(2, 3);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `8`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`base`의 `exponent` 거듭제곱을 반환합니다.

```sql
SELECT POWER(2, 3), POWER(9, 0.5), POWER(4, -1);
```

```sql
Mach> SELECT POWER(2, 3), POWER(9, 0.5), POWER(4, -1);
POWER(2, 3)   POWER(9, 0.5)   POWER(4, -1)
------------------------------------------------
8             3.0000000000000000 0.2500000000000000
[1] row(s) selected.
```
