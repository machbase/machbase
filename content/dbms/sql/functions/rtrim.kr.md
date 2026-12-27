---
type: dbms
title: RTRIM
weight: 298
toc: true
hiddenNav: true
funcgroup: 문자열
description: 코드 오른쪽의 구분 문자를 제거합니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT RTRIM('M7--','-');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `M7`

함께 보기 · [LTRIM](/kr/dbms/sql/functions/ltrim/)

## 인자와 제약

같은 계열의 [LTRIM](/kr/dbms/sql/functions/ltrim/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.

유효한 UTF-8 패턴은 문자 집합입니다. 예를 들어 `LTRIM('ABBA7','BA')`과 `RTRIM('7ABBA','BA')`은 모두 `7`입니다. A와 B가 이어지는 동안 하나씩 제거하며 순서는 상관없습니다.
