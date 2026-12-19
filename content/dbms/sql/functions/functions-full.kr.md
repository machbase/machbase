---
type: dbms
title: 전체 함수 사전
weight: 70
toc: true
description: 여러 함수의 인자, NULL 처리와 지원 버전을 한 페이지에서 대조합니다. 바로 실행할 SQL은 함수별 예제에서 확인하세요.
aliases:
  - /dbms/reference/sql/functions/functions-full/
  - /dbms-9.0/reference/sql/functions/functions-full/
---

[이름과 용도별로 찾기](/kr/dbms/sql/functions/) · [함수 실습 준비](/kr/dbms/sql/functions/sample-data/)

{{< dbms_since >}}

## 이 사전에서 찾는 방법

- 하나의 숫자를 찾으면 [집계 함수 선택](/kr/dbms/sql/functions/aggregation/), 각 행에 직전 값을 붙이려면 [윈도 함수](#window-function)를 봅니다.
- `JSON` 안에서만 쓰는 키를 찾으면 [JSON 관련 함수](#json-related-function)와 경로 예제를 확인합니다.
- 실습에서 `Mach>`가 포함된 블록은 실행 기록입니다. `SQL만 복사`가 표시되면 프롬프트와 출력 행을 뺀 명령을 가져올 수 있습니다.
- `COUNT(*)`처럼 전체 행을 셀 때와 `COUNT(value)`처럼 유효한 값만 셀 때의 차이는 [공통 실습 데이터](/kr/dbms/sql/functions/sample-data/)에서 직접 비교합니다.

## 오류 처리

|오류 유형|코드|발생 조건|
|---|---|---|
|인자 타입 오류|`ERR-02036`, `ERR-02037`|숫자 타입이 아닌 값을 넣었거나 `PI`에 인자를 전달한 경우|
|실행 오류|`ERR-02317`|`SQRT`의 음수 입력, `MOD`의 0 나누기, `LOG`의 잘못된 밑/값, `EXP`/`POWER`의 범위 초과 등|

NULL 처리는 각 함수의 설명을 따릅니다. 선택 집계는 NULL을 제외하거나 선택된 NULL을 유지하는 함수별 규칙을 적용합니다.

## FIRST_NOT_NULL {#first_not_null}

{{< dbms-function-part "first-not-null" >}}

## LAST_NOT_NULL {#last_not_null}

{{< dbms-function-part "last-not-null" >}}

## ARG_MIN {#arg_min}

{{< dbms-function-part "arg-min" >}}

## ARG_MAX {#arg_max}

{{< dbms-function-part "arg-max" >}}

## KSUM {#ksum}

{{< dbms-function-part "ksum" >}}

## NSUM {#nsum}

{{< dbms-function-part "nsum" >}}

## ABS

{{< dbms-function-part "abs" >}}

## ADD_TIME

{{< dbms-function-part "add-time" >}}

<a id="approx_percentile-family"></a>
## APPROX_PERCENTILE

{{< dbms-function-part "approx-percentile" >}}

## ARRAY_LENGTH

{{< dbms-function-part "array-length" >}}

## ARRAY_AT / ARRAY_SLICE / ARRAY_VALID_MASK

{{< dbms-function-part "array-at" >}}

## ARRAY_SPARSE

{{< dbms-function-part "array-sparse" >}}

## AREA

{{< dbms-function-part "area" >}}

## AVG

{{< dbms-function-part "avg" >}}

## BITAND / BITOR

{{< dbms-function-part "bitand" >}}

## BLOB_TO_TEXT

{{< dbms-function-part "blob-to-text" >}}

## CAST

{{< dbms-function-part "cast" >}}

## COUNT

{{< dbms-function-part "count" >}}

## CUME_DIST

{{< dbms-function-part "cume-dist" >}}

<a id="current-session-user"></a>
<a id="current_user"></a>
<a id="session_user"></a>
<a id="current_user_id"></a>
<a id="session_user_id"></a>
## CURRENT_USER / SESSION_USER / CURRENT_USER_ID / SESSION_USER_ID

{{< dbms-function-part "current-user" >}}

## DATE_TRUNC

{{< dbms-function-part "date-trunc" >}}

## DATE_BIN

{{< dbms-function-part "date-bin" >}}

## DAYOFWEEK

{{< dbms-function-part "dayofweek" >}}

## DECODE

{{< dbms-function-part "decode" >}}

## EXTRACT_*

{{< dbms-function-part "extract-bit" >}}

## FIRST / LAST

{{< dbms-function-part "first" >}}

## FROM_TIMESTAMP

{{< dbms-function-part "from-timestamp" >}}

## FROM_UNIXTIME

{{< dbms-function-part "from-unixtime" >}}

## GROUP_CONCAT

{{< dbms-function-part "group-concat" >}}

## INSTR

{{< dbms-function-part "instr" >}}

## LEAST / GREATEST

{{< dbms-function-part "least" >}}

## LENGTH

{{< dbms-function-part "length" >}}

## LOWER

{{< dbms-function-part "lower" >}}

## LPAD / RPAD

{{< dbms-function-part "lpad" >}}

## LTRIM / RTRIM

{{< dbms-function-part "ltrim" >}}

## MAX

{{< dbms-function-part "max" >}}

## MEDIAN

{{< dbms-function-part "median" >}}

## MIN

{{< dbms-function-part "min" >}}

## NVL

{{< dbms-function-part "nvl" >}}

## NEXTVAL

{{< dbms-function-part "nextval" >}}

## ROUND

{{< dbms-function-part "round" >}}

## ROWNUM

{{< dbms-function-part "rownum" >}}

## SERIESNUM

{{< dbms-function-part "seriesnum" >}}

## STDDEV / STDDEV_POP

{{< dbms-function-part "stddev" >}}

## SUBSTR

{{< dbms-function-part "substr" >}}

## SUBSTRING_INDEX

{{< dbms-function-part "substring-index" >}}

## SUM

{{< dbms-function-part "sum" >}}

## SUMSQ

{{< dbms-function-part "sumsq" >}}

## SYSDATE / NOW

{{< dbms-function-part "sysdate" >}}

## TEXT_TO_BLOB

{{< dbms-function-part "text-to-blob" >}}

## TO_CHAR

{{< dbms-function-part "to-char" >}}

## TO_DATE

{{< dbms-function-part "to-date" >}}

## TO_DATE_SAFE

{{< dbms-function-part "to-date-safe" >}}

## TO_HEX

{{< dbms-function-part "to-hex" >}}

## TO_INET_STR

{{< dbms-function-part "to-inet-str" >}}

## TO_IPV4 / TO_IPV4_SAFE

{{< dbms-function-part "to-ipv4" >}}

## TO_IPV6 / TO_IPV6_SAFE

{{< dbms-function-part "to-ipv6" >}}

## TO_NUMBER / TO_NUMBER_SAFE

{{< dbms-function-part "to-number" >}}

## TOP_K

{{< dbms-function-part "top-k" >}}

## TO_TIMESTAMP

{{< dbms-function-part "to-timestamp" >}}

## TRUNC

{{< dbms-function-part "trunc" >}}

## TS_CHANGE_COUNT

{{< dbms-function-part "ts-change-count" >}}

## UNIX_TIMESTAMP

{{< dbms-function-part "unix-timestamp" >}}

## UPPER

{{< dbms-function-part "upper" >}}

## VARIANCE / VAR_POP

{{< dbms-function-part "variance" >}}

## YEAR / MONTH / DAY

{{< dbms-function-part "year" >}}

## ISNAN / ISINF

{{< dbms-function-part "isnan" >}}

## JSON_SET

{{< dbms-function-part "json-set" >}}

## JSON_SET_JSON

{{< dbms-function-part "json-set-json" >}}

## JSON_REMOVE

{{< dbms-function-part "json-remove" >}}

## PI()

{{< dbms-function-part "pi" >}}

## SQRT()

{{< dbms-function-part "sqrt" >}}

## POWER()

{{< dbms-function-part "power" >}}

## POW()

{{< dbms-function-part "pow" >}}

## LOG()

{{< dbms-function-part "log" >}}

## LN()

{{< dbms-function-part "ln" >}}

## EXP()

{{< dbms-function-part "exp" >}}

## FLOOR()

{{< dbms-function-part "floor" >}}

## CEIL()

{{< dbms-function-part "ceil" >}}

## SIN()

{{< dbms-function-part "sin" >}}

## SLOPE

{{< dbms-function-part "slope" >}}

## COS()

{{< dbms-function-part "cos" >}}

## TAN()

{{< dbms-function-part "tan" >}}

## MOD()

{{< dbms-function-part "mod" >}}

## MODE

{{< dbms-function-part "mode" >}}

<a id="p05-p10-p90-p95"></a>
## P05 / P10 / P90 / P95

{{< dbms-function-part "p05" >}}

<a id="percentile_cont-percentile_disc"></a>
## PERCENTILE_CONT / PERCENTILE_DISC

{{< dbms-function-part "percentile-cont" >}}

## QUANTILE

{{< dbms-function-part "quantile" >}}

## RAND()

{{< dbms-function-part "rand" >}}

## REGEXP_LIKE

{{< dbms-function-part "regexp-like" >}}

## REGEXP_INSTR

{{< dbms-function-part "regexp-instr" >}}

## REGEXP_SUBSTR

{{< dbms-function-part "regexp-substr" >}}

## REGEXP_REPLACE

{{< dbms-function-part "regexp-replace" >}}

<a id="support-type-of-built-in-function"></a>
## 내장 함수 지원 타입

BLOB_TO_TEXT와 TEXT_TO_BLOB 행은 첫 번째 데이터 인자 기준입니다. 표에 별도 열이 없는
BLOB/CLOB의 허용 여부와 필수 charset 인자는 해당 함수 절을 참고하십시오.

| |Short|Integer|Long|Float|Double|Varchar|Text|Ipv4|Ipv6|Datetime|Binary|
|--|--|--|--|--|--|--|--|--|--|--|--|
|ABS|o|o|o|o|o|x|x|x|x|x|x|
|ADD_TIME|x|x|x|x|x|x|x|x|x|o|x|
|APPROX_PERCENTILE / APPROX_MEDIAN / APPROX_P05 / APPROX_P10 / APPROX_P90 / APPROX_P95|o|o|o|o|o|x|x|x|x|x|x|
|AREA|o|o|o|o|o|x|x|x|x|x|x|
|AVG|o|o|o|o|o|x|x|x|x|x|x|
|BITAND / BITOR|o|o|o|x|x|x|x|x|x|x|x|
|BLOB_TO_TEXT|x|x|x|x|x|x|x|x|x|x|o|
|COUNT|o|o|o|o|o|o|x|o|o|o|x|
|CUME_DIST|o|o|o|o|o|x|x|x|x|x|x|
|DATE_TRUNC|x|x|x|x|x|x|x|x|x|o|x|
|DECODE|o|o|o|o|o|o|x|o|x|o|x|
|FIRST / LAST|o|o|o|o|o|o|x|o|o|o|x|
|FROM_TIMESTAMP|o|o|o|o|o|x|x|x|x|x|x|
|FROM_UNIXTIME|o|o|o|o|o|x|x|x|x|x|x|
|GROUP_CONCAT|o|o|o|o|o|o|x|o|o|o|x|
|INSTR|x|x|x|x|x|o|o|x|x|x|x|
|LEAST / GREATEST|o|o|o|o|o|o|x|x|x|x|x|
|LENGTH|x|x|x|x|x|o|o|x|x|x|o|
|LOWER|x|x|x|x|x|o|x|x|x|x|x|
|LPAD / RPAD|x|x|x|x|x|o|x|x|x|x|x|
|LTRIM / RTRIM|x|x|x|x|x|o|x|x|x|x|x|
|MAX|o|o|o|o|o|o|x|o|o|o|x|
|MEDIAN|o|o|o|o|o|x|x|x|x|x|x|
|MIN|o|o|o|o|o|o|x|o|o|o|x|
|MODE|o|o|o|o|o|x|x|x|x|x|x|
|NVL|x|x|x|x|x|o|x|o|x|x|x|
|P05 / P10 / P90 / P95|o|o|o|o|o|x|x|x|x|x|x|
|PERCENTILE_CONT / PERCENTILE_DISC|o|o|o|o|o|x|x|x|x|x|x|
|QUANTILE|o|o|o|o|o|x|x|x|x|x|x|
|REGEXP_LIKE|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_INSTR|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_SUBSTR|x|x|x|x|x|o|x|x|x|x|x|
|REGEXP_REPLACE|x|x|x|x|x|o|x|x|x|x|x|
|SLOPE|o|o|o|o|o|x|x|x|x|x|x|
|TOP_K|o|o|o|o|o|x|x|x|x|x|x|
|ROUND|o|o|o|o|o|x|x|x|x|x|x|
|ROWNUM|o|o|o|o|o|o|o|o|o|o|o|
|SERIESNUM|o|o|o|o|o|o|o|o|o|o|o|
|STDDEV / STDDEV_POP|o|o|o|o|o|x|x|x|x|x|x|
|SUBSTR|x|x|x|x|x|o|x|x|x|x|x|
|SUBSTRING_INDEX|x|x|x|x|x|o|o|x|x|x|x|
|SUM|o|o|o|o|o|x|x|x|x|x|x|
|SYSDATE / NOW|x|x|x|x|x|x|x|x|x|x|x|
|TO_CHAR|o|o|o|o|o|o|x|o|o|o|x|
|TO_DATE / TO_DATE_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TEXT_TO_BLOB|x|x|x|x|x|o|o|x|x|x|x|
|TO_HEX|o|o|o|o|o|o|o|o|o|o|o|
|TO_INET_STR|x|x|x|x|x|x|x|o|x|x|x|
|TO_IPV4 / TO_IPV4_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_IPV6 / TO_IPV6_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_NUMBER / TO_NUMBER_SAFE|x|x|x|x|x|o|x|x|x|x|x|
|TO_TIMESTAMP|x|x|x|x|x|x|x|x|x|o|x|
|TRUNC|o|o|o|o|o|x|x|x|x|x|x|
|TS_CHANGE_COUNT|o|o|o|o|o|x|x|o|o|o|x|
|UNIX_TIMESTAMP|x|x|x|x|x|x|x|x|x|o|x|
|UPPER|x|x|x|x|x|o|x|x|x|x|x|
|VARIANCE / VAR_POP|o|o|o|o|o|x|x|x|x|x|x|
|YEAR / MONTH / DAY|x|x|x|x|x|x|x|x|x|o|x|
|ISNAN / ISINF|o|o|o|o|o|x|x|x|x|x|x|


<a id="json-related-function"></a>
## JSON 관련 함수

온도 값이 없는 열을 다른 데이터로 채울 때는 **경로가 없을 때의 동작**을 먼저 선택하세요.
`JSON_EXTRACT`로 없는 키를 지정하면 `ERR-00501`이 발생합니다. 같은 상황에서
`JSON_EXTRACT_STRING`과 숫자 추출 함수는 NULL을 돌려줍니다. 경로 자체가 있는지 알고 싶다면
`JSON_TYPEOF`를 확인하세요. 아래 `jsontbl` 예제에서 네 번째 행에는 `name` 키가 없어 `None`이 표시됩니다.

JSON 객체 안의 참과 거짓을 `JSON_EXTRACT`로 추출하면 각각 `true`, `false` 문자열입니다.
한편 `JSON_IS_VALID`는 문서가 유효한지 숫자 1과 0으로 구분합니다.

|함수명|설명|비고|
|--|--|--|
|JSON_EXTRACT(JSON column name, 'json path')|값을 문자열 타입으로 반환합니다.<br>(값이 없으면 ERROR를 반환합니다.)| - JSON object or array : 모든 객체를 문자열로 변환해 반환합니다.<br> - String type : 그대로 반환합니다.<br> - Numeric type : 문자열로 변환해 반환합니다.<br> - boolean type : `true` 또는 `false`를 반환합니다.|
|JSON_EXTRACT_DOUBLE(JSON column name, 'json path')|값을 64비트 double 타입으로 반환합니다.<br>(값이 없으면 NULL을 반환합니다.)| - JSON object or array : NULL을 반환합니다.<br> - String type : 변환 가능하면 변환해 반환하고, 불가능하면 NULL을 반환합니다.<br> - Numeric type : 64비트 실수로 반환합니다.<br> - boolean type : \"True\"는 1.0, \"False\"는 0.0으로 반환합니다.|
|JSON_EXTRACT_INTEGER(JSON column name, 'json path')|값을 64비트 정수 타입으로 반환합니다.<br>(값이 없으면 NULL을 반환합니다.)| - JSON object or array : NULL을 반환합니다.<br> - String type : 변환 가능하면 변환해 반환하고, 불가능하면 NULL을 반환합니다.<br> - Numeric type : 64비트 정수로 반환합니다.<br> - boolean type : \"True\"는 1, \"False\"는 0으로 반환합니다.|
|JSON_EXTRACT_STRING(JSON column name, 'json path')|값을 문자열 타입으로 반환합니다.<br>(값이 없으면 NULL을 반환합니다.)<br>연산자(→)와 동일한 결과를 반환합니다.| - JSON object or array : 모든 객체를 문자열로 변환해 반환합니다.<br> - String type : 그대로 반환합니다. <br> - Numeric type : 문자열로 변환해 반환합니다. <br> - boolean type : `true` 또는 `false`를 반환합니다.|
|JSON_SET(json_doc, path, scalar)|지정한 경로에 SQL scalar 값을 JSON scalar로 저장한 새 JSON 문서를 반환합니다.| - `path` 는 full JSONPath를 사용합니다.<br> - `NULL` 값은 JSON `null` 로 저장됩니다.<br> - object 경로만 지원합니다.|
|JSON_SET_JSON(json_doc, path, json_text)|지정한 경로에 JSON 문자열을 object 또는 array subtree로 저장한 새 JSON 문서를 반환합니다.| - `path` 는 full JSONPath를 사용합니다.<br> - 세 번째 인자가 SQL `NULL` 이면 결과는 SQL `NULL` 입니다.<br> - 유효하지 않은 JSON 문자열은 오류가 발생합니다.|
|JSON_REMOVE(json_doc, path)|지정한 경로의 멤버 또는 subtree를 제거한 새 JSON 문서를 반환합니다.| - `path` 는 full JSONPath를 사용합니다.<br> - 존재하지 않는 경로는 no-op 입니다.<br> - `JSON_REMOVE(..., '$')` 는 허용되지 않습니다.|
|JSON_IS_VALID('json string')|json 문자열이 형식에 맞는지 확인합니다.| - 0 : False<br> - 1 : True|
|JSON_TYPEOF(JSON column name, 'json path')|값의 타입을 반환합니다.| - None : 키가 존재하지 않음<br> - Object : Object 타입<br> - Integer : 정수 타입<br> - Real : 실수 타입<br> - String : 문자열 타입<br> - True/False : Boolean<br> - Array : Array 타입<br> - Null : NULL|

```sql
Mach> CREATE LOG TABLE jsontbl (name VARCHAR(20), jval JSON);
Created successfully.

Mach> INSERT INTO jsontbl VALUES('name1', '{"name":"test1"}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name2', '{"name":"test2", "value":123}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name3', '{"name":{"class1": "test3"}}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name4', '{"myarray": [1, 2, 3, 4]}');
1 row(s) inserted.
Mach> INSERT INTO jsontbl VALUES('name5', '{"name":"error"');
[ERR-02233: Error occurred at column (2): (Error in json load.)]

Mach> SELECT name, JSON_EXTRACT_STRING(jval, '$.name') FROM jsontbl;
name                  JSON_EXTRACT_STRING(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 {"class1": "test3"}
name2                 test2
name1                 test1
[4] row(s) selected.

Mach> SELECT name, JSON_EXTRACT_INTEGER(jval, '$.myarray[1]') FROM jsontbl;
name                  JSON_EXTRACT_INTEGER(jval, '$.myarray[1]')
--------------------------------------------------------------------
name4                 2
name3                 NULL
name2                 NULL
name1                 NULL
[4] row(s) selected.

Mach> SELECT name, JSON_TYPEOF(jval, '$.name') FROM jsontbl;
name                  JSON_TYPEOF(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 None
name3                 Object
name2                 String
name1                 String
[4] row(s) selected.
```


<a id="json-operator"></a>
## JSON 연산자

`->` 연산자는 JSON 데이터의 객체에 접근할 때 사용합니다.

JSON_EXTRACT_STRING 함수와 동일한 결과를 반환합니다.

```sql
json_col -> 'json path'
```

JSON 컬럼의 멤버 값은 JSONPath를 사용하는 `->` 연산자와 dot 축약 문법으로 접근할 수 있습니다.

```sql
-- JSONPath arrow 문법
jval->'$.sensor.temperature'

-- JSON dot 축약 문법
jval.sensor.temperature
```

두 표현식은 같은 JSON 값을 조회합니다. 기존 `->` 연산자는 계속 사용할 수 있으며, dot 문법은 같은 값을 더 짧게 표현하기 위한 추가 문법입니다.

```sql
Mach> SELECT name, jval->'$.name' FROM jsontbl;
name                  JSON_EXTRACT_STRING(jval, '$.name')
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 {"class1": "test3"}
name2                 test2
name1                 test1
[4] row(s) selected.

Mach> SELECT name, jval->'$.myarray[1]' FROM jsontbl;
name                  JSON_EXTRACT_INTEGER(jval, '$.myarray[1]')
--------------------------------------------------------------------
name4                 2
name3                 NULL
name2                 NULL
name1                 NULL
[4] row(s) selected.

Mach> SELECT name, jval->'$.name.class1' FROM jsontbl;
name                  jval->'$.name.class1'
-----------------------------------------------------------------------------------------------------------
name4                 NULL
name3                 test3
name2                 NULL
name1                 NULL
[4] row(s) selected
```

### JSONPath arrow 문법

arrow 문법은 JSONPath 문자열을 사용합니다.

```sql
jval->'$.name'
jval->'$.sensor.temperature'
jval->'$.items[0].name'
```

대괄호를 사용해 JSON key를 직접 지정할 수도 있습니다. key 이름에 점(`.`)이 포함된 경우에는 대괄호 문법을 사용합니다.

```sql
-- key 이름이 a.b인 경우
jval->'$["a.b"]'
jval->'$[a.b]'

-- 여러 단계 key를 대괄호로 지정
jval->'$[Plant1][Line1][Temperature]'

-- 점이 포함된 하나의 key 이름
jval->'$[Plant1.Line1.Temperature]'
```

`$[Plant1.Line1.Temperature]`는 `Plant1.Line1.Temperature`라는 하나의 key를 찾습니다. `Plant1`, `Line1`, `Temperature`를 단계별 key로 찾으려면 `$[Plant1][Line1][Temperature]` 또는 `$.Plant1.Line1.Temperature`를 사용합니다.

key 이름에 특수 문자나 점이 포함된 경우에는 다음처럼 따옴표가 있는 bracket 문법을 권장합니다.

```sql
jval->'$["a.b"]["c.d"]["e.f"]'
```

다음 문법은 지원하지 않습니다.

```sql
jval->'$."a.b"'
```

### JSON dot 축약 문법

JSON 컬럼 뒤에 멤버 이름을 붙여 JSON 값을 조회할 수 있습니다.

```sql
-- 단일 멤버
jval.name

-- 중첩 멤버
jval.sensor.temperature

-- 배열 index
jval.items[0].name

-- 특수 문자가 포함된 key
jval.items[0]."product-id"
```

dot 문법에서 double quote로 감싼 key는 대소문자와 특수 문자를 그대로 사용합니다.

```sql
SELECT name, jval."Camel-Key", jval.items[0]."product-id"
  FROM jsontbl
 ORDER BY name;
```

### WHERE 절 타입 비교

JSON 멤버 접근 결과는 조회할 때 문자열처럼 표시됩니다. 그러나 `WHERE` 절에서 숫자 타입 값과 비교하면 JSON 값을 숫자로 파싱해 숫자 비교를 수행합니다.

```sql
SELECT name
  FROM jsontbl
 WHERE jval->'$.value' > 100
 ORDER BY name;

SELECT name
  FROM jsontbl
 WHERE jval.value BETWEEN 10 AND 30
 ORDER BY name;

SELECT name
  FROM jsontbl
 WHERE jval.value IN (10, 20, 30)
 ORDER BY name;
```

지원되는 비교는 다음과 같습니다.

- JSON integer 값과 SQL integer 값 비교
- JSON real/double 값과 SQL numeric 값 비교
- JSON 숫자 문자열과 SQL numeric 값 비교
- JSON boolean 값과 문자열 `'true'`, `'false'` 비교
- `=`, `<>`, `<`, `<=`, `>`, `>=`, `BETWEEN`, literal `IN (...)`

SQL integer 값과 비교하는 경우 JSON integer는 정수로 비교하므로 `9007199254740992`와 `9007199254740993`처럼 double 정밀도 범위를 넘는 값도 서로 다른 값으로 비교할 수 있습니다.

문자 타입 값과 비교하면 기존처럼 문자열 비교를 수행합니다.

```sql
SELECT name
  FROM jsontbl
 WHERE jval->'$.name' = 'test1'
 ORDER BY name;
```

숫자 비교에서 JSON 값이 숫자로 해석될 수 없으면 조건에 매칭되지 않습니다. 오류로 처리하지 않습니다. 일반 `VARCHAR` 컬럼과 숫자 값의 비교 정책은 변경되지 않으며, 숫자 자동 비교는 JSON 멤버 접근식에만 적용됩니다.

### 이름 해석 규칙

일반 SQL의 컬럼 이름 해석이 JSON dot 해석보다 우선합니다.

```sql
SELECT t.jval.name
  FROM jsontbl t;
```

위 표현식은 먼저 일반 컬럼 이름으로 해석을 시도합니다. 일반 컬럼으로 해석되지 않고 `jval`이 JSON 컬럼이면 `jval.name`을 JSON 멤버 접근으로 처리합니다.

JSON dot 접근은 JSON 컬럼을 기준으로만 사용할 수 있습니다.

```sql
-- 지원하지 않음
(jval->'$.sensor').temperature
name.member
```

### 제한 사항

다음 문법은 지원하지 않습니다.

- wildcard: `jval.items[*].name`
- recursive descent: `jval..name`
- filter expression: `jval.items[?(@.price > 10)]`
- negative array index: `jval.items[-1]`
- single quoted key: `jval.'product-id'`
- dot 문법과 arrow 문법 혼합: `jval.items->'$.name'`
- JSON 컬럼이 아닌 컬럼의 dot 접근: `name.member`
- 임의 expression 뒤의 dot 접근: `(jval->'$.sensor').temperature`
- quoted member arrow path: `jval->'$."a.b"'`

`IN (SELECT ...)` 형태의 subquery `IN`에서는 JSON 멤버 값의 숫자 자동 비교를 지원하지 않습니다. literal `IN (...)`을 사용합니다.

<a id="window-function"></a>
## 윈도우 함수

센서별로 어제의 값과 오늘의 값을 비교할 때는 날짜 순서가 필요합니다.
윈도 함수는 행을 하나로 합치지 않고 각 행 옆에 이전 값·다음 값·순위 같은 결과를 표시합니다.
아래에서 같은 `name`의 값 1, 2, 3을 `dt` 순으로 읽으면 결과가 이렇게 달라집니다.

| 일자 | 값 | LAG로 읽은 앞 행 | LEAD로 읽은 뒤 행 |
|---|---:|---:|---:|
| 1일 | 1 | NULL | 2 |
| 2일 | 2 | 1 | 3 |
| 3일 | 3 | 2 | NULL |

윈도 함수는 SELECT 문에서 사용합니다. 결과로 행을 걸러낼 때는
[계산과 필터를 두 단계로 분리](/kr/dbms/sql/syntax/window-function-over-syntax/)하세요.

### 윈도우 함수 구문

윈도우 함수는 반드시 OVER 절을 포함합니다.

```
WINDOW_FUNCTION (ARGUMENTS) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

* WINDOW_FUNCTION: 윈도우 함수 이름
* ARGUMENTS: 함수에 따라 0~N개의 인자를 지정할 수 있습니다.
* PARTITION BY clause: 전체 집합을 기준에 따라 작은 그룹으로 나눕니다. (생략 가능)
* `ORDER BY`는 파티션 안의 순서입니다. 생략 가능 여부는 함수마다 다릅니다. 예를 들어 `NTILE`에는 필수입니다.

### 윈도우 함수 목록

#### LAG

Machbase 9.0 Standard Edition에서는 `PARTITION BY topic`에 TEXT 컬럼을 직접 지정할 수 있습니다.
[MQTT 토픽별 변화량](/kr/dbms/sql/syntax/window-function-over-syntax/#mqtt-lag)

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 현재 값에서 직전 값을 빼면 변화량입니다.
`value - LAG(value, 1) OVER (PARTITION BY name ORDER BY time)`
[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms/sql/syntax/window-function-over-syntax/#window-expressions)

파티션별 윈도우에서 이전 N번째 행의 값을 가져옵니다.

가져올 행이 없으면 NULL을 반환합니다.

```
LAG(column_name, N) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

```sql
Mach> CREATE LOG TABLE lag_table (name varchar(10), dt datetime, value INTEGER);
Created successfully.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-01'), 1);
1 row(s) inserted.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-02'), 2);
1 row(s) inserted.

Mach> INSERT INTO lag_table VALUES('name1', TO_DATE('2024-01-03'), 3);
1 row(s) inserted.

-- 이름별로 묶고 날짜순으로 정렬해 앞의 값을 읽습니다.
Mach> SELECT name, dt, value, LAG(value, 1) OVER(PARTITION BY name ORDER BY dt) FROM lag_table;
name        dt                              value       LAG(value, 1)
---------------------------------------------------------------------------
name1       2024-01-01 00:00:00 000:000:000 1           NULL
name1       2024-01-02 00:00:00 000:000:000 2           1
name1       2024-01-03 00:00:00 000:000:000 3           2
[3] row(s) selected.
```


#### LEAD

Machbase 9.0 Standard Edition에서는 `PARTITION BY topic`에 TEXT 컬럼을 직접 지정할 수 있습니다.
[토픽별 이전·다음 행과 순위](/kr/dbms/sql/syntax/window-function-over-syntax/#topic-ranks)

Machbase 9.0 Standard Edition에서 윈도 결과를 SELECT 식에 바로 쓸 수 있습니다. 다음 값에서 현재 값을 뺍니다. 마지막 행은 다음 값이 없어
NULL입니다. `LEAD(value, 1) OVER (PARTITION BY name ORDER BY time) - value`
[SELECT 결과 식에서 윈도 함수 사용하기](/kr/dbms/sql/syntax/window-function-over-syntax/#window-expressions)

파티션별 윈도우에서 N번째 다음 행의 값을 가져옵니다.

가져올 행이 없으면 NULL을 반환합니다.

```
LEAD(column_name, N) OVER ([PARTITION BY column_name] [ORDER BY column_name])
```

```sql
Mach> CREATE LOG TABLE lead_table (name varchar(10), dt datetime, value INTEGER);
Created successfully.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-01'), 1);
1 row(s) inserted.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-02'), 2);
1 row(s) inserted.

Mach> INSERT INTO lead_table VALUES('name1', TO_DATE('2024-01-03'), 3);
1 row(s) inserted.

-- 이름별로 묶고 날짜순으로 정렬해 뒤의 값을 읽습니다.
Mach> SELECT name, dt, value, LEAD(value, 1) OVER(PARTITION BY name ORDER BY dt) FROM lead_table;
name        dt                              value       LEAD(value, 1)
----------------------------------------------------------------------------
name1       2024-01-01 00:00:00 000:000:000 1           2
name1       2024-01-02 00:00:00 000:000:000 2           3
name1       2024-01-03 00:00:00 000:000:000 3           NULL
[3] row(s) selected.
```


#### NTILE

`NTILE(n)`은 정렬된 행을 가능한 균등하게 `n`개의 버킷으로 나누고, 각 행이 속한 버킷 번호를 반환합니다.

```
NTILE(n) OVER ([PARTITION BY column_name] ORDER BY column_name)
```

- `n`은 양의 상수여야 합니다.
- `OVER (...)` 안의 `ORDER BY`는 필수입니다.
- 행 수가 균등하게 나누어지지 않으면 앞쪽 버킷이 한 행씩 더 가집니다.

점수 여섯 개를 네 그룹으로 나누는 예입니다. 빈 실습 DB에서 다음 문장을 순서대로 실행합니다.

```sql
CREATE LOG TABLE V2RX_EXAM (user_id INTEGER, score INTEGER);
INSERT INTO V2RX_EXAM VALUES (1, 10);
INSERT INTO V2RX_EXAM VALUES (2, 20);
INSERT INTO V2RX_EXAM VALUES (3, 30);
INSERT INTO V2RX_EXAM VALUES (4, 40);
INSERT INTO V2RX_EXAM VALUES (5, 50);
INSERT INTO V2RX_EXAM VALUES (6, 60);

SELECT user_id, score, NTILE(4) OVER (ORDER BY score) AS score_band
FROM V2RX_EXAM
ORDER BY score;
```

| 그룹 | 점수 | 인원 |
|---:|---|---:|
| 1 | 10, 20 | 2 |
| 2 | 30, 40 | 2 |
| 3 | 50 | 1 |
| 4 | 60 | 1 |

첫 두 그룹에 한 행씩 더 배정됩니다. 실습이 끝나면 직접 만든 테이블만 정리하세요.

```sql
DROP TABLE V2RX_EXAM;
```

## 시계열 선택 윈도 함수 {#subsample-functions}

{{< dbms_since "v9.0.0" >}}

- [LTTB(timestamp, value, target[, gap])](/kr/dbms/sql/functions/subsample/#lttb)는 삼각형 면적으로 굴곡을 선택합니다. gap으로 나눈 구간의 양끝을 보존하면 target을 넘을 수 있습니다.
- [MINMAX(timestamp, value, target)](/kr/dbms/sql/functions/subsample/#minmax)는 시간 구간별 최소와 최대 원본 행을 선택합니다. 끝 관측을 반드시 보존하지 않습니다.
- [M4(timestamp, value, target)](/kr/dbms/sql/functions/subsample/#m4)는 구간별 시작, 종료, 최소, 최대 행을 선택하고 같은 행은 한 번만 남깁니다.
- [UNIFORM(target)](/kr/dbms/sql/functions/subsample/#uniform)는 값과 관계없이 행 위치를 고르게 선택합니다. target 이하 입력은 모두 보존하며 양끝을 포함합니다.
- [CADENCE(stride[, seed])](/kr/dbms/sql/functions/subsample/#cadence)는 행 간격으로 선택합니다. 생략 seed의 offset은 0이며 마지막 행도 보존합니다. stride가 입력 수보다 크면 첫 행만 선택합니다.
- [SDT(timestamp, value, compdev)](/kr/dbms/sql/functions/subsample/#sdt)는 값 단위의 허용 편차로 직선 구간의 관측을 줄입니다. 기본 RESPECT NULLS이며 IGNORE NULLS도 지정할 수 있습니다.

각 함수는 OVER의 정렬 입력에서 행별 선택 여부 BOOL을 반환합니다. 호출 인자, 범위, NULL 규칙과
[전체 BNF](/kr/dbms/sql/syntax/subsample-syntax/)를 참고하십시오.

## 기준 시각 선택

{{< dbms_since "v9.0.0" >}}

트랜잭션 시작은 CURRENT_TIMESTAMP, 문장 시작은 STATEMENT_TIMESTAMP(), 평가 시점은 CLOCK_TIMESTAMP()를 사용하세요.
UTC_DATE(), UTC_TIME(), UTC_TIMESTAMP()는 UTC 기준입니다.

[날짜와 시간 함수](/kr/dbms/sql/functions/datetime/#clocks)
