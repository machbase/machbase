---
type: dbms-v2
title: MOD
weight: 270
toc: true
hiddenNav: true
funcgroup: 수학
description: 나눗셈의 나머지를 구해 장비 번호를 순환 그룹에 배치합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT MOD(10,3);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `1`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

몫을 0으로 절사한 기준으로 나머지를 계산합니다.

```sql
SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
```

```sql
Mach> SELECT MOD(10, 3), MOD(11, 4), MOD(-10, 3), MOD(3.5, 0.5);
MOD(10, 3)  MOD(11, 4)  MOD(-10, 3)  MOD(3.5, 0.5)
-------------------------------------------------------
1           3           -1           0
[1] row(s) selected.
```
