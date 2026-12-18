---
type: dbms-v2
title: EXTRACT_LE_ULONG
weight: 237
toc: true
hiddenNav: true
funcgroup: 변환
description: 리틀엔디안 장비 프레임에서 부호 없는 정수를 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT EXTRACT_LE_ULONG(X'FE',0,8);
```

**이 입력의 결과 타입**  `ULONG`

**예상 결과**  `254`

함께 보기 · [EXTRACT_BIT](/kr/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/kr/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/kr/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/kr/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/kr/dbms-v2/sql/functions/extract-le-long/)

## 인자와 제약

같은 계열의 [EXTRACT_BIT](/kr/dbms-v2/sql/functions/extract-bit/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
