---
type: dbms-v2
title: EXP
weight: 233
toc: true
hiddenNav: true
funcgroup: 수학
description: 자연상수 e의 거듭제곱을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT EXP(0);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `1`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`e^n`을 반환합니다.

```sql
SELECT EXP(0), EXP(1), EXP(-1);
```

```sql
Mach> SELECT EXP(0), EXP(1), EXP(-1);
EXP(0)      EXP(1)         EXP(-1)
-----------------------------------
1           2.718281828459045 0.36787944117144233
[1] row(s) selected.
```
