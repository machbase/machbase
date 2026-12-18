---
type: dbms-v2
title: NOW
weight: 274
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: 괄호 없는 NOW와 트랜잭션 기준의 NOW()를 구분합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT NOW, NOW();
```

**이 입력의 결과 타입**  `DATETIME`, `DATETIME`

현재 연결의 사용자·세션 또는 실행 시각에 따라 결과가 달라집니다.

이 예의 첫 표현은 괄호 없는 의사 컬럼이며 두 번째는 현재 트랜잭션의 기준 시각입니다.

함께 보기 · [SYSDATE](/kr/dbms-v2/sql/functions/sysdate/)

## 인자와 제약

같은 계열의 [SYSDATE](/kr/dbms-v2/sql/functions/sysdate/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
