---
type: dbms-v2
title: POW
weight: 285
toc: true
hiddenNav: true
funcgroup: 수학
description: POWER와 같은 방식으로 거듭제곱을 계산합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT POW(2, -1);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `0.5`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`POWER()`의 별칭입니다.

```sql
SELECT POW(2, 3), POW(2, -1), POW(10, 0);
```

```sql
Mach> SELECT POW(2, 3), POW(2, -1), POW(10, 0);
POW(2, 3)   POW(2, -1)   POW(10, 0)
-----------------------------------------
8           0.5           1
[1] row(s) selected.
```
