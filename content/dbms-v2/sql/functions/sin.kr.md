---
type: dbms-v2
title: SIN
weight: 302
toc: true
hiddenNav: true
funcgroup: 수학
description: 라디안으로 입력한 각도의 사인을 계산합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT SIN(PI()/2);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `1`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

라디안 입력, 사인값 반환.

```sql
SELECT SIN(0), SIN(PI()/2), SIN(PI());
```

```sql
Mach> SELECT SIN(0), SIN(PI()/2), SIN(PI());
SIN(0)      SIN(PI()/2)   SIN(PI())
------------------------------------
0           1             0
[1] row(s) selected.
```
