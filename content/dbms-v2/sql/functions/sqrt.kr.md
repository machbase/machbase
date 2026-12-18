---
type: dbms-v2
title: SQRT
weight: 304
toc: true
hiddenNav: true
funcgroup: 수학
description: 분산에서 표준편차를 계산할 때처럼 음수가 아닌 값의 제곱근을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT SQRT(9);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `3`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

제곱근을 반환합니다.

```sql
SELECT SQRT(9), SQRT(2.25), SQRT(16.0);
```

```sql
Mach> SELECT SQRT(9), SQRT(2.25), SQRT(16.0);
SQRT(9)   SQRT(2.25)         SQRT(16.0)
-----------------------------------------------
3         1.5000000000000000  4
[1] row(s) selected.
```
