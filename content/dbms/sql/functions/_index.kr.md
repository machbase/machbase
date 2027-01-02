---
type: dbms
title: 함수 찾기
weight: 30
toc: true
description: 계산하려는 값이나 함수 이름으로 찾고, 짧은 SQL을 실행해 입력과 결과 타입을 대조합니다.
aliases:
  - /dbms/reference/sql/functions/
  - /dbms-9.0/reference/sql/functions/
---

{{< dbms_since >}}

**SQL 함수**는 입력값으로부터 결과를 계산합니다. 예를 들어 `ABS`는 각 행에서 값의 절댓값을 구하고,
`AVG`는 여러 행의 평균을 구합니다. 함수를 선택할 때는 어떤 타입을 인자로 받는지, NULL을 어떻게 처리하는지,
결과가 행별로 나오는지 그룹별로 나오는지 확인하세요.

목록에서 함수 이름을 선택하면 입력 예, SQL, 결과 타입을 볼 수 있습니다.
첫 예제의 **9.0 Standard**는 실행 환경을 나타냅니다. 각 기능이 처음 지원된 버전과 변경 이력은
문법 설명의 버전 표지를 확인하세요.
[공통 실습 데이터](/kr/dbms/sql/functions/sample-data/)를 한 번 준비해 집계와 윈도 함수의 차이를 비교하세요.

{{< dbms-finder >}}

## 이름으로 찾기 {#by-name}

### JSON

[JSON_REMOVE](/kr/dbms/sql/functions/json-remove/) · [JSON_SET](/kr/dbms/sql/functions/json-set/) · [JSON_SET_JSON](/kr/dbms/sql/functions/json-set-json/)

### 날짜와 시각

[ADD_TIME](/kr/dbms/sql/functions/add-time/) · [DATE_BIN](/kr/dbms/sql/functions/date-bin/) · [DATE_TRUNC](/kr/dbms/sql/functions/date-trunc/) · [DAY](/kr/dbms/sql/functions/day/) · [DAYOFWEEK](/kr/dbms/sql/functions/dayofweek/) · [FROM_TIMESTAMP](/kr/dbms/sql/functions/from-timestamp/) · [FROM_UNIXTIME](/kr/dbms/sql/functions/from-unixtime/) · [MONTH](/kr/dbms/sql/functions/month/) · [NOW](/kr/dbms/sql/functions/now/) · [SYSDATE](/kr/dbms/sql/functions/sysdate/) · [TO_DATE](/kr/dbms/sql/functions/to-date/) · [TO_DATE_SAFE](/kr/dbms/sql/functions/to-date-safe/) · [TO_TIMESTAMP](/kr/dbms/sql/functions/to-timestamp/) · [UNIX_TIMESTAMP](/kr/dbms/sql/functions/unix-timestamp/) · [YEAR](/kr/dbms/sql/functions/year/)

### 문자열

[INSTR](/kr/dbms/sql/functions/instr/) · [LENGTH](/kr/dbms/sql/functions/length/) · [LOWER](/kr/dbms/sql/functions/lower/) · [LPAD](/kr/dbms/sql/functions/lpad/) · [LTRIM](/kr/dbms/sql/functions/ltrim/) · [RPAD](/kr/dbms/sql/functions/rpad/) · [RTRIM](/kr/dbms/sql/functions/rtrim/) · [SUBSTR](/kr/dbms/sql/functions/substr/) · [SUBSTRING_INDEX](/kr/dbms/sql/functions/substring-index/) · [UPPER](/kr/dbms/sql/functions/upper/)

### 배열

[ARRAY_AT](/kr/dbms/sql/functions/array-at/) · [ARRAY_LENGTH](/kr/dbms/sql/functions/array-length/) · [ARRAY_SLICE](/kr/dbms/sql/functions/array-slice/) · [ARRAY_SPARSE](/kr/dbms/sql/functions/array-sparse/) · [ARRAY_VALID_MASK](/kr/dbms/sql/functions/array-valid-mask/)

### 변환

[BLOB_TO_TEXT](/kr/dbms/sql/functions/blob-to-text/) · [CAST](/kr/dbms/sql/functions/cast/) · [EXTRACT_BIT](/kr/dbms/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/kr/dbms/sql/functions/extract-le-bit/) · [EXTRACT_LE_LONG](/kr/dbms/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/kr/dbms/sql/functions/extract-le-ulong/) · [EXTRACT_LONG](/kr/dbms/sql/functions/extract-long/) · [EXTRACT_ULONG](/kr/dbms/sql/functions/extract-ulong/) · [TEXT_TO_BLOB](/kr/dbms/sql/functions/text-to-blob/) · [TO_CHAR](/kr/dbms/sql/functions/to-char/) · [TO_HEX](/kr/dbms/sql/functions/to-hex/) · [TO_INET_STR](/kr/dbms/sql/functions/to-inet-str/) · [TO_IPV4](/kr/dbms/sql/functions/to-ipv4/) · [TO_IPV4_SAFE](/kr/dbms/sql/functions/to-ipv4-safe/) · [TO_IPV6](/kr/dbms/sql/functions/to-ipv6/) · [TO_IPV6_SAFE](/kr/dbms/sql/functions/to-ipv6-safe/) · [TO_NUMBER](/kr/dbms/sql/functions/to-number/) · [TO_NUMBER_SAFE](/kr/dbms/sql/functions/to-number-safe/)

