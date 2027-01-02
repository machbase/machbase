---
type: dbms
title: "데이터 타입 선택"
weight: 20
toc: true
description: "센서의 값 범위와 정밀도, 장치의 상태, 기록 시각과 반복 일정을 구분하고 테이블과 드라이버의 지원 범위를 확인합니다."
aliases:
  - /dbms/reference/sql/types/
  - /dbms-9.0/reference/sql/types/
---

{{< dbms_since >}}

**데이터 타입**은 열에 저장할 수 있는 값의 범위와 정밀도, 비교와 계산 방법을 결정합니다. 예를 들어 `0012`가
설비 번호라면 앞자리 0을 보존하는 문자열이 적합하고, 부품 수량이라면 합산할 수 있는 정수가 적합합니다.

에지 장치에서 수집한 한 행에도 온도, 모터 상태, 현지 작업일, 측정 시각처럼 성격이 다른 값이 들어옵니다.
가장 먼저 값이 의미하는 것과 누락됐을 때의 표현을 정합니다.

| 저장할 값 | 선택 | 결정할 사항 |
|---|---|---|
| 장비 번호, 누적 펄스 | [정수](#정수-타입) | 음수 사용 여부와 최대값, NULL 예약값 |
| 온도, 진동 | [FLOAT·DOUBLE](#부동소수점-타입) | 허용할 정밀도와 반올림 오차 |
| 원가와 단가 | [DECIMAL](/kr/dbms/sql/types/decimal-numeric-fixed-point/) | 전체 자릿수와 소수 자릿수 |
| 작동 중·정지·응답 없음 | [BOOLEAN](/kr/dbms/sql/types/boolean/) | `FALSE`와 `NULL` 구분 |
| 여러 채널의 측정값 | [ARRAY](/kr/dbms/sql/types/array/) | 원소 수, 값이 빠진 채널, 빈 배열 |
| 센서가 전송한 순간 | [DATETIME](#datetime) | 실제 시간대와 표시할 시간대 |
| 생산일 또는 반복 시작 시각 | [DATE](/kr/dbms/sql/types/date/) · [TIME](/kr/dbms/sql/types/time/) | 날짜와 시각을 각각 쓸지 결정 |
| 현지 날짜와 시각 | [TIMESTAMP WITHOUT TIME ZONE](/kr/dbms/sql/types/local-timestamp/) | 지역 이름도 보존할지 결정 |
| 장치 설정, 원시 프레임, 메시지 | [JSON](#json-타입) · [BINARY](#binary) · [문자열](#문자열-타입) | 경로별 조회, 바이트 보존, 단어 검색 |
| 문서 검색용 임베딩 | [VECTOR](/kr/dbms/sql/types/vector/) | 모델과 고정 차원 |

열을 선언하기 전에 [테이블별 지원 표](#테이블-타입별-지원-데이터-타입)를 확인하세요.
예제는 타입별로 독립적입니다. 같은 이름의 테이블을 이미 사용 중이면 별도의 실습 DB를 준비합니다.

타입은 저장할 값의 범위와 정밀도에 맞춰 선택합니다. 정수의 최솟값 또는 최댓값처럼
NULL 표현에 예약된 값은 일반 데이터로 사용할 수 없습니다. 아래 표의 `NULL 값`은 내부
표현이며, SQL에서는 `NULL`을 입력하고 `IS NULL`로 검사합니다.

## 데이터 타입 요약

| 타입 | 크기 | 값 범위 | NULL 값 |
|------|------|---------|---------|
| `SHORT` | 2 bytes | -32,767 ~ 32,767 | -32,768 |
| `USHORT` | 2 bytes | 0 ~ 65,534 | 65,535 |
| `INTEGER` | 4 bytes | -2,147,483,647 ~ 2,147,483,647 | -2,147,483,648 |
| `UINTEGER` | 4 bytes | 0 ~ 4,294,967,294 | 4,294,967,295 |
| `LONG` | 8 bytes | -9,223,372,036,854,775,807 ~ 9,223,372,036,854,775,807 | -9,223,372,036,854,775,808 |
| `ULONG` | 8 bytes | 0 ~ 18,446,744,073,709,551,614 | 18,446,744,073,709,551,615 |
| `FLOAT` | 4 bytes | 32비트 단정밀도 부동소수점 | 양수 최대값 |
| `DOUBLE` | 8 bytes | 64비트 배정밀도 부동소수점 | 양수 최대값 |
| `DECIMAL(M,D)` | 정밀도에 따라 가변 | 10진 고정소수점. M 1~65, D 0~30이며 D≤M | 별도 관리 |
| `ARRAY` | 원소 타입과 개수에 따라 가변 | 9.0의 1차원 숫자 배열, 선언 상한 1~65,536 | 전체와 원소별로 구분 |
| `VECTOR(n)` {{< dbms_since "v9.0.0" >}} | 차원에 따라 다름 | 유한 FLOAT32 원소 1~65,536개 | 벡터 전체 |
| `DATETIME` | 8 bytes | 1970-01-01 ~ 2262-04-11 (나노초 정밀도) | - |
| [BOOLEAN](/kr/dbms/sql/types/boolean/) {{< dbms_since "v9.0.0" >}} | — | TRUE, FALSE | NULL |
| [DATE](/kr/dbms/sql/types/date/) {{< dbms_since "v9.0.0" >}} | — | 0001-01-01 – 9999-12-31 | NULL |
| [TIME](/kr/dbms/sql/types/time/) {{< dbms_since "v9.0.0" >}} | — | 00:00:00 – 23:59:59.999999999 | NULL |
| [TIMESTAMP WITHOUT TIME ZONE](/kr/dbms/sql/types/local-timestamp/) {{< dbms_since "v9.0.0" >}} | — | DATE + TIME | NULL |
| `VARCHAR(n)` | 가변 | 최대 n 바이트 (LOG 선언 범위: 1–32,767) | - |
| `IPV4` | 4 bytes | 0.0.0.0 ~ 255.255.255.255 | - |
| `IPV6` | 16 bytes | 0000:...:0000 ~ FFFF:...:FFFF | - |
| `TEXT` | 가변 | 0 ~ 64MB (전문 검색 인덱스 지원) | - |
| `BINARY` | 가변 또는 고정 | LOG 최대 64MB, TRANSACTION 가변 길이, TAG 고정 1~32,767바이트 | - |
| `JSON` | 가변 | JSON 문서: 1–32,768 bytes / path: 1–512 bytes | - |

---

SPLICE JOIN에 사용할 장치 ID는 양쪽 테이블에서 같은 자료형을 선택하세요. 단일 키 최적화는 부호와 폭까지 같은 정수형을 비롯한 9개 자료형에 적용됩니다.
[같은 키에 관측이 집중될 때](/kr/dbms/query/joins/splice/#key-cost)

## 정수 타입

### 정수 조인 키 선택 {#integer-join-key}

장비 번호에 음수가 있는지, 가장 큰 값이 얼마인지 확인하고 NULL 예약값을 제외한 전체 범위를 담는 타입을 선택합니다. 같은 식별자를 저장하는 새 컬럼에는 일관된 타입을
사용하세요.

기존 `LONG` 또는 `ULONG` 키를 `INTEGER`로 줄이면 범위를 벗어날 수 있습니다. Machbase 9.0 Standard Edition의
[INTERPOLATE JOIN](/kr/dbms/query/joins/interpolate/#integer-keys)은 서로 다른 정수형의 키를 직접 비교할 수
있습니다.

### SHORT

16비트 부호 있는 정수 타입입니다. C의 `int16_t`와 저장 크기는 같지만 최소값
(-32,768)은 NULL 표현으로 예약됩니다. SQL에서는 `INT16` 별칭도 사용할 수 있습니다.

```sql
CREATE LOG TABLE t (c1 SHORT);
INSERT INTO t VALUES (-32767);  -- 유효한 최솟값
INSERT INTO t VALUES (-32768);  -- NULL로 처리됨
SELECT COUNT(*), COUNT(c1), MIN(c1) FROM t;
```

결과는 각각 2, 1, −32767입니다. 행은 두 건이지만 값이 있는 `c1`은 한 건입니다.
장비가 −32768을 정상 측정값으로 보낸다면 더 큰 `INTEGER` 열을 사용하세요.

### USHORT

16비트 부호 없는 정수(`uint16_t`). 최대값(65,535)은 NULL로 인식됩니다.

### INTEGER

32비트 부호 있는 정수 타입입니다. C의 `int32_t`와 저장 크기는 같지만 최소값은 NULL
표현으로 예약됩니다. SQL에서는 `INT32` 또는 `INT` 별칭도 사용할 수 있습니다.

### UINTEGER

32비트 부호 없는 정수(`uint32_t`).

### LONG

64비트 부호 있는 정수 타입입니다. C의 `int64_t`와 저장 크기는 같지만 최소값은 NULL
표현으로 예약됩니다. SQL에서는 `INT64` 별칭도 사용할 수 있습니다.

### ULONG

64비트 부호 없는 정수(`uint64_t`).

### 정수 저장 범위와 NULL 예약값 {#integer-storage}

{{< dbms_since "v9.0.0" >}}

정수를 저장할 때는 **대상 타입**을 먼저 확인합니다. 아래는 스칼라 정수 컬럼에 직접 입력하는 경우입니다.

| 타입 | 저장 가능한 숫자 | NULL 예약값 |
|---|---:|---:|
| SHORT | −32767 … 32767 | −32768 |
| INTEGER | −2147483647 … 2147483647 | −2147483648 |
| LONG | −9223372036854775807 … 9223372036854775807 | −9223372036854775808 |
| USHORT | 0 … 65534 | 65535 |
| UINTEGER | 0 … 4294967294 | 4294967295 |
| ULONG | 0 … 18446744073709551614 | 18446744073709551615 |

`SHORT`에 `-32768`을 넣으면 행은 저장되지만 `IS NULL`에 해당합니다. `32768`은 범위 초과 오류입니다.
`INSERT SELECT`, `UPDATE`, `ADD COLUMN ... DEFAULT`에서도 대상 범위를 확인합니다. [CAST](/kr/dbms/sql/functions/cast/)나 [배열](/kr/dbms/sql/types/array/#array-min)에서는 예약값 변환도 실패할 수 있습니다.

**부호가 섞인 값**을 저장할 때는 음수 리터럴을 거부하는 `ULONG`도 주의하세요. 계산식이나 바인드 경로에 따라 `3 - 8`이 큰 양수로, `0 - 1`이 NULL로 기록될 수 있습니다.
음수와 큰 양수를 함께 보존하려면 `NVL(CAST(U AS DECIMAL(20,0)), L)`처럼 연산 전에 타입을 맞추고 결과도 DECIMAL로 저장하세요.

---

## 부동소수점 타입

### FLOAT

C 언어의 32비트 부동소수점 타입 `float`와 동일합니다. 양수 최대값은 NULL로 인식됩니다.

### DOUBLE

C 언어의 64비트 부동소수점 타입 `double`과 동일합니다. 양수 최대값은 NULL로 인식됩니다.

---

## 고정소수점 타입

### DECIMAL / NUMERIC

선언한 전체 자릿수와 소수 자릿수 범위에서 10진수를 정확하게 저장하는 고정소수점
타입입니다. 입력값의 소수 자릿수가 선언한 범위를 넘으면 반올림이 발생할 수 있으므로
금액이나 비율을 저장할 때 필요한 자릿수를 먼저 정합니다. `NUMERIC`, `DEC`, `FIXED`,
`NUMBER`는 `DECIMAL`의 별칭입니다.

```sql
CREATE TRANSACTION TABLE sample_invoice (
    id     LONG PRIMARY KEY,
    amount DECIMAL(18,2),
    rate   NUMERIC(7,4)
);
```

`DECIMAL`은 `DECIMAL(10,0)`으로, `DECIMAL(M)`은 `DECIMAL(M,0)`으로 해석합니다. 선언 규칙,
반올림, 인덱스, 집계 및 클라이언트 매핑은 [DECIMAL과 NUMERIC 고정소수점 타입](/kr/dbms/sql/types/decimal-numeric-fixed-point/)을
참고하십시오.

---

## ARRAY 타입

8.7의 숫자 배열은 1~1,024개 원소의 고정 길이입니다.
9.0에서는 `TYPE[N]`처럼 선언하고 행마다 원소를 0개부터 N개까지 저장할 수 있습니다.
아래 `acceleration`은 최대 세 값을 담습니다. 첫 값은 `acceleration[0]`입니다.

```sql
CREATE LOG TABLE sensor_axes (
    id INTEGER,
    location DOUBLE[2],
    acceleration FLOAT[3]
);
```

지원 요소 타입, NULL 구분, 입력 및 조회 문법과 SDK별 표현은
[숫자 ARRAY 타입](/kr/dbms/sql/types/array/)을 참고하십시오.

---

## 날짜/시간 타입

`TIMESTAMP`와 `TIMESTAMP WITH TIME ZONE`은 DATETIME으로 처리합니다.
현지 시각을 시간대 없이 그대로 저장해야 할 때는 `TIMESTAMP WITHOUT TIME ZONE`을 명시합니다.
TAG의 `BASETIME`은 DATETIME을 사용합니다.

### DATETIME

1970년 1월 1일 자정 이후 경과된 시간의 나노초 값을 내부적으로 저장합니다. 표현 범위는 1970-01-01 00:00:00 000:000:000 ~ 2262-04-11 23:47:16.854:775:807입니다.

- 나노초 단위까지 처리 가능
- 내부 표현: 8바이트 정수 (nanoseconds since epoch)
- 문자열 표현: `YYYY-MM-DD HH24:MI:SS mmm:uuu:nnn`

```sql
-- 문자열에서 DATETIME으로 변환
SELECT TO_DATE('2024-01-15 10:30:00 000:000:000');

-- 같은 시각을 초 단위 문자열로 표시
SELECT TO_CHAR(TO_DATE('2024-01-15 10:30:00', 'YYYY-MM-DD HH24:MI:SS'),
               'YYYY-MM-DD HH24:MI:SS');
```

---

## 문자열 타입

### VARCHAR(n)

가변 길이 문자열 타입입니다. `n`은 문자 수가 아니라 저장할 수 있는 바이트 수이며,
LOG의 선언 범위는 1–32,767입니다. UTF-8 문자열은 문자에 따라 필요한 바이트 수가 다르므로 한글과
이모지 등을 저장할 때는 실제 인코딩 크기를 고려해 길이를 지정합니다.
예를 들어 `온도`는 UTF-8로 6바이트입니다. 파일을 적재하기 전에
[대상 길이 검증](/kr/dbms/ingestion/validate-load/)으로 누락될 행이 있는지 확인하세요.

```sql
CREATE LOG TABLE text_label (name VARCHAR(100), description VARCHAR(1000));
```

### TEXT

VARCHAR 크기를 초과하는 대용량 텍스트를 저장하기 위한 타입입니다. 최대 64MB를 저장할 수
있습니다. 텍스트 저장 지원과 KEYWORD 인덱스 지원은 구분하며, 인덱스 사용 가능 여부는
테이블 유형에 따라 다릅니다.

- LOG와 Standard Edition의 TRANSACTION 테이블에서 지원
- LOG 테이블은 KEYWORD 인덱스와 `SEARCH` 연산자로 키워드 검색 가능
- TAG, LOOKUP, VOLATILE 테이블에서는 지원하지 않음

Standard Edition은 TEXT 전체 값의 ORDER BY, GROUP BY, DISTINCT를 지원합니다.
긴 원문 정렬, 집계는 메모리와 임시 디스크 비용이 있으므로 선택도 높은 코드, 시각 등의
별도 컬럼도 함께 설계합니다. Cluster로 지원 범위를 확대하지 않습니다.
TEXT를 VARCHAR로 변경하려고 `MODIFY COLUMN`을 사용하는 것도 지원하지 않습니다.

```sql
CREATE LOG TABLE log_table (ts DATETIME, message TEXT);
-- 키워드 인덱스 생성
CREATE INDEX idx_msg ON log_table (message) INDEX_TYPE KEYWORD;
```

Machbase 9.0 Standard Edition에서 윈도 함수의 `PARTITION BY`는 TEXT 값의 전체 길이와 바이트를 비교합니다. 긴 토픽을 짧은 VARCHAR로
변환하면 서로 다른 값이 같은 그룹으로 합쳐질 수 있습니다.
[TEXT로 파티션 나누기](/kr/dbms/sql/syntax/window-function-over-syntax/#text-partition)

---

## 바이너리 타입

### BINARY

{{< dbms_since "v9.0.0" >}}

`project.image=data`로 필드를 선택하고 `type.image=BINARY` 또는 `type.image=VARBINARY`로 바이트를 받습니다. 원소별 계산에는 숫자
ARRAY를 사용합니다. [필드의 바이트를 BINARY로 읽기](/kr/dbms/files/read/read-options/#binary-fields)

이미지, 문서 등 비정형 바이너리 데이터를 저장하는 타입입니다.

- **LOG 테이블**: 가변 길이, 최대 64MB
- **TRANSACTION 테이블**: 가변 길이 바이너리 값 지원 (Standard Edition)
- **TAG 테이블**: `BINARY(n)` 형식의 고정 길이 변형, 1 ~ 32,767 bytes
- LOOKUP, VOLATILE 테이블에서는 지원하지 않음

TAG 테이블의 `BINARY(n)`:
- `X'...'`, `B'...'`, `O'...'` 리터럴 지원 (소문자 prefix도 지원)
- 기존 호환성을 위해 `'0x...'` 형식도 지원
- 선언된 길이를 초과하면 `ERR-02233` 오류 발생

---

## 네트워크 주소 타입

### IPV4

IPv4 주소를 저장하는 타입입니다. 내부적으로 4바이트를 사용하며 `"0.0.0.0"` ~ `"255.255.255.255"` 범위를 표현합니다.

```sql
CREATE LOG TABLE access_log (ts DATETIME, src_ip IPV4, dst_ip IPV4);
INSERT INTO access_log VALUES (NOW, '192.168.0.1', '10.0.0.1');
SELECT * FROM access_log WHERE src_ip = TO_IPV4('192.168.0.1');
```

### IPV6

IPv6 주소를 저장하는 타입입니다. 내부적으로 16바이트를 사용합니다. 축약 표기도 지원합니다.

- `"::FFFF:1232"` — 선행 0 생략
- `"::FFFF:192.168.0.3"` — IPv4 호환 표기
- `"::192.168.3.1"` — IPv4 호환 표기 (deprecated)

```sql
CREATE LOG TABLE v6_log (ts DATETIME, src_ip IPV6);
INSERT INTO v6_log VALUES (NOW, '21DA:D3:0:2F3B:2AA:FF:FE28:9C5A');
```

---

## JSON 타입

온도와 습도처럼 장치마다 구성이 다른 속성을 한 문서에 담고, 필요한 값만
[JSON 경로](/kr/dbms/sql/functions/operators-json/)로 가져올 수 있습니다.

- 데이터 최대 크기: 32,768 bytes
- JSON path 최대 길이: 512 bytes
- TAG, LOG, LOOKUP, TRANSACTION 테이블에서 지원
- VOLATILE 테이블에서는 JSON 컬럼 생성 불가
- LOOKUP 테이블의 JSON 컬럼은 primary key로 사용할 수 없음

```sql
CREATE LOG TABLE sensor_data (
    ts   DATETIME,
    data JSON
);
INSERT INTO sensor_data VALUES (NOW, '{"temp":23.5,"hum":60}');
SELECT data -> '$.temp' AS temperature FROM sensor_data;
```

결과는 23.5입니다. 이 문서에서 `data -> 'temp'`처럼 루트를 생략하면 NULL이 나옵니다.
숫자로 비교하려면 `JSON_EXTRACT_DOUBLE(data, '$.temp')`처럼 타입을 명시한 함수를 사용하세요.

자세한 테이블 타입별 JSON 지원 범위는 [JSON 타입의 테이블 타입별 지원 범위](/kr/dbms/sql/types/table-types-type-support-scope-json/)를 참고하십시오.

---

## SQL 데이터 타입 매핑

Machbase 데이터 타입과 SQL 표준 타입 및 C 타입의 대응 관계입니다.

| Machbase 타입 | Machbase CLI 타입 | SQL 타입 | C 타입 | C 기본 타입 |
|--------------|------------------|----------|--------|------------|
| `short` | SQL_SMALLINT | SQL_SMALLINT | SQL_C_SSHORT | `int16_t` |
| `ushort` | SQL_USMALLINT | SQL_SMALLINT | SQL_C_USHORT | `uint16_t` |
| `integer` | SQL_INTEGER | SQL_INTEGER | SQL_C_SLONG | `int32_t` |
| `uinteger` | SQL_UINTEGER | SQL_INTEGER | SQL_C_ULONG | `uint32_t` |
| `long` | SQL_BIGINT | SQL_BIGINT | SQL_C_SBIGINT | `int64_t` |
| `ulong` | SQL_UBIGINT | SQL_BIGINT | SQL_C_UBIGINT | `uint64_t` |
| `float` | SQL_FLOAT | SQL_REAL | SQL_C_FLOAT | `float` |
| `double` | SQL_DOUBLE | SQL_FLOAT, SQL_DOUBLE | SQL_C_DOUBLE | `double` |
| `decimal` | SQL_DECIMAL | SQL_DECIMAL, SQL_NUMERIC | SQL_C_NUMERIC | decimal-preserving value |
| `datetime` | SQL_TIMESTAMP | SQL_TYPE_TIMESTAMP | SQL_C_TYPE_TIMESTAMP | `char *` (YYYY-MM-DD ...) |
| `boolean` | SQL_BIT | SQL_BIT | SQL_C_BIT | SQLCHAR |
| `date` | SQL_TYPE_DATE | SQL_TYPE_DATE | SQL_C_TYPE_DATE | SQL_DATE_STRUCT |
| `time` | SQL_TYPE_TIME | SQL_TYPE_TIME | SQL_C_TYPE_TIME / SQL_C_MACHBASE_TIME_NS | SQL_TIME_STRUCT / SQLBIGINT |
| `timestamp without time zone` | SQL_TYPE_TIMESTAMP | SQL_TYPE_TIMESTAMP | SQL_C_TYPE_TIMESTAMP | SQL_TIMESTAMP_STRUCT |
| `varchar` | SQL_VARCHAR | SQL_VARCHAR | SQL_C_CHAR | `char *` |
| `ipv4` | SQL_IPV4 | SQL_VARCHAR | SQL_C_CHAR | `char *` (IP 문자열) |
| `ipv6` | SQL_IPV6 | SQL_VARCHAR | SQL_C_CHAR | `char *` (IP 문자열) |
| `text` | SQL_TEXT | SQL_LONGVARCHAR | SQL_C_CHAR | `char *` |
| `binary` | SQL_BINARY | SQL_BINARY | SQL_C_BINARY | `char *` |
| `json` | SQL_JSON | SQL_JSON | SQL_C_CHAR | `json_t` |
| [숫자 ARRAY](/kr/dbms/sql/types/array/#c-sqlcli) | SQL_MACHBASE_ARRAY | 전용 타입 | SQL_C_MACHBASE_ARRAY | `SQL_MACHBASE_ARRAY_DESC` |
| [VECTOR](/kr/dbms/ai-search/application-integration/) | SQL_MACHBASE_VECTOR | 전용 타입 | SQL_C_CHAR 또는 SQL_C_BINARY | 숫자 JSON 또는 FLOAT32 바이트 |

---

## 테이블 타입별 지원 데이터 타입

| 타입 | TAG | LOG | LOOKUP | VOLATILE | TRANSACTION |
|------|:---:|:---:|:------:|:--------:|:---:|
| SHORT | O | O | O | O | O |
| USHORT | O | O | O | O | O |
| INTEGER | O | O | O | O | O |
| UINTEGER | O | O | O | O | O |
| LONG | O | O | O | O | O |
| ULONG | O | O | O | O | O |
| FLOAT | O | O | O | O | O |
| DOUBLE | O | O | O | O | O |
| DECIMAL / NUMERIC | O | O | O | O | O |
| [숫자 ARRAY](/kr/dbms/sql/types/array/#add-column-지원-범위) | O | O | O | O | O |
| VECTOR (9.0) | X | X | X | X | O |
| DATETIME | O | O | O | O | O |
| BOOLEAN, DATE, TIME, TIMESTAMP WITHOUT TIME ZONE (9.0) | O | O | O | O | O |
| VARCHAR | O | O | O | O | O |
| IPV4 | O | O | O | O | O |
| IPV6 | O | O | O | O | O |
| TEXT | X | O | X | X | O |
| JSON | O | O | O | X | O |
| BINARY | O (고정 길이) | O | X | X | O |

위 표는 일반 열의 선언 가능 여부입니다. 기본 키, 시간축, 집계 대상과 나중에 추가하는 열의 제약은 따로 확인하세요.
예를 들어 TAG 원본의 일반 ARRAY 열은 만들 때 선언할 수 있지만 `ALTER TABLE`로 나중에 추가할 수 없습니다.

DECIMAL은 다섯 가지 테이블 유형에서 지원합니다. TRANSACTION 테이블 자체는 Standard Edition에서
사용하며, Cluster Edition에서는 LOG/TAG 테이블의 DECIMAL 컬럼과 DDL 전파를 지원합니다.


## AI 벡터 검색

{{< dbms_since "v9.0.0" >}}

- [VECTOR 타입](/kr/dbms/sql/types/vector/)
- [벡터, 텍스트, Hybrid 검색](/kr/dbms/sql/syntax/search-syntax/)
- [재귀 CTE](/kr/dbms/sql/syntax/cte-syntax/#재귀-cte)

## DFQ와 TEXT SQL 연산

{{< dbms_since "v9.0.0" >}}

READ뿐 아니라 Standard의 일반 테이블, VIEW, CTE에서도 지원되는 TEXT 문자열 함수와
전체 길이 정렬, GROUP BY, DISTINCT를 사용합니다. LENGTH, INSTR, SUBSTR 등은 기존 바이트
규칙을 유지하고 실제 빈 값과 SQL NULL을 구분합니다. TEXT를 포함한 지원 문자열 결과는
64 MiB 한도를 적용하며 CSV 레코드 예산은 별도입니다. GROUP_CONCAT의 32 KiB 결과
상한을 이 설명으로 확장하지 않습니다.
[지원 함수와 실행 예제](/kr/dbms/files/read/analysis-load/)를 참고하십시오.
