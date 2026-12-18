---
type: dbms-v2
title: RAND
weight: 288
toc: true
hiddenNav: true
funcgroup: 수학
description: 같은 시드를 사용했을 때 난수의 재현 여부를 비교합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT RAND(5) = RAND(5);
```

**이 입력의 결과 타입**  `BOOLEAN`

**예상 결과**  `TRUE`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

난수 값을 생성합니다.

```sql
SELECT RAND(5) = RAND(5) AS same_seed, RAND(7) = RAND(8) AS diff_seed, RAND() = RAND() AS diff_default;
```

```sql
Mach> SELECT RAND(5) = RAND(5) AS same_seed, RAND(7) = RAND(8) AS diff_seed, RAND() = RAND() AS diff_default FROM m$sys_users WHERE name = 'SYS';
same_seed   diff_seed   diff_default
------------------------------------
1           0           0
[1] row(s) selected.
```

`RAND(seed)`는 같은 시드면 동일한 값이 나오며, `RAND()`는 세션 내부 상태를 기반으로 `[0,1)` 범위의 값을 생성합니다.
