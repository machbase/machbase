---
type: dbms-v2
title: PI
weight: 284
toc: true
hiddenNav: true
funcgroup: 수학
description: 각도와 라디안 사이의 변환에 쓰는 원주율을 반환합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT PI();
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `3.141592654`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`DOUBLE` 타입의 π 상수를 반환합니다.

```sql
SELECT PI();
```

```sql
Mach> SELECT PI();
PI()
------------------------------
3.141592653589793
[1] row(s) selected.
```
