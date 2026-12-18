---
type: dbms-v2
title: GREATEST
weight: 246
toc: true
hiddenNav: true
funcgroup: 조건과 NULL
description: 한 행에서 읽은 여러 채널 중 최댓값을 구합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT GREATEST(3, 9, 4);
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `9`

함께 보기 · [LEAST](/kr/dbms-v2/sql/functions/least/)

## 인자와 제약

같은 계열의 [LEAST](/kr/dbms-v2/sql/functions/least/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
