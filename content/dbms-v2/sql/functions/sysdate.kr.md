---
type: dbms-v2
title: SYSDATE
weight: 311
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: 현재 시각을 DATETIME으로 읽습니다. 괄호가 없는 의사 컬럼입니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT SYSDATE;
```

**이 입력의 결과 타입**  `DATETIME`

현재 연결의 사용자·세션 또는 실행 시각에 따라 결과가 달라집니다.

함께 보기 · [NOW](/kr/dbms-v2/sql/functions/now/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

SYSDATE는 함수가 아닌 의사 컬럼으로, 시스템 현재 시간을 반환합니다.

NOW는 SYSDATE와 동일한 기능이며, 사용자 편의를 위해 제공합니다.

```sql
SYSDATE
NOW
```

```sql
Mach> SELECT SYSDATE, NOW FROM t1;

SYSDATE                         NOW
-------------------------------------------------------------------
2017-01-16 14:14:53 310:973:000 2017-01-16 14:14:53 310:973:000
```
