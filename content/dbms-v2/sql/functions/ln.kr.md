---
type: dbms-v2
title: LN
weight: 262
toc: true
hiddenNav: true
funcgroup: 수학
description: 양수의 자연로그를 계산합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT LN(1);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `0`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

자연로그 `ln(n)`을 반환합니다.

```sql
SELECT LN(1), LN(10), LN(1000);
```

```sql
Mach> SELECT LN(1), LN(10), LN(1000);
LN(1)      LN(10)         LN(1000)
-----------------------------------
0          2.302585092994046 6.907755278982137
[1] row(s) selected.
```
