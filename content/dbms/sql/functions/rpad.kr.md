---
type: dbms
title: RPAD
weight: 297
toc: true
hiddenNav: true
funcgroup: 문자열
description: 문자열의 오른쪽을 지정한 문자로 채웁니다.
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT RPAD('S',4,'0');
```

**이 입력의 결과 타입**  `VARCHAR`

**예상 결과**  `S000`

함께 보기 · [LPAD](/kr/dbms/sql/functions/lpad/)

## 인자와 제약

같은 계열의 [LPAD](/kr/dbms/sql/functions/lpad/) 문서에서 인자 범위, 반환값과 관련 예제를 비교하세요.

유효한 UTF-8의 `SUBSTR` 위치와 길이, `LPAD`·`RPAD`의 목표 길이는 유니코드 코드 포인트 단위입니다. `LENGTH`는 저장 바이트 수입니다. [문자 위치 예제](/kr/dbms/sql/functions/instr/#reference)
잘못된 UTF-8은 바이트 기준으로 처리합니다. 문자 수를 맞춰도 VARCHAR 결과는 32,768바이트를 넘을 수 없습니다.