### 세션

[CURRENT_USER](/kr/dbms/sql/functions/current-user/) · [CURRENT_USER_ID](/kr/dbms/sql/functions/current-user-id/) · [NEXTVAL](/kr/dbms/sql/functions/nextval/) · [SESSION_USER](/kr/dbms/sql/functions/session-user/) · [SESSION_USER_ID](/kr/dbms/sql/functions/session-user-id/)

### 수학

[ABS](/kr/dbms/sql/functions/abs/) · [BITAND](/kr/dbms/sql/functions/bitand/) · [BITOR](/kr/dbms/sql/functions/bitor/) · [CEIL](/kr/dbms/sql/functions/ceil/) · [COS](/kr/dbms/sql/functions/cos/) · [EXP](/kr/dbms/sql/functions/exp/) · [FLOOR](/kr/dbms/sql/functions/floor/) · [LN](/kr/dbms/sql/functions/ln/) · [LOG](/kr/dbms/sql/functions/log/) · [MOD](/kr/dbms/sql/functions/mod/) · [PI](/kr/dbms/sql/functions/pi/) · [POW](/kr/dbms/sql/functions/pow/) · [POWER](/kr/dbms/sql/functions/power/) · [RAND](/kr/dbms/sql/functions/rand/) · [ROUND](/kr/dbms/sql/functions/round/) · [SIN](/kr/dbms/sql/functions/sin/) · [SQRT](/kr/dbms/sql/functions/sqrt/) · [TAN](/kr/dbms/sql/functions/tan/) · [TRUNC](/kr/dbms/sql/functions/trunc/)

### 순번과 구간

[DENSE_RANK](/kr/dbms/sql/functions/dense-rank/) · [FIRST_VALUE](/kr/dbms/sql/functions/first-value/) · [LAG](/kr/dbms/sql/functions/lag/) · [LAST_VALUE](/kr/dbms/sql/functions/last-value/) · [LEAD](/kr/dbms/sql/functions/lead/) · [NTILE](/kr/dbms/sql/functions/ntile/) · [RANK](/kr/dbms/sql/functions/rank/) · [ROWNUM](/kr/dbms/sql/functions/rownum/) · [ROW_NUMBER](/kr/dbms/sql/functions/row-number/) · [SERIESNUM](/kr/dbms/sql/functions/seriesnum/)

### 정규식

[REGEXP_INSTR](/kr/dbms/sql/functions/regexp-instr/) · [REGEXP_LIKE](/kr/dbms/sql/functions/regexp-like/) · [REGEXP_REPLACE](/kr/dbms/sql/functions/regexp-replace/) · [REGEXP_SUBSTR](/kr/dbms/sql/functions/regexp-substr/)

### 조건과 NULL

[DECODE](/kr/dbms/sql/functions/decode/) · [GREATEST](/kr/dbms/sql/functions/greatest/) · [ISINF](/kr/dbms/sql/functions/isinf/) · [ISNAN](/kr/dbms/sql/functions/isnan/) · [LEAST](/kr/dbms/sql/functions/least/) · [NVL](/kr/dbms/sql/functions/nvl/)

### 집계

