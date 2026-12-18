---
type: dbms-v2
title: ARRAY_LENGTH
weight: 212
toc: true
hiddenNav: true
funcgroup: 배열
description: 배열의 선언 상한과 실제 원소 수를 구분합니다. 중간의 NULL 원소도 길이에 포함됩니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT ARRAY_LENGTH(ARRAY[10,NULL,30]);
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `3`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}}

`ARRAY_LENGTH(array_value)`는 숫자 ARRAY의 실제 길이를 LONG으로 반환합니다.

```sql
SELECT ARRAY_LENGTH(ARRAY[10, NULL, 30]);
-- 3
```

빈 배열은 0이며 모든 원소가 NULL인 배열은 실제 길이를 반환합니다. 배열 전체가 NULL이면 NULL이며, 타입
정보가 없는 `ARRAY_LENGTH(NULL)`은 오류입니다. 자세한 ARRAY 문법과 제약은
[숫자 ARRAY 타입](/kr/dbms-v2/sql/types/array/)을 참고하십시오.
