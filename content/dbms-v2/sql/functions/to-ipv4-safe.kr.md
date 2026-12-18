---
type: dbms-v2
title: TO_IPV4_SAFE
weight: 321
toc: true
hiddenNav: true
funcgroup: 변환
description: IPv4 표기가 올바르지 않은 입력을 검사합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT TO_IPV4_SAFE('invalid') IS NULL;
```

**이 입력의 결과 타입**  `BOOLEAN`

**예상 결과**  `TRUE`

함께 보기 · [TO_IPV4](/kr/dbms-v2/sql/functions/to-ipv4/)

## 인자와 제약

같은 계열의 [TO_IPV4](/kr/dbms-v2/sql/functions/to-ipv4/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