[APPROX_MEDIAN](/kr/dbms/sql/functions/approx-median/) · [APPROX_P05](/kr/dbms/sql/functions/approx-p05/) · [APPROX_P10](/kr/dbms/sql/functions/approx-p10/) · [APPROX_P90](/kr/dbms/sql/functions/approx-p90/) · [APPROX_P95](/kr/dbms/sql/functions/approx-p95/) · [APPROX_PERCENTILE](/kr/dbms/sql/functions/approx-percentile/) · [AREA](/kr/dbms/sql/functions/area/) · [ARG_MAX](/kr/dbms/sql/functions/arg-max/) · [ARG_MIN](/kr/dbms/sql/functions/arg-min/) · [AVG](/kr/dbms/sql/functions/avg/) · [COUNT](/kr/dbms/sql/functions/count/) · [CUME_DIST](/kr/dbms/sql/functions/cume-dist/) · [FIRST](/kr/dbms/sql/functions/first/) · [FIRST_NOT_NULL](/kr/dbms/sql/functions/first-not-null/) · [GROUP_CONCAT](/kr/dbms/sql/functions/group-concat/) · [KSUM](/kr/dbms/sql/functions/ksum/) · [LAST](/kr/dbms/sql/functions/last/) · [LAST_NOT_NULL](/kr/dbms/sql/functions/last-not-null/) · [MAX](/kr/dbms/sql/functions/max/) · [MEDIAN](/kr/dbms/sql/functions/median/) · [MIN](/kr/dbms/sql/functions/min/) · [MODE](/kr/dbms/sql/functions/mode/) · [NSUM](/kr/dbms/sql/functions/nsum/) · [P05](/kr/dbms/sql/functions/p05/) · [P10](/kr/dbms/sql/functions/p10/) · [P90](/kr/dbms/sql/functions/p90/) · [P95](/kr/dbms/sql/functions/p95/) · [PERCENTILE_CONT](/kr/dbms/sql/functions/percentile-cont/) · [PERCENTILE_DISC](/kr/dbms/sql/functions/percentile-disc/) · [QUANTILE](/kr/dbms/sql/functions/quantile/) · [SLOPE](/kr/dbms/sql/functions/slope/) · [STDDEV](/kr/dbms/sql/functions/stddev/) · [STDDEV_POP](/kr/dbms/sql/functions/stddev-pop/) · [SUM](/kr/dbms/sql/functions/sum/) · [SUMSQ](/kr/dbms/sql/functions/sumsq/) · [TOP_K](/kr/dbms/sql/functions/top-k/) · [TS_CHANGE_COUNT](/kr/dbms/sql/functions/ts-change-count/) · [VARIANCE](/kr/dbms/sql/functions/variance/) · [VAR_POP](/kr/dbms/sql/functions/var-pop/)

## 주제별 문법과 예제

| 카테고리 | 설명 |
|----------|------|
| [집계 함수](/kr/dbms/sql/functions/aggregation/) | COUNT, SUM, AVG, FIRST_NOT_NULL, LAST_NOT_NULL, ARG_MIN, ARG_MAX, KSUM과 NSUM |
| [선택 윈도 함수 / SUBSAMPLE](/kr/dbms/sql/functions/subsample/) | LTTB, MINMAX, M4, UNIFORM, CADENCE, SDT의 BOOL 선택 결과 |
| [윈도우/시리즈 함수](/kr/dbms/sql/functions/series/) | ROWNUM과 SERIESNUM, OVER, ROWS와 선택 윈도 함수 문법 연결 |
| [날짜/시간 함수](/kr/dbms/sql/functions/datetime/) | TO_DATE, TO_CHAR, DATE_TRUNC, ADD_TIME 등 날짜와 시간 처리 함수 |
| [JSON 함수와 JSON dot 표기법](/kr/dbms/sql/functions/operators-json/) | JSON 데이터 추출과 조작 함수 및 멤버 접근 문법 |
| [정규식 함수](/kr/dbms/sql/functions/regex/) | REGEXP_LIKE, REGEXP_SUBSTR 등 정규식 기반 검색과 변환 함수 |
| [NEXTVAL 함수](/kr/dbms/sql/functions/nextval/) | Lookup 테이블 Sequence 컬럼용 자동 증가값 생성 함수 |
| [사용자 컨텍스트 함수](/kr/dbms/sql/functions/functions-full/#current-session-user) | CURRENT_USER, SESSION_USER와 내부 사용자 ID 조회 |
| [전체 함수 레퍼런스](/kr/dbms/sql/functions/functions-full/) | 기존 함수 항목과 CAST를 포함한 전체 함수 레퍼런스 |

## 공통 규칙

- 입력 값이 `NULL`이면 결과도 `NULL`입니다 (별도 명시가 없는 한).
- 인자 타입 불일치 시 `ERR-02036` 또는 `ERR-02037` 오류가 발생합니다.

## 문자와 바이너리 변환

- [CAST](/kr/dbms/sql/functions/functions-full/#cast): UTF-8 문자 경계, 타입, 길이와 호환성
- [BLOB_TO_TEXT](/kr/dbms/sql/functions/functions-full/#blob_to_text): 지정 문자셋의 바이트를 TEXT로 디코딩
- [TEXT_TO_BLOB](/kr/dbms/sql/functions/functions-full/#text_to_blob): UTF-8 문자를 지정 문자셋의 BLOB으로 인코딩
- [TO_HEX](/kr/dbms/sql/functions/functions-full/#to_hex): 작은 값의 명시적인 HEX 표현

## 집계와 선택 윈도 문법

- [집계 OVER와 ROWS 전체 BNF](/kr/dbms/sql/syntax/window-function-over-syntax/#rows-bnf)
- [선택 집계의 타입, NULL, 동률](/kr/dbms/sql/functions/aggregation/#arg_min)
- [보정 합계 KSUM](/kr/dbms/sql/functions/aggregation/#ksum)와 [NSUM](/kr/dbms/sql/functions/aggregation/#nsum)
- [SUBSAMPLE 절과 BOOL 윈도 형태](/kr/dbms/sql/syntax/subsample-syntax/)
