---
type: dbms-v2
title: ARRAY_AT
weight: 211
toc: true
hiddenNav: true
funcgroup: 배열
description: 센서 배열의 위치 하나를 고릅니다. 0부터 세므로 두 번째 값은 위치 1입니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT ARRAY_AT([10,20,30], 1);
```

**이 입력의 결과 타입**  `INTEGER`

**예상 결과**  `20`

일반적인 배열 컬럼 조회에서는 `A[1]`처럼 인덱스를 직접 적을 수도 있습니다.

함께 보기 · [ARRAY_SLICE](/kr/dbms-v2/sql/functions/array-slice/) · [ARRAY_VALID_MASK](/kr/dbms-v2/sql/functions/array-valid-mask/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v9.0.0" >}}

`ARRAY_AT(a,i)`는 0부터 시작하는 위치의 원소를 반환하며 범위 밖에서 오류를 반환합니다.
`ARRAY_SLICE(a,start,count[,stride])`는 같은 원소 타입을 유지하며 지정한 개수만큼 선택합니다.
`ARRAY_VALID_MASK(a)`는 유효 원소를 낮은 비트부터 1로 표시하는 BINARY를 반환합니다.

[인자 범위와 예제](/kr/dbms-v2/sql/types/array/#array-functions)를 참고하십시오.
