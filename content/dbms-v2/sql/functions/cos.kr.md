---
type: dbms-v2
title: COS
weight: 222
toc: true
hiddenNav: true
funcgroup: 수학
description: 라디안으로 입력한 각도의 코사인을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT COS(0);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `1`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

라디안 입력, 코사인값 반환.

```sql
SELECT COS(0), COS(PI()), COS(PI()/2);
```

```sql
Mach> SELECT COS(0), COS(PI()), COS(PI()/2);
COS(0)      COS(PI())   COS(PI()/2)
-------------------------------------
1           -1          0
[1] row(s) selected.
```
