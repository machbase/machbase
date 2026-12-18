---
type: dbms-v2
title: ARRAY_SPARSE
weight: 214
toc: true
hiddenNav: true
funcgroup: 배열
description: 신호가 존재하는 위치만 지정해 긴 숫자 배열을 만듭니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

{{< dbms_since "v9.0.0" >}} **9.0 Standard 실행 예제**



```sql
SELECT ARRAY_LENGTH(ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40));
```

**이 입력의 결과 타입**  `LONG`

**예상 결과**  `4`

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

{{< dbms_since "v8.7.0" >}}

`ARRAY_SPARSE`는 숫자 `ARRAY`에서 값이 있는 위치만 지정합니다. 위치는 0부터
시작하며, 생략한 위치는 element NULL입니다.

```sql
-- 대상 컬럼에서 타입과 cardinality를 결정합니다.
INSERT INTO sensor_array (id, channels)
VALUES (1, ARRAY_SPARSE(0 => 10, 3 => 40));

-- 대상이 없는 표현식은 타입과 cardinality를 명시합니다.
SELECT ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40);

-- bracket 축약형은 가장 큰 position + 1로 cardinality를 추론합니다.
SELECT [1 => 12, 33 => 23];
```

bracket 축약형은 대상 ARRAY가 있으면 대상 타입과 cardinality를 사용합니다. standalone
표현식이면 dense ARRAY와 같은 숫자 공통 타입을 사용하고 가장 큰 position에 1을 더해
cardinality를 정합니다. target 없는 all-NULL sparse, 중복 또는 범위 밖 position은
오류입니다. 입력 방식과 SDK sparse 객체는
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms-v2/connect/data-input-load-export/array-append/)를
참고하십시오.
