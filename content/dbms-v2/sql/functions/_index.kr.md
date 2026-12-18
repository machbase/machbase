---
type: dbms-v2
title: 함수 찾기
weight: 30
toc: true
original: /kr/dbms/reference/sql/functions/
description: 계산하려는 값이나 함수 이름으로 찾고, 짧은 SQL을 실행해 입력과 결과 타입을 대조합니다.
---

{{< dbms_since >}}

목록에서 함수 이름을 선택하면 입력 예, SQL, 결과 타입을 볼 수 있습니다.
첫 예제의 **9.0 Standard**는 실행 환경을 나타냅니다. 각 기능이 처음 지원된 버전과 변경 이력은
문법 설명의 버전 표지를 확인하세요.
[공통 실습 데이터](/kr/dbms-v2/sql/functions/sample-data/)를 한 번 준비해 집계와 윈도 함수의 차이를 비교하세요.

{{< v2-finder >}}

## 이름으로 찾기 {#by-name}

### JSON

[JSON_REMOVE](/kr/dbms-v2/sql/functions/json-remove/) · [JSON_SET](/kr/dbms-v2/sql/functions/json-set/) · [JSON_SET_JSON](/kr/dbms-v2/sql/functions/json-set-json/)

### 날짜와 시각

[ADD_TIME](/kr/dbms-v2/sql/functions/add-time/) · [DATE_BIN](/kr/dbms-v2/sql/functions/date-bin/) · [DATE_TRUNC](/kr/dbms-v2/sql/functions/date-trunc/) · [DAY](/kr/dbms-v2/sql/functions/day/) · [DAYOFWEEK](/kr/dbms-v2/sql/functions/dayofweek/) · [FROM_TIMESTAMP](/kr/dbms-v2/sql/functions/from-timestamp/) · [FROM_UNIXTIME](/kr/dbms-v2/sql/functions/from-unixtime/) · [MONTH](/kr/dbms-v2/sql/functions/month/) · [NOW](/kr/dbms-v2/sql/functions/now/) · [SYSDATE](/kr/dbms-v2/sql/functions/sysdate/) · [TO_DATE](/kr/dbms-v2/sql/functions/to-date/) · [TO_DATE_SAFE](/kr/dbms-v2/sql/functions/to-date-safe/) · [TO_TIMESTAMP](/kr/dbms-v2/sql/functions/to-timestamp/) · [UNIX_TIMESTAMP](/kr/dbms-v2/sql/functions/unix-timestamp/) · [YEAR](/kr/dbms-v2/sql/functions/year/)

### 문자열

[INSTR](/kr/dbms-v2/sql/functions/instr/) · [LENGTH](/kr/dbms-v2/sql/functions/length/) · [LOWER](/kr/dbms-v2/sql/functions/lower/) · [LPAD](/kr/dbms-v2/sql/functions/lpad/) · [LTRIM](/kr/dbms-v2/sql/functions/ltrim/) · [RPAD](/kr/dbms-v2/sql/functions/rpad/) · [RTRIM](/kr/dbms-v2/sql/functions/rtrim/) · [SUBSTR](/kr/dbms-v2/sql/functions/substr/) · [SUBSTRING_INDEX](/kr/dbms-v2/sql/functions/substring-index/) · [UPPER](/kr/dbms-v2/sql/functions/upper/)

### 배열

[ARRAY_AT](/kr/dbms-v2/sql/functions/array-at/) · [ARRAY_LENGTH](/kr/dbms-v2/sql/functions/array-length/) · [ARRAY_SLICE](/kr/dbms-v2/sql/functions/array-slice/) · [ARRAY_SPARSE](/kr/dbms-v2/sql/functions/array-sparse/) · [ARRAY_VALID_MASK](/kr/dbms-v2/sql/functions/array-valid-mask/)

### 변환

[BLOB_TO_TEXT](/kr/dbms-v2/sql/functions/blob-to-text/) · [CAST](/kr/dbms-v2/sql/functions/cast/) · [EXTRACT_BIT](/kr/dbms-v2/sql/functions/extract-bit/) · [EXTRACT_LE_BIT](/kr/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LE_LONG](/kr/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/kr/dbms-v2/sql/functions/extract-le-ulong/) · [EXTRACT_LONG](/kr/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/kr/dbms-v2/sql/functions/extract-ulong/) · [TEXT_TO_BLOB](/kr/dbms-v2/sql/functions/text-to-blob/) · [TO_CHAR](/kr/dbms-v2/sql/functions/to-char/) · [TO_HEX](/kr/dbms-v2/sql/functions/to-hex/) · [TO_INET_STR](/kr/dbms-v2/sql/functions/to-inet-str/) · [TO_IPV4](/kr/dbms-v2/sql/functions/to-ipv4/) · [TO_IPV4_SAFE](/kr/dbms-v2/sql/functions/to-ipv4-safe/) · [TO_IPV6](/kr/dbms-v2/sql/functions/to-ipv6/) · [TO_IPV6_SAFE](/kr/dbms-v2/sql/functions/to-ipv6-safe/) · [TO_NUMBER](/kr/dbms-v2/sql/functions/to-number/) · [TO_NUMBER_SAFE](/kr/dbms-v2/sql/functions/to-number-safe/)

