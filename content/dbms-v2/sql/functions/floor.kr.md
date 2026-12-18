---
type: dbms-v2
title: FLOOR
weight: 243
toc: true
hiddenNav: true
funcgroup: 수학
description: 입력보다 크지 않은 가장 큰 정수를 구합니다. 음수의 내림을 주의하세요.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT FLOOR(-1.2);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `-2`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

음의 무한대 방향으로 내림합니다.

```sql
SELECT FLOOR(-1.2), FLOOR(3.9), FLOOR(-3.0);
```

```sql
Mach> SELECT FLOOR(-1.2), FLOOR(3.9), FLOOR(-3.0);
FLOOR(-1.2)  FLOOR(3.9)  FLOOR(-3.0)
-----------------------------------------
-2            3           -3
[1] row(s) selected.
```
