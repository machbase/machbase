---
type: dbms-v2
title: CEIL
weight: 221
toc: true
hiddenNav: true
funcgroup: 수학
description: 입력보다 작지 않은 가장 작은 정수를 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT CEIL(-1.2);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `-1`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

양의 무한대 방향으로 올림합니다.

```sql
SELECT CEIL(-1.2), CEIL(3.2), CEIL(-3.0);
```

```sql
Mach> SELECT CEIL(-1.2), CEIL(3.2), CEIL(-3.0);
CEIL(-1.2)  CEIL(3.2)  CEIL(-3.0)
-------------------------------------
-1           4          -3
[1] row(s) selected.
```
