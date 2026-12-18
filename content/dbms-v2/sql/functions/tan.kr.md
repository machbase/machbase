---
type: dbms-v2
title: TAN
weight: 312
toc: true
hiddenNav: true
funcgroup: 수학
description: 라디안으로 입력한 각도의 탄젠트를 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TAN(0);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `0`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

라디안 입력, 탄젠트값 반환.

```sql
SELECT TAN(0), TAN(PI()/4), TAN(PI());
```

```sql
Mach> SELECT TAN(0), TAN(PI()/4), TAN(PI());
TAN(0)      TAN(PI()/4)  TAN(PI())
-----------------------------------
0           1            0
[1] row(s) selected.
```
