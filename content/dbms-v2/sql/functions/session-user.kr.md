---
type: dbms-v2
title: SESSION_USER
weight: 300
toc: true
hiddenNav: true
funcgroup: 세션
description: 접속에 사용한 계정 이름을 확인합니다. 연결 풀에서 요청이 어느 세션으로 전달됐는지 점검할 때 유용합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT SESSION_USER();
```

**이 입력의 결과 타입**  `VARCHAR`

현재 연결의 사용자·세션 또는 실행 시각에 따라 결과가 달라집니다.

함께 보기 · [CURRENT_USER](/kr/dbms-v2/sql/functions/current-user/) · [CURRENT_USER_ID](/kr/dbms-v2/sql/functions/current-user-id/) · [SESSION_USER_ID](/kr/dbms-v2/sql/functions/session-user-id/)

## 인자와 제약

같은 계열의 [CURRENT_USER](/kr/dbms-v2/sql/functions/current-user/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.
