---
type: dbms
title: MOD
weight: 270
toc: true
hiddenNav: true
funcgroup: 수학
description: 나눗셈의 나머지를 구해 장비 번호를 순환 그룹에 배치합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT MOD(10,3);
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `1`

## 문법과 사용 조건 {#reference}

{{< dbms-cut >}}

정수는 정확한 나머지를 먼저 계산한 뒤 DOUBLE로 반환합니다. 제수가 0이면 오류입니다. 아래 결과는 `1`, `2.5`, `-2.5`입니다.

```sql
SELECT MOD(CAST(9007199254740993 AS LONG), 2),
       CAST(5 AS ULONG) / CAST(2 AS ULONG),
       CAST(-5 AS LONG) / CAST(2 AS ULONG);
```

`/`는 ULONG이 포함되어도 소수부와 부호를 유지합니다. 큰 정수는 DOUBLE 변환 때 끝자리가 반올림될 수 있습니다.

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
