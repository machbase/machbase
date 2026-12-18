---
type: dbms-v2
title: EXTRACT_ULONG
weight: 239
toc: true
hiddenNav: true
funcgroup: 변환
description: 바이너리 프레임 일부를 부호 없는 정수로 읽습니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT EXTRACT_ULONG(X'FF',0,8);
```

**이 입력의 결과 타입**  `ULONG`

**예상 결과**  `255`

함께 보기 · [EXTRACT_BIT](/kr/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/kr/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/kr/dbms-v2/sql/functions/extract-long/) · [EXTRACT_LE_LONG](/kr/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/kr/dbms-v2/sql/functions/extract-le-ulong/)

## 인자와 제약

같은 계열의 [EXTRACT_BIT](/kr/dbms-v2/sql/functions/extract-bit/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