### 세션

[CURRENT_USER](/kr/dbms-v2/sql/functions/current-user/) · [CURRENT_USER_ID](/kr/dbms-v2/sql/functions/current-user-id/) · [NEXTVAL](/kr/dbms-v2/sql/functions/nextval/) · [SESSION_USER](/kr/dbms-v2/sql/functions/session-user/) · [SESSION_USER_ID](/kr/dbms-v2/sql/functions/session-user-id/)

### 수학

[ABS](/kr/dbms-v2/sql/functions/abs/) · [BITAND](/kr/dbms-v2/sql/functions/bitand/) · [BITOR](/kr/dbms-v2/sql/functions/bitor/) · [CEIL](/kr/dbms-v2/sql/functions/ceil/) · [COS](/kr/dbms-v2/sql/functions/cos/) · [EXP](/kr/dbms-v2/sql/functions/exp/) · [FLOOR](/kr/dbms-v2/sql/functions/floor/) · [LN](/kr/dbms-v2/sql/functions/ln/) · [LOG](/kr/dbms-v2/sql/functions/log/) · [MOD](/kr/dbms-v2/sql/functions/mod/) · [PI](/kr/dbms-v2/sql/functions/pi/) · [POW](/kr/dbms-v2/sql/functions/pow/) · [POWER](/kr/dbms-v2/sql/functions/power/) · [RAND](/kr/dbms-v2/sql/functions/rand/) · [ROUND](/kr/dbms-v2/sql/functions/round/) · [SIN](/kr/dbms-v2/sql/functions/sin/) · [SQRT](/kr/dbms-v2/sql/functions/sqrt/) · [TAN](/kr/dbms-v2/sql/functions/tan/) · [TRUNC](/kr/dbms-v2/sql/functions/trunc/)

### 순번과 구간

[DENSE_RANK](/kr/dbms-v2/sql/functions/dense-rank/) · [FIRST_VALUE](/kr/dbms-v2/sql/functions/first-value/) · [LAG](/kr/dbms-v2/sql/functions/lag/) · [LAST_VALUE](/kr/dbms-v2/sql/functions/last-value/) · [LEAD](/kr/dbms-v2/sql/functions/lead/) · [NTILE](/kr/dbms-v2/sql/functions/ntile/) · [RANK](/kr/dbms-v2/sql/functions/rank/) · [ROWNUM](/kr/dbms-v2/sql/functions/rownum/) · [ROW_NUMBER](/kr/dbms-v2/sql/functions/row-number/) · [SERIESNUM](/kr/dbms-v2/sql/functions/seriesnum/)

### 정규식

[REGEXP_INSTR](/kr/dbms-v2/sql/functions/regexp-instr/) · [REGEXP_LIKE](/kr/dbms-v2/sql/functions/regexp-like/) · [REGEXP_REPLACE](/kr/dbms-v2/sql/functions/regexp-replace/) · [REGEXP_SUBSTR](/kr/dbms-v2/sql/functions/regexp-substr/)

### 조건과 NULL

[DECODE](/kr/dbms-v2/sql/functions/decode/) · [GREATEST](/kr/dbms-v2/sql/functions/greatest/) · [ISINF](/kr/dbms-v2/sql/functions/isinf/) · [ISNAN](/kr/dbms-v2/sql/functions/isnan/) · [LEAST](/kr/dbms-v2/sql/functions/least/) · [NVL](/kr/dbms-v2/sql/functions/nvl/)

### 집계

