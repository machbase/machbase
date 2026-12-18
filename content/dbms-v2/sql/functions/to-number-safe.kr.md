---
type: dbms-v2
title: TO_NUMBER_SAFE
weight: 325
toc: true
hiddenNav: true
funcgroup: 변환
description: 수치로 읽을 수 없는 문자열을 구별합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_NUMBER_SAFE('offline');
```

**이 입력의 결과 타입**  `DOUBLE`

**예상 결과**  `NULL`

함께 보기 · [TO_NUMBER](/kr/dbms-v2/sql/functions/to-number/)

## 인자와 제약

같은 계열의 [TO_NUMBER](/kr/dbms-v2/sql/functions/to-number/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
