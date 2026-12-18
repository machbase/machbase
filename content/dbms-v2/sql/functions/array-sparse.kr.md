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

**Machbase 9.0 Standard 실행 예제**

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
-- 이 이름의 테이블이 없는 실습 환경에서 한 번만 만듭니다.
CREATE LOG TABLE sensor_array (id INTEGER, channels INTEGER[4]);

-- 대상 컬럼에서 타입과 길이를 결정합니다.
INSERT INTO sensor_array (id, channels)
VALUES (1, ARRAY_SPARSE(0 => 10, 3 => 40));

-- 대상이 없는 표현식은 타입과 cardinality를 명시합니다.
SELECT ARRAY_SPARSE(INT32[4], 0 => 10, 3 => 40);

-- bracket 축약형은 가장 큰 position + 1로 cardinality를 추론합니다.
SELECT [1 => 12, 33 => 23];
SELECT id, channels[0], channels[1], channels[2], channels[3] FROM sensor_array;
```

마지막 조회의 1번 행에서 네 원소는 10, NULL, NULL, 40입니다.
대상 배열이 있는 대괄호 축약형은 대상 타입과 길이를 사용합니다. 독립된
표현식은 전체 값을 차례로 나열한 배열과 같은 방식으로 숫자 공통 타입을 구합니다.
가장 큰 위치에 1을 더해 길이를 정하므로 위치 33을 지정한 배열의 길이는 34입니다.

대상 타입이 없는 상태에서 원소가 모두 NULL이거나, 위치가 중복되거나 범위를 벗어나면
오류가 발생합니다. 실습을 마치면 직접 만든 테이블만 정리합니다.

```sql
DROP TABLE sensor_array;
```

 입력 방식과 SDK sparse 객체는
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms-v2/connect/data-input-load-export/array-append/)를
참고하십시오.