[APPROX_MEDIAN](/kr/dbms-v2/sql/functions/approx-median/) · [APPROX_P05](/kr/dbms-v2/sql/functions/approx-p05/) · [APPROX_P10](/kr/dbms-v2/sql/functions/approx-p10/) · [APPROX_P90](/kr/dbms-v2/sql/functions/approx-p90/) · [APPROX_P95](/kr/dbms-v2/sql/functions/approx-p95/) · [APPROX_PERCENTILE](/kr/dbms-v2/sql/functions/approx-percentile/) · [AREA](/kr/dbms-v2/sql/functions/area/) · [ARG_MAX](/kr/dbms-v2/sql/functions/arg-max/) · [ARG_MIN](/kr/dbms-v2/sql/functions/arg-min/) · [AVG](/kr/dbms-v2/sql/functions/avg/) · [COUNT](/kr/dbms-v2/sql/functions/count/) · [CUME_DIST](/kr/dbms-v2/sql/functions/cume-dist/) · [FIRST](/kr/dbms-v2/sql/functions/first/) · [FIRST_NOT_NULL](/kr/dbms-v2/sql/functions/first-not-null/) · [GROUP_CONCAT](/kr/dbms-v2/sql/functions/group-concat/) · [KSUM](/kr/dbms-v2/sql/functions/ksum/) · [LAST](/kr/dbms-v2/sql/functions/last/) · [LAST_NOT_NULL](/kr/dbms-v2/sql/functions/last-not-null/) · [MAX](/kr/dbms-v2/sql/functions/max/) · [MEDIAN](/kr/dbms-v2/sql/functions/median/) · [MIN](/kr/dbms-v2/sql/functions/min/) · [MODE](/kr/dbms-v2/sql/functions/mode/) · [NSUM](/kr/dbms-v2/sql/functions/nsum/) · [P05](/kr/dbms-v2/sql/functions/p05/) · [P10](/kr/dbms-v2/sql/functions/p10/) · [P90](/kr/dbms-v2/sql/functions/p90/) · [P95](/kr/dbms-v2/sql/functions/p95/) · [PERCENTILE_CONT](/kr/dbms-v2/sql/functions/percentile-cont/) · [PERCENTILE_DISC](/kr/dbms-v2/sql/functions/percentile-disc/) · [QUANTILE](/kr/dbms-v2/sql/functions/quantile/) · [SLOPE](/kr/dbms-v2/sql/functions/slope/) · [STDDEV](/kr/dbms-v2/sql/functions/stddev/) · [STDDEV_POP](/kr/dbms-v2/sql/functions/stddev-pop/) · [SUM](/kr/dbms-v2/sql/functions/sum/) · [SUMSQ](/kr/dbms-v2/sql/functions/sumsq/) · [TOP_K](/kr/dbms-v2/sql/functions/top-k/) · [TS_CHANGE_COUNT](/kr/dbms-v2/sql/functions/ts-change-count/) · [VARIANCE](/kr/dbms-v2/sql/functions/variance/) · [VAR_POP](/kr/dbms-v2/sql/functions/var-pop/)

## 주제별 문법과 예제

| 카테고리 | 설명 |
|----------|------|
| [집계 함수](/kr/dbms-v2/sql/functions/aggregation/) | COUNT, SUM, AVG, FIRST_NOT_NULL, LAST_NOT_NULL, ARG_MIN, ARG_MAX, KSUM과 NSUM |
| [선택 윈도 함수 / SUBSAMPLE](/kr/dbms-v2/sql/functions/subsample/) | LTTB, MINMAX, M4, UNIFORM, CADENCE, SDT의 BOOL 선택 결과 |
| [윈도우/시리즈 함수](/kr/dbms-v2/sql/functions/series/) | ROWNUM과 SERIESNUM, OVER, ROWS와 선택 윈도 함수 문법 연결 |
| [날짜/시간 함수](/kr/dbms-v2/sql/functions/datetime/) | TO_DATE, TO_CHAR, DATE_TRUNC, ADD_TIME 등 날짜와 시간 처리 함수 |
| [JSON 함수와 JSON dot 표기법](/kr/dbms-v2/sql/functions/operators-json/) | JSON 데이터 추출과 조작 함수 및 멤버 접근 문법 |
| [정규식 함수](/kr/dbms-v2/sql/functions/regex/) | REGEXP_LIKE, REGEXP_SUBSTR 등 정규식 기반 검색과 변환 함수 |
| [NEXTVAL 함수](/kr/dbms-v2/sql/functions/nextval/) | Lookup 테이블 Sequence 컬럼용 자동 증가값 생성 함수 |
| [사용자 컨텍스트 함수](/kr/dbms-v2/sql/functions/functions-full/#current-session-user) | CURRENT_USER, SESSION_USER와 내부 사용자 ID 조회 |
| [전체 함수 레퍼런스](/kr/dbms-v2/sql/functions/functions-full/) | 기존 함수 항목과 CAST를 포함한 전체 함수 레퍼런스 |

## 공통 규칙

- 입력 값이 `NULL`이면 결과도 `NULL`입니다 (별도 명시가 없는 한).
- 인자 타입 불일치 시 `ERR-02036` 또는 `ERR-02037` 오류가 발생합니다.

## 문자와 바이너리 변환

- [CAST](/kr/dbms-v2/sql/functions/functions-full/#cast): UTF-8 문자 경계, 타입, 길이와 호환성
- [BLOB_TO_TEXT](/kr/dbms-v2/sql/functions/functions-full/#blob_to_text): 지정 문자셋의 바이트를 TEXT로 디코딩
- [TEXT_TO_BLOB](/kr/dbms-v2/sql/functions/functions-full/#text_to_blob): UTF-8 문자를 지정 문자셋의 BLOB으로 인코딩
- [TO_HEX](/kr/dbms-v2/sql/functions/functions-full/#to_hex): 작은 값의 명시적인 HEX 표현

## 집계와 선택 윈도 문법

- [집계 OVER와 ROWS 전체 BNF](/kr/dbms-v2/sql/syntax/window-function-over-syntax/#rows-bnf)
- [선택 집계의 타입, NULL, 동률](/kr/dbms-v2/sql/functions/aggregation/#arg_min)
- [보정 합계 KSUM](/kr/dbms-v2/sql/functions/aggregation/#ksum)와 [NSUM](/kr/dbms-v2/sql/functions/aggregation/#nsum)
- [SUBSAMPLE 절과 BOOL 윈도 형태](/kr/dbms-v2/sql/syntax/subsample-syntax/)
