---
type: dbms-v2
title: ARRAY_SLICE
weight: 213
toc: true
hiddenNav: true
funcgroup: 배열
description: 긴 진동 파형에서 시작 위치와 반환할 점의 수를 지정합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT ARRAY_LENGTH(ARRAY_SLICE([10,20,30], 1, 2));
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `2`

함께 보기 · [ARRAY_AT](/kr/dbms-v2/sql/functions/array-at/) · [ARRAY_VALID_MASK](/kr/dbms-v2/sql/functions/array-valid-mask/)

## 인자와 제약

같은 계열의 [ARRAY_AT](/kr/dbms-v2/sql/functions/array-at/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
