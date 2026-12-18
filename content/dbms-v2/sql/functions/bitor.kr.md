---
type: dbms-v2
title: BITOR
weight: 218
toc: true
hiddenNav: true
funcgroup: 수학
description: 두 장비 상태 마스크에서 어느 한쪽이라도 켜진 비트를 합칩니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT BITOR(4, 1);
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `5`

함께 보기 · [BITAND](/kr/dbms-v2/sql/functions/bitand/)

## 인자와 제약

같은 계열의 [BITAND](/kr/dbms-v2/sql/functions/bitand/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
