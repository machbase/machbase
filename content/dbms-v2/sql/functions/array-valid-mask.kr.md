---
type: dbms-v2
title: ARRAY_VALID_MASK
weight: 215
toc: true
hiddenNav: true
funcgroup: 배열
description: NULL이 아닌 원소 위치를 비트로 확인합니다. 첫 원소는 가장 낮은 비트에 대응합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_HEX(ARRAY_VALID_MASK([10,NULL,30]));
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `05`

함께 보기 · [ARRAY_AT](/kr/dbms-v2/sql/functions/array-at/) · [ARRAY_SLICE](/kr/dbms-v2/sql/functions/array-slice/)

## 인자와 제약

같은 계열의 [ARRAY_AT](/kr/dbms-v2/sql/functions/array-at/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
