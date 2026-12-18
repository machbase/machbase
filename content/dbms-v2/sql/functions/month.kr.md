---
type: dbms-v2
title: MONTH
weight: 272
toc: true
hiddenNav: true
funcgroup: 날짜와 시각
description: 측정 시각에서 월을 꺼냅니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT MONTH(TO_DATE('2026-05-02'));
```

**이 입력의 결과 타입**  `SHORT`

**예상 결과**  `5`

함께 보기 · [YEAR](/kr/dbms-v2/sql/functions/year/) · [DAY](/kr/dbms-v2/sql/functions/day/)

## 인자와 제약

같은 계열의 [YEAR](/kr/dbms-v2/sql/functions/year/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
