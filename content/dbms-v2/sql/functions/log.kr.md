---
type: dbms-v2
title: LOG
weight: 263
toc: true
hiddenNav: true
funcgroup: 수학
description: 밑을 지정해 신호의 로그값을 계산합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT LOG(2, 8);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `3`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

`LOG(n)`은 자연로그, `LOG(base, n)`은 지정한 밑의 로그를 계산합니다.

```sql
SELECT LOG(2, 8), LOG(100), LOG(10, 1000);
```

```sql
Mach> SELECT LOG(2, 8), LOG(100), LOG(10, 1000);
LOG(2, 8)   LOG(100)             LOG(10, 1000)
------------------------------------------------
3           4.605170185988092     3
[1] row(s) selected.
```
