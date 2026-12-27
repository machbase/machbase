---
type: dbms
title: "ARRAY · 숫자 배열과 원소 조회"
weight: 30
toc: true
description: "한 행에 여러 채널의 측정값을 넣고 A[0]부터 읽습니다. 빈 배열, 전체 NULL, 값이 빠진 원소를 구분합니다."
aliases:
  - /dbms/reference/sql/types/array/
  - /dbms-9.0/reference/sql/types/array/
---

{{< dbms_since "v8.7.0" >}} 고정 길이 숫자 ARRAY는 8.7.0부터 지원합니다.

{{< dbms_since "v9.0.0" >}} 가변 길이 ARRAY와 확장된 선언 한도를 지원합니다.

8.7 계열은 1~1,024개 원소의 고정 길이만 지원합니다. 9.0 계열은 최대 65,536개로 선언할 수 있으며, 각 값은 0개부터 선언한 수까지 원소를 담을 수 있습니다.

가속도 센서에서 X, Y, Z 세 값을 한 번에 받는다면 `A DOUBLE[3]`처럼 선언합니다.
`A`를 조회하면 한 행의 배열 전체를, `A[0]`, `A[1]`, `A[2]`를 조회하면
세 축의 값을 별도 열로 읽습니다. 위치는 0부터 시작합니다.

| 목적 | 사용 방법 |
|---|---|
| 세 축의 값과 누락 여부 확인 | [네 가지 입력의 조회 결과](#배열의-길이와-null-확인) |
| 한 번에 도착한 원소 수 확인 | [ARRAY_LENGTH](#array_length) |
| 일부 위치만 수신 | [위치 지정 INSERT](/kr/dbms/sql/syntax/dml-syntax/#array-element-target) |
| 일부 구간만 추출 | [ARRAY_SLICE](#array-functions) |
| 기존 테이블에 배열 열 추가 | [에디션과 열 역할별 지원 범위](#add-column-지원-범위) |
| 배열 전체를 파일에 저장 | [COPY와 READ의 배열 형식](#copy-array) |

`DOUBLE[3]`의 3은 최대 길이입니다. 9.0에서는 2개만 보내도 길이 2로 저장하므로
항상 세 축을 받았는지 검사하려면 길이와 각 위치의 NULL 여부를 모두 확인하세요.

일부 위치만 입력하는 방법과 선택 컬럼 Append API는
[Sparse ARRAY와 선택 컬럼 Append API](/kr/dbms/connect/data-input-load-export/array-append/)를
참고하십시오.

## 지원 타입과 선언 범위

`TYPE[N]`의 N은 선언 상한(cardinality)입니다. 각 행에 0개부터 N개까지 저장할 수 있으며
실제 길이는 NULL 원소도 포함합니다. 배열 전체가 없는 상태(whole NULL)와 배열 안의 특정 값만 없는 상태
(element NULL)는 서로 구분합니다.

| 요소 타입 | DDL 예 | 설명 |
|---|---|---|
| `INT16` | `INT16[4]` | signed 16-bit 정수 |
| `UINT16` | `UINT16[4]` | unsigned 16-bit 정수 |
| `INT32` | `INT32[4]` | signed 32-bit 정수 |
| `UINT32` | `UINT32[4]` | unsigned 32-bit 정수 |
| `INT64` | `INT64[4]` | signed 64-bit 정수 |
| `UINT64` | `UINT64[4]` | unsigned 64-bit 정수 |
| `FLOAT` | `FLOAT[4]` | 단정밀도 부동소수점 |
| `DOUBLE` | `DOUBLE[4]` | 배정밀도 부동소수점 |
| `DECIMAL(p,s)` | `DECIMAL(12,4)[4]` | 고정소수점 숫자 |

- cardinality 범위는 `1..65536`입니다.
- `DECIMAL` precision 범위는 `1..65`입니다.
- `DECIMAL` scale 범위는 `0..30`이며 precision보다 클 수 없습니다.

Standard의 LOG, TAG DATA, TAG METADATA, VOLATILE, LOOKUP, TRANSACTION 일반 컬럼에
이 선언 상한과 실제 길이 규칙을 적용합니다. 배열 컬럼 추가와 삭제에는 아래 테이블별
지원 조건을 적용합니다.

다음 별칭은 해당 대표 요소 타입으로 처리됩니다.

| 별칭 | 대표 타입 |
|---|---|
| `SHORT` | `INT16` |
| `USHORT` | `UINT16` |
| `INT`, `INTEGER` | `INT32` |
| `UINTEGER` | `UINT32` |
| `LONG` | `INT64` |
| `ULONG` | `UINT64` |
| `NUMERIC`, `DEC`, `FIXED`, `NUMBER` | `DECIMAL` |

## 테이블 생성과 컬럼 추가

다음 예제는 최대 네 개의 채널 값, 세 개의 누적값, 두 개의 고정소수점 값을 저장합니다.
아래 `SENSOR_ARRAY`는 [타입 개요의 좌표·가속도 테이블](/kr/dbms/sql/types/#array-타입)과
다른 입력 예제입니다. 같은 이름의 기존 테이블이 없는 실습 DB에서 시작하세요.

```sql
CREATE LOG TABLE SENSOR_ARRAY
(
    ID       INTEGER,
    CHANNELS DOUBLE[4],
    COUNTERS UINT64[3],
    AMOUNTS  DECIMAL(12,4)[2]
);
```

아래는 두 열을 추가했다가 다시 제거하는 별도 실습입니다. `ADD COLUMN`의 배열 기본값은
기존 행에 적용할 때 사용합니다. `CREATE TABLE`의 배열 선언에 `DEFAULT`를 붙이면
`ERR-02010`이 발생합니다.

열을 제거하면 저장된 값도 함께 사라집니다. 다음 [입력 예제](#array-값-입력)는
첫 번째 `CREATE`의 네 열을 기준으로 합니다.

```sql
ALTER TABLE SENSOR_ARRAY
    ADD COLUMN (STATUS_VALUES INT32[3]);

ALTER TABLE SENSOR_ARRAY
    ADD COLUMN (LIMITS DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE SENSOR_ARRAY
    DROP COLUMN (STATUS_VALUES);

ALTER TABLE SENSOR_ARRAY
    DROP COLUMN (LIMITS);
```

`DECIMAL(12)[2]`처럼 scale을 생략하면 `DECIMAL(12,0)[2]`로 처리합니다.

TAG 메타데이터에서는 `METADATA ADD COLUMN`과 `METADATA DROP COLUMN`을 사용합니다.
다음 예제는 별도로 만든 `SENSOR_TAG`가 있는 경우에만 실행합니다.

```sql
ALTER TABLE SENSOR_TAG METADATA
    ADD COLUMN (LIMITS DECIMAL(12,4)[2] DEFAULT [0.0000, NULL]);

ALTER TABLE SENSOR_TAG METADATA
    DROP COLUMN (LIMITS);
```

`ARRAY`는 다음 위치의 일반 데이터 컬럼에 사용할 수 있습니다.

- LOG 테이블
- TAG DATA의 일반 DATA 컬럼
- TAG METADATA의 일반 metadata 컬럼
- VOLATILE 테이블
- LOOKUP 테이블
- Standard Edition의 TRANSACTION 테이블

`ARRAY` 추가가 각 테이블의 기존 DML 범위를 넓히지는 않습니다. 예를 들어 LOG 테이블의
`UPDATE`는 계속 지원하지 않으며 TAG 테이블의 `UPDATE`도 기존에 허용된 DATA 또는
METADATA 경로만 사용할 수 있습니다.

### ADD COLUMN 지원 범위

| Edition | 테이블 또는 컬럼 영역 | ARRAY ADD/DROP |
|---|---|:---:|
| Standard | LOG | O |
| Standard | VOLATILE | O |
| Standard | LOOKUP | O |
| Standard | TRANSACTION | O |
| Standard | TAG METADATA | O |
| Standard | TAG DATA 일반 컬럼 | X |
| Cluster | LOG | O |
| Cluster | 그 외 테이블 또는 TAG METADATA | X |

TAG DATA 일반 ARRAY 컬럼은 `CREATE TABLE`에서 선언할 수 있지만 ALTER로 추가할 수
없습니다.

<a id="default와-기존-row"></a>

### DEFAULT와 기존 행

- DEFAULT가 없으면 ALTER 전에 존재한 행의 새 ARRAY 컬럼은 전체 NULL입니다.
- LOG, LOOKUP, TRANSACTION과 TAG METADATA에서는 명시한 ARRAY DEFAULT를 기존 행에
  적용합니다.
- VOLATILE은 단일 값 컬럼의 `ADD COLUMN`과 마찬가지로 기존 행을 DEFAULT로 다시 쓰지
  않으므로 새 ARRAY 컬럼은 전체 NULL입니다.
- Cluster LOG는 명시한 ARRAY DEFAULT를 기존 행에 적용합니다.
- DEFAULT 배열 값의 길이는 선언 상한 이내여야 합니다.

ALTER 이후에 TAG DATA의 INSERT 또는 Append로 새 태그가 자동 등록되면, 새 메타데이터
행에는 ADD COLUMN의 DEFAULT를 적용하지 않습니다. 추가한 ARRAY 메타데이터 컬럼은
전체 NULL로 생성됩니다. 이 DEFAULT는 ALTER 전에 존재한 메타데이터 행에만 적용됩니다.

다음 역할에는 `ARRAY`를 사용할 수 없습니다.

- PRIMARY KEY, UNIQUE 또는 일반 인덱스 키
- `AUTO_INCREMENT`, `SEQUENCE`
- TAG 테이블의 NAME, BASETIME, BASE DISTANCE, SUMMARIZED 컬럼

TAG METADATA ARRAY 컬럼에는 자동 index를 생성하지 않으며 명시적 index도 지원하지
않습니다.

### 잘못된 선언과 버전별 차이

{{< dbms_version_status "changed" "v9.0.0" >}}

`INT32[1025]`는 8.7의 상한 1,024개를 넘지만 **9.0에서는 유효**합니다.
이전 버전과 물리 데이터를 주고받을 때는 [ARRAY와 META 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-version/#dbms-90-array-meta)을
먼저 확인하세요.

| 잘못된 선언 | 이유 | 수정 예 |
|---|---|---|
| `INT32[]`, `INT32[0]` | 선언 상한이 없거나 0 | `INT32[4]`로 선언하고 빈 값은 `[]`로 입력 |
| `INT32[65537]` | 9.0의 상한 65,536 초과 | 한 행에 저장할 원소 수를 줄이거나 나누어 저장 |
| `VARCHAR[4]` | 숫자 타입만 지원 | 문자열은 별도 열로 분리 |
| `INT32[2][3]` | 1차원만 지원 | 필요하면 6개 원소를 한 배열로 저장하고 순서를 정함 |
| `DECIMAL[4](12,4)` | 길이와 정밀도의 순서가 바뀜 | `DECIMAL(12,4)[4]` |

## ARRAY 값 입력

`ARRAY[...]`와 축약형 `[...]`를 모두 사용할 수 있습니다.

```sql
INSERT INTO SENSOR_ARRAY VALUES
    (1,
     ARRAY[1.5, NULL, 3.5, 4.5],
     [1, NULL, 3],
     [12.3400, NULL]);

INSERT INTO SENSOR_ARRAY VALUES
    (2,
     [10.0, 20.0, 30.0, 40.0],
     [4, 5, 6],
     [1.2500, 2.5000]);

INSERT INTO SENSOR_ARRAY VALUES (3, NULL, NULL, NULL);
```

배열 생성식의 길이는 선언 상한 이내여야 하며 실제 길이를 보존합니다.
타입이 정해진 컬럼에 `[]` 또는 `ARRAY[]`를 넣으면 길이 0을 저장합니다.

요소마다 대상 숫자 타입의 변환, 부호, 범위, `DECIMAL` precision과 scale 규칙을
적용합니다. 한 요소라도 변환할 수 없으면 문장 전체가 실패하고 부분 `ARRAY`를 저장하지
않습니다.

### 배열의 길이와 NULL 확인

아래 네 행을 입력하고 원소와 길이를 함께 읽습니다.
[기본 실습 파일](/assets/dbms-9.0/array-read/array.sql)은 마지막에 테이블을 삭제합니다.
다음 예제를 직접 실행할 때는 같은 테이블을 만드는 파일을 중복 실행하지 마세요.

```sql
CREATE LOG TABLE M89_ARRAY_LAB(ID INTEGER, A DOUBLE[65536]);
INSERT INTO M89_ARRAY_LAB VALUES(1,[10.0,NULL,30.0]);
INSERT INTO M89_ARRAY_LAB VALUES(2,[]);
INSERT INTO M89_ARRAY_LAB VALUES(3,NULL);
INSERT INTO M89_ARRAY_LAB VALUES(4,[NULL]);
EXEC TABLE_FLUSH(M89_ARRAY_LAB);
```

```sql
SELECT ID, A[0], A[1], A[2], ARRAY_LENGTH(A) AS N,
       ARRAY_VALID_MASK(A) AS MASK
FROM M89_ARRAY_LAB ORDER BY ID;
```

| ID | 저장한 배열 | A[0] | A[1] | A[2] | N | MASK |
|---:|---|---:|---:|---:|---:|---|
| 1 | `[10.0,NULL,30.0]` | 10 | NULL | 30 | 3 | `05` |
| 2 | `[]` | NULL | NULL | NULL | 0 | 0바이트 BINARY |
| 3 | `NULL` | NULL | NULL | NULL | NULL | NULL |
| 4 | `[NULL]` | NULL | NULL | NULL | 1 | `00` |

2, 3, 4번은 원소 세 개만 보면 구분되지 않습니다. 길이 `N`을 보면 2번은 비어 있고,
3번은 배열 자체가 없고, 4번은 원소 한 개의 값이 비어 있습니다. `A IS NULL`은 3번만 참입니다.
1번의 마스크 `05`는 0번과 2번 위치의 값이 유효하다는 뜻입니다.

다음 조회는 길이와 마스크만 확인하고, 타입 변환과 희소 배열, 잘라낸 구간의 결과를 비교합니다.
함수 결과에서 특정 원소를 꺼낼 때는 `ARRAY_AT`을 사용합니다.

```sql
SELECT ID,ARRAY_LENGTH(A) AS N,ARRAY_VALID_MASK(A) AS MASK FROM M89_ARRAY_LAB ORDER BY ID;
SELECT ARRAY_LENGTH(CAST([1,2] AS DOUBLE[4])) AS CAST_LENGTH;
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536],65535 => -3),65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ARRAY_LENGTH_65K;
SELECT ARRAY_LENGTH(ARRAY_SLICE(A,0,2,2)) AS SLICE_LENGTH,
       ARRAY_AT(ARRAY_SLICE(A,0,2,2),1) AS SECOND_VALUE
FROM M89_ARRAY_LAB WHERE ID=1;
```

CAST 결과의 길이는 2입니다. 희소 배열은 마지막 위치 65535에 -3을 담고 길이는
65,536입니다. 두 칸 간격으로 자른 배열은 길이 2이며 두 번째 값은 30입니다.
네 행을 확인했으면 이번 실습의 `M89_ARRAY_LAB`만 삭제합니다.

```sql
DROP TABLE M89_ARRAY_LAB;
```

### 숫자 범위

정수 타입은 내부 NULL sentinel을 실제 값으로 저장할 수 없습니다.

| 타입 | 저장 가능한 범위 |
|---|---|
| `INT16` | `-32767..32767` |
| `UINT16` | `0..65534` |
| `INT32` | `-2147483647..2147483647` |
| `UINT32` | `0..4294967294` |
| `INT64` | `-9223372036854775807..9223372036854775807` |
| `UINT64` | `0..18446744073709551614` |

`FLOAT`와 `DOUBLE`의 예약된 최대 finite NULL sentinel 값도 실제 요소로 저장할 수
없습니다. 그보다 큰 입력의 Infinity 처리는 대응 scalar 타입과 동일합니다.

### 대상이 없는 ARRAY 타입 추론

`SELECT [1,2,3]`처럼 대상 컬럼이 없는 문맥에서는 전체 요소에서 공통 타입을 추론합니다.

- 모든 non-NULL 요소가 같은 타입이면 그 타입을 유지합니다.
- signed와 unsigned 정수는 모든 값을 담을 수 있는 가장 작은 정수 타입으로 승격합니다.
- signed 정수와 `UINT64`가 함께 있으면 `DECIMAL(20,0)`을 사용합니다.
- `DECIMAL`끼리는 필요한 정수 자릿수와 scale을 합칩니다.
- `FLOAT`만 있으면 `FLOAT`를 유지하고 다른 숫자 타입과 혼합하면 `DOUBLE`로 승격합니다.
- 빈 배열, 모든 요소가 NULL인 배열, 숫자가 아닌 요소 또는 중첩 배열은 추론 오류입니다.

INSERT, UPDATE 또는 prepared parameter처럼 대상 컬럼이 있으면 대상 컬럼의 요소 타입,
cardinality와 `DECIMAL` 메타데이터로 각 요소를 검증합니다.

<a id="whole-null과-element-null"></a>

### 배열 전체가 NULL일 때와 일부 원소만 NULL일 때

`ARRAY` 자체의 NULL과 NULL 요소를 가진 `ARRAY`는 서로 다른 값입니다.

```sql
-- ARRAY 자체가 NULL입니다.
INSERT INTO SENSOR_ARRAY (ID, CHANNELS) VALUES (10, NULL);

-- ARRAY는 존재하며 네 요소가 모두 NULL입니다.
INSERT INTO SENSOR_ARRAY (ID, CHANNELS)
VALUES (11, [NULL, NULL, NULL, NULL]);
```

`NOT NULL`은 `ARRAY` 전체의 NULL만 제한합니다. 따라서 모든 요소가 NULL인 `ARRAY`는
`NOT NULL` 컬럼에도 입력할 수 있습니다.

### INT32 최솟값 보존 {#array-min}

`INT32`에서 `-2147483648`은 NULL 예약값입니다. 배열 리터럴은 숫자를 유지하도록 INT64로 승격합니다.
실제 NULL 요소는 허용합니다. 이 숫자를 NULL이 아닌 원소로 INT32 배열에 넣거나 해당 타입으로 변환하면 오류가 납니다. INT64 배열을 사용하세요.

## 요소 조회

요소 위치는 0부터 시작합니다. 실제 길이가 4이면 유효한 위치는 `0..3`입니다.
앞의 `SENSOR_ARRAY`에서 1번 행은 `FIRST_CHANNEL`이 1.5, `LAST_CHANNEL`이 4.5입니다.
다섯 번째 값인 `CHANNELS[4]`는 없습니다.

```sql
SELECT CHANNELS,
       CHANNELS[0] AS FIRST_CHANNEL,
       CHANNELS[3] AS LAST_CHANNEL,
       CHANNELS[4] AS OUT_OF_RANGE
  FROM SENSOR_ARRAY;
```

다음 경우에는 오류 대신 SQL `NULL`을 반환합니다.

- 인덱스가 음수 또는 실제 길이 이상인 경우
- 인덱스 표현식이 SQL NULL인 경우
- `ARRAY` 전체가 NULL인 경우
- 해당 요소가 NULL인 경우

{{< callout type="warning" >}}
요소 위치를 나타내는 `[위치]`는 따옴표로 감싸지 않은 단순 컬럼명 뒤에만 붙일 수 있습니다.
`A[0]`은 가능하지만
`T.A[0]`과 `"A"[0]`은 `ERR-02010`으로 거절됩니다. 조인으로 이름이 겹친다면 안쪽
쿼리에서 필요한 배열에 고유한 별칭을 주고 바깥 쿼리에서 그 이름을 사용하세요.
{{< /callout >}}

## ARRAY_LENGTH

`ARRAY_LENGTH()`는 배열 전체가 NULL이 아니면 실제 원소 수를 LONG으로 반환합니다.

```sql
SELECT ID, ARRAY_LENGTH(CHANNELS)
  FROM SENSOR_ARRAY;
```

빈 배열은 0을 반환합니다. 모든 원소가 NULL인 배열도 실제 길이를 반환하고, 배열 전체가 NULL이면 NULL입니다.
타입 정보가 없는 `ARRAY_LENGTH(NULL)`은 인자 타입을 결정할 수 없으므로 오류입니다.

## 원소, 구간, 유효 마스크 {#array-functions}

{{< dbms_since "v9.0.0" >}}

| 함수 | 결과와 경계 |
|---|---|
| `ARRAY_AT(a,i)` | 0부터 시작하는 원소 위치. 음수나 실제 길이 이상의 위치는 오류입니다. `a[i]`는 범위 밖에서 SQL NULL을 반환합니다. |
| `ARRAY_SLICE(a,start,count[,stride])` | 같은 원소 타입으로 count개를 반환합니다. start와 count는 0 이상, stride는 1 이상이며 기본 stride는 1입니다. |
| `ARRAY_VALID_MASK(a)` | 낮은 비트부터 원소와 대응하는 BINARY입니다. 유효 원소는 1, NULL과 마지막 바이트의 남는 비트는 0입니다. |

SLICE의 마지막 위치가 실제 길이 이상이면 오류입니다. count가 0이면 start가 실제 길이와
같아도 빈 배열을 반환합니다. NULL 배열은 NULL을 반환하며 길이와 무관한 인자 오류는 검사합니다.
빈 배열의 마스크는 0바이트이고 NULL 배열의 마스크는 SQL NULL입니다.

배열이 `[1,NULL,-3]`일 때 `A[3]`은 NULL입니다. 반면 `ARRAY_AT(A,3)`은
위치가 범위를 벗어났다는 `ERR-02229`를 반환합니다. 위치가 없어도 행을 계속 읽어야 한다면
`A[3]`처럼 열 이름 뒤에 위치를 붙이세요.

```sql
SELECT ARRAY_AT(ARRAY_SPARSE(INT32[65536], 65535 => -3), 65535) AS LAST_VALUE,
       ARRAY_LENGTH(ARRAY_SPARSE(65535 => 7)) AS ELEMENT_COUNT;
```

결과는 LAST_VALUE = -3, ELEMENT_COUNT = 65536입니다.

## ARRAY 전체 CAST

숫자 `ARRAY`는 `CAST(array_expression AS TYPE[N])`로 요소 타입을
전체 변환할 수 있습니다.

```sql
SELECT CAST(CHANNELS AS INT32[4])
  FROM SENSOR_ARRAY;

SELECT CAST(AMOUNTS AS DECIMAL(10,2)[2])
  FROM SENSOR_ARRAY;
```

- 입력은 숫자 `ARRAY` 또는 SQL `NULL`이어야 합니다.
- 대상에는 이 문서의 숫자 요소 타입과 별칭을 사용할 수 있습니다.
- 입력의 실제 길이가 대상 선언 상한 이내이면 그 길이를 보존합니다. 상한을 넘으면 오류입니다.
- whole NULL과 각 element NULL은 변환 뒤에도 유지됩니다.
- 각 non-NULL 요소에는 대응하는 scalar CAST의 숫자 변환 규칙을 적용합니다.
- `DECIMAL[N]`은 `DECIMAL(10,0)[N]`, `DECIMAL(p)[N]`은 `DECIMAL(p,0)[N]`으로
  처리합니다.
- 한 요소라도 범위나 변환 규칙을 위반하면 CAST와 이를 포함한 문장 전체가 실패합니다.

준비된 문장(prepared statement)에서는 CAST 대상이 매개변수와 결과의 요소 타입,
cardinality, DECIMAL의 전체와 소수 자릿수를 결정합니다. 같은 문장에 ARRAY 값, 전체 NULL,
일부 위치만 지정한 sparse ARRAY를 다시 바인딩할 수 있습니다.

```sql
SELECT CAST(? AS INT32[3]);
SELECT CAST(? AS DECIMAL(12,4)[3]);
```

`CASE`와 `UNION ALL`에서 ARRAY 결과를 결합하려면 요소 타입, cardinality와 DECIMAL
precision/scale이 모두 같아야 합니다. 서로 다르면 명시적으로 같은 ARRAY 타입으로
CAST한 뒤 결합합니다.

배열을 다른 숫자 배열로 바꿀 때 다음 변환은 지원하지 않습니다.

- scalar 값을 ARRAY로 확장
- ARRAY를 scalar로 축소
- 선언 상한에 맞추기 위해 원소를 임의로 채우거나 잘라내는 변환
- 문자열, 날짜, IP, BINARY, JSON ARRAY 대상

전체 문법, 숫자 변환과 오류 규칙은
[CAST 함수](/kr/dbms/sql/functions/functions-full/#cast)를 참고하십시오.

## 비교와 표현식

`ARRAY` 전체에 `=`, `<>`, `IS NULL`, `IS NOT NULL`을 사용할 수 있습니다. 같은 위치의
NULL 요소끼리는 전체 `ARRAY` 동등 비교에서 일치합니다. whole NULL 비교는 일반 SQL
NULL 규칙을 따릅니다.

```sql
SELECT ID
  FROM SENSOR_ARRAY
 WHERE CHANNELS = [1.5, NULL, 3.5, 4.5]
    OR CHANNELS[1] IS NULL;
```

요소 표현식은 해당 숫자 타입의 일반 계산과 비교에 사용할 수 있습니다.
위 `OR CHANNELS[1] IS NULL` 조건에는 두 번째 값이 없는 행도 들어옵니다.
배열 전체를 다음 위치에는 사용할 수 없습니다.

- `DISTINCT`
- `GROUP BY`
- `ORDER BY`
- 집계 함수의 DISTINCT 인자

## VIEW, INSERT SELECT, CASE와 upsert

VIEW와 `INSERT ... SELECT`는 요소 타입, cardinality, `DECIMAL` precision과 scale을
보존합니다. 서로 다른 숫자 `ARRAY` 타입으로 입력하면 요소마다 대상 타입으로 변환하고,
한 요소라도 변환할 수 없으면 문장 전체가 실패합니다.

INSERT와 UPDATE의 `CASE` 결과에도 대상 열의 요소 타입과 길이 제한을 적용합니다.
다음은 `ID`와 `AMOUNTS DECIMAL(12,4)[2]`를 갖는 별도의 LOOKUP 테이블 예입니다.

```sql
UPDATE SENSOR_LOOKUP
   SET AMOUNTS = CASE WHEN ID = 1
                     THEN [12345678.1234, NULL]
                     ELSE AMOUNTS
                 END
 WHERE ID = 1;
```

LOOKUP 또는 VOLATILE 테이블의 duplicate-key upsert에서도 direct `ARRAY`, 상수 `CASE`,
prepared whole-ARRAY bind에 같은 변환 규칙을 적용합니다. upsert의 오른쪽 식에서 기존 행
컬럼을 참조할 수 있는지는 각 테이블의 기존 정책을 따릅니다.

## 메타데이터와 표시 형식

`DESC`와 SQL 내보내기에서는 대표 타입 이름과 선언 상한을 표시합니다.

```sql
DESC SENSOR_ARRAY;
```

시스템 카탈로그는 `ARRAY` type code, cardinality, precision과 scale을 개별 필드로
보존합니다. SQLCLI 또는 ODBC의 `SQLColumns()`는 다음 정보를 반환합니다.

- `DATA_TYPE`: `SQL_MACHBASE_ARRAY`
- `TYPE_NAME`: `INT32[3]`, `DECIMAL(12,4)[2]` 같은 canonical 선언
- `COLUMN_SIZE`: cardinality
- `DECIMAL_DIGITS`: `DECIMAL` 요소의 scale

`machsql`, 범용 ODBC text 조회와 Go `database/sql`처럼 문자열 결과가 필요한 경로는
`[value,null,value]` 형식을 사용합니다. 소문자 `null`은 element NULL이며 컬럼 결과의
SQL `NULL`은 whole NULL입니다.

## SDK에서 ARRAY 읽기와 쓰기

먼저 전용 DB에 다음 두 행을 준비하세요. 접속 주소, 포트와 계정 정보는 실습용 값으로 바꿉니다.
언어별 예제는 각각 이 초기 상태에서 시작합니다. C와 Go의 추가 입력 예제는 모두
ID 3을 사용하므로 같은 DB에 이어서 넣으면 LOG 테이블에 두 행이 생깁니다.

```sql
CREATE LOG TABLE SDK_ARRAY_SAMPLE
(
    ID INTEGER,
    A_I32 INT32[3],
    A_U64 UINT64[3],
    A_DEC DECIMAL(12,4)[3]
);

INSERT INTO SDK_ARRAY_SAMPLE VALUES
    (1,
     [1,NULL,-3],
     [1,NULL,18446744073709551614],
     [1.2500,NULL,-3.7500]);
INSERT INTO SDK_ARRAY_SAMPLE (ID) VALUES (2);
```

ID 1은 세 원소 중 가운데 값만 비어 있습니다. ID 2는 세 배열 열 자체가 모두 NULL입니다.
각 언어에서 ID 1의 배열 내부 NULL과 ID 2의 열 전체 NULL을 구분해 읽습니다.
`UINT64`와 `DECIMAL`은 SDK가 제공하는 정밀도 보존 타입을 사용하세요.

### C SQLCLI

typed fetch에는 `SQL_C_MACHBASE_ARRAY`와 `SQL_MACHBASE_ARRAY_DESC`를 사용합니다.

```c
SQLINTEGER values[3] = {0};
SQLLEN elements[3] = {0};
SQLLEN outer = 0;
SQL_MACHBASE_ARRAY_DESC array = {0};

array.struct_size = sizeof(array);
array.element_c_type = SQL_C_SLONG;
array.capacity = 3;
array.values = values;
array.element_indicators = elements;

SQLExecDirect(stmt,
    (SQLCHAR*)"SELECT A_I32 FROM SDK_ARRAY_SAMPLE WHERE ID=1", SQL_NTS);
SQLBindCol(stmt, 1, SQL_C_MACHBASE_ARRAY, &array, sizeof(array), &outer);
SQLFetch(stmt);
/* outer != SQL_NULL_DATA, array.count == 3,
 * values[0] == 1, elements[1] == SQL_NULL_DATA, values[2] == -3 */
```

whole NULL이면 `outer == SQL_NULL_DATA`이고 `array.count == 0`입니다. NULL 요소를
구분하려면 `element_indicators`를 제공해야 합니다. `DECIMAL`을 문자열로 받을 때는
`element_c_type = SQL_C_CHAR`와 요소 버퍼 간 `value_stride`를 설정합니다.

prepared INSERT에서 `capacity`는 값 버퍼 용량, `count`는 실제 원소 수,
`ColumnSize`는 대상 선언 상한으로 설정합니다.

```c
array.count = 3;
SQLPrepare(stmt,
    (SQLCHAR*)"INSERT INTO SDK_ARRAY_SAMPLE(ID,A_I32) VALUES(3,?)", SQL_NTS);
SQLBindParameter(stmt, 1, SQL_PARAM_INPUT,
    SQL_C_MACHBASE_ARRAY, SQL_MACHBASE_ARRAY, 3, 0,
    &array, sizeof(array), &outer);
SQLExecute(stmt);
```

전체 NULL 입력은 `outer = SQL_NULL_DATA`로 지정합니다. ARRAY parameter-set execute는
현재 지원하지 않으며 `HYC00`을 반환합니다. 기존 `SQLAppendBatch`도 ARRAY type code가
없어 ARRAY를 지원하지 않지만 동일한 SQLSTATE를 계약하지는 않습니다.

### C++

C++은 SQLCLI descriptor ABI를 그대로 사용합니다. bind부터 fetch가 끝날 때까지
`vector`의 주소가 바뀌지 않도록 크기를 고정합니다.

```cpp
std::vector<SQLINTEGER> values(3);
std::vector<SQLLEN> indicators(3);
SQLLEN outer = 0;
SQL_MACHBASE_ARRAY_DESC array{};
array.struct_size = sizeof(array);
array.element_c_type = SQL_C_SLONG;
array.capacity = values.size();
array.values = values.data();
array.element_indicators = indicators.data();

SQLBindCol(stmt, 1, SQL_C_MACHBASE_ARRAY,
           &array, sizeof(array), &outer);
```

애플리케이션 모델에서는 whole NULL을
`std::optional<std::vector<std::optional<T>>>`의 바깥 `optional`, element NULL을
안쪽 `optional`로 표현할 수 있습니다.

### Machbase ODBC와 범용 ODBC

Machbase 전용 header를 사용하는 ODBC C 프로그램은 C SQLCLI와 같은 ARRAY descriptor를
사용합니다. 전용 타입을 해석하지 않는 범용 도구는 canonical text로 조회하거나 요소를
각각 projection합니다.

```sql
SELECT ID, A_I32, A_I32[0], A_I32[1], A_I32[2]
  FROM SDK_ARRAY_SAMPLE
 ORDER BY ID;
```

### JDBC

JDBC는 `java.sql.Array`를 반환합니다. `UINT64`는 `BigInteger`, `DECIMAL`은
`BigDecimal`로 보존합니다.

```java
try (Connection con = DriverManager.getConnection(
         "jdbc:machbase://127.0.0.1:5656/machbasedb", "SYS", "MANAGER");
     Statement st = con.createStatement();
     ResultSet rs = st.executeQuery(
         "SELECT A_I32 FROM SDK_ARRAY_SAMPLE ORDER BY ID")) {
    rs.next();
    java.sql.Array sqlArray = rs.getArray(1);
    Object[] values = (Object[])sqlArray.getArray();
    // [Integer(1), null, Integer(-3)]
    rs.next();
    assert rs.getArray(1) == null && rs.wasNull();
}
```

metadata의 JDBC type은 `Types.ARRAY`, precision은 cardinality, `DECIMAL` scale은 요소
scale입니다. `Connection.createArrayOf()`로 만든 값을 `PreparedStatement.setArray()`에
전달할 수 있습니다.

### Python

Python은 ARRAY를 `list`, element NULL과 whole NULL을 각각 내부 `None`과 컬럼 자체의
`None`으로 반환합니다. `UINT64`는 arbitrary precision `int`, `DECIMAL`은 `Decimal`입니다.

```python
from decimal import Decimal
from machbaseAPI import connect

conn = connect(host="127.0.0.1", port=5656,
               user="SYS", password="MANAGER")
try:
    rows = conn.cursor(dictionary=True).execute(
        "SELECT A_I32,A_U64,A_DEC FROM SDK_ARRAY_SAMPLE ORDER BY ID"
    ).fetchall()
    assert rows[0]["A_I32"] == [1, None, -3]
    assert rows[0]["A_U64"][2] == 18446744073709551614
    assert rows[0]["A_DEC"][0] == Decimal("1.2500")
    assert rows[1]["A_I32"] is None
finally:
    conn.close()
```

prepared `execute()`와 `executemany()`는 `list` 또는 `tuple`을 ARRAY로 encode합니다.
`cursor.column_metadata`에서 ARRAY type code, cardinality와 `DECIMAL` 요소 metadata를
확인할 수 있습니다.

### Node.js

Node.js는 ARRAY를 JavaScript `Array`로 반환합니다. `INT64`와 `UINT64`는 `bigint`,
`DECIMAL`은 정밀도 보존을 위해 문자열로 반환합니다.

```javascript
const { createConnection } = require('@machbase/ts-client');
const conn = createConnection({
  host: '127.0.0.1', port: 5656, user: 'SYS', password: 'MANAGER',
});
await conn.connect();
try {
  const [rows] = await conn.query(
    'SELECT A_I32,A_U64,A_DEC FROM SDK_ARRAY_SAMPLE ORDER BY ID',
  );
  console.log(rows[0].A_I32); // [1, null, -3]
  console.log(rows[0].A_U64); // [1n, null, 18446744073709551614n]
  console.log(rows[1].A_I32); // null: whole NULL
} finally {
  await conn.end();
}
```

`JSON.stringify()` 전에 `bigint`를 문자열로 바꾸고 `DECIMAL` 문자열을 `Number`로 강제
변환하지 마십시오. prepared statement의 `getColumns()`에서 ARRAY cardinality와 요소
precision/scale metadata를 확인할 수 있습니다.

### .NET full/legacy provider

MachConnector40 full/legacy provider는 ARRAY를 `object[]`로 반환합니다. element NULL은
배열 안의 `null`, whole NULL은 `IsDBNull()`로 구분합니다.

```csharp
using Mach.Data.MachClient;
using var conn = new MachConnection(
    "SERVER=127.0.0.1;PORT_NO=5656;UID=SYS;PWD=MANAGER");
conn.Open();
using var cmd = new MachCommand(
    "SELECT A_I32 FROM SDK_ARRAY_SAMPLE ORDER BY ID", conn);
using var reader = cmd.ExecuteReader();
reader.Read();
var values = (object[])reader.GetValue(0);
Console.WriteLine((int)values[0]);
Console.WriteLine(values[1] is null);
reader.Read();
Console.WriteLine(reader.IsDBNull(0));
```

각 요소는 `short`, `ushort`, `int`, `uint`, `long`, `ulong`, `float`, `double`,
`decimal`입니다. CLR `decimal` 범위를 벗어나는 값은 invariant 문자열로 반환합니다.
`GetSchemaTable()`은 provider type, cardinality, element scale과 `object[]` field type을
제공합니다.

### Go neo-client

이 예제는 [Go 드라이버](/kr/dbms/connect/go/)의 `github.com/machbase/neo-client/v2`로
Machbase DBMS에 직접 접속합니다. 선택한 모듈 버전에 0부터 시작하는 ARRAY API가 있는지 확인하세요.
v1용 코드와 v2용 API는 다릅니다. 별도 제공받은 모듈을 사용하는 경우 `go.work` 또는
`replace`로 사용하는 소스를 명확히 지정합니다.

```go
import (
    "context"
    "database/sql"
    "fmt"

    client "github.com/machbase/neo-client/v2"
    "github.com/machbase/neo-client/v2/api"
)

db, err := sql.Open(client.DefaultDriverName, dsn)
if err != nil { return err }
defer db.Close()

dense, err := api.NewArray(api.SqlTypeInt32,
    int32(10), nil, int32(30))
if err != nil { return err }
if _, err = db.ExecContext(context.Background(),
    "INSERT INTO SDK_ARRAY_SAMPLE(ID,A_I32) VALUES(3,?)", dense); err != nil {
    return err
}

rows, err := db.QueryContext(context.Background(),
    "SELECT A_I32 FROM SDK_ARRAY_SAMPLE WHERE ID=3")
if err != nil { return err }
defer rows.Close()
for rows.Next() {
    var raw sql.NullString
    if err := rows.Scan(&raw); err != nil { return err }
    fmt.Println(raw.String) // [10,null,30]
}
return rows.Err()
```

`database/sql` 결과 경계는 canonical 문자열을 제공합니다. `sql.NullString`으로 whole
NULL을 확인하고 유효한 값이면 `array.Scan(raw.String)`, whole NULL이면
`array.Scan(nil)`로 해석합니다. 원래의 narrow integer와 `FLOAT` 타입까지 보존하려면
요소 metadata로 receiver를 먼저 만듭니다. `DECIMAL` precision/scale은
`NewSparseArrayWithMeta()`로 지정합니다.

`ColumnTypes()`의 `DatabaseTypeName()`은 ARRAY 타입 이름을, `DecimalSize()`는
`DECIMAL` 요소 precision/scale을 제공합니다. 현재 `Length()`는 cardinality가 아니라
encoded payload byte length이므로 cardinality로 사용하면 안 됩니다. 표준
`database/sql` metadata만으로 cardinality를 직접 얻을 수 없습니다.

## 명령행 도구와 데이터 이동

### machsql

`machsql`은 canonical `ARRAY` 문자열을 출력합니다.

```sql
SELECT ID, CHANNELS, ARRAY_LENGTH(CHANNELS), CHANNELS[1]
  FROM SENSOR_ARRAY
 ORDER BY ID;
```

SQL 파일로 저장한 뒤 다음과 같이 실행할 수 있습니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -p MANAGER -f array_query.sql
```

### machloader

machloader의 text 입력과 출력은 canonical `[value,null,value]` 형식을 사용합니다.
delimiter나 quote가 ARRAY 내부에 포함되므로 CSV에서는 ARRAY 필드를 enclosure로
감쌉니다.

```csv
1,"[1.5,null,3.5,4.5]"
```

whole NULL과 all-element-NULL `ARRAY`가 서로 바뀌지 않는지 round trip으로 확인합니다.
CSV 자동 테이블 생성에서는 `ARRAY`를 자동 추론하지 않으므로 테이블을 먼저 명시적으로
생성합니다.

### backup, restore와 mount

backup과 restore는 요소 타입, cardinality, `DECIMAL` precision/scale과 NULL 정보를
보존합니다. mount 조회도 같은 결과와 메타데이터를 제공합니다. ARRAY를 포함하는 데이터는
서버와 물리 데이터의 META 주·부 버전이 일치해야 합니다. 8.7의 물리 백업은 9.0에서 직접 열 수 없습니다.
이전 계획은 [논리 반출과 재적재](/kr/dbms/operations/install/upgrade/#storage-format-migration)를 확인하세요.

## 버전과 오류 처리

- `ARRAY` 타입은 Machbase DBMS 8.7.0에서 지원합니다.
- SQL의 `A[0]`과 Machbase 전용 SDK의 위치는 0부터 셉니다.
  원래 1부터 시작하는 코드를 옮길 때만 위치에서 1을 뺍니다. 이미 0부터 센다면 유지합니다.
- 가변 길이와 대형 배열에는 Native 4.0.5 이상을 지원하는 9.0 서버와 SDK를 함께 사용합니다.
- 지원하지 않는 서버 또는 SDK에서는 ARRAY를 다른 타입으로 자동 변환하지 않고 오류를
  반환합니다.
- 입력할 때 선언 상한, 위치나 요소 변환이 잘못되면 문장 전체가 실패합니다.
  일부만 저장하지 않습니다. 조회에서 `A[i]`가 범위 밖일 때와 구분하세요.
- 애플리케이션은 whole NULL과 all-element-NULL `ARRAY`를 별개의 값으로 처리해야 합니다.
- 이 문서는 Machbase DBMS의 SQL과 SDK 기능을 다루며 Machbase Neo, HTTP, TQL과 ILP는
  범위에 포함하지 않습니다.

## 대형 배열 전송 크기

65,536원소 dense 값은 6바이트 길이 헤더, 8,192바이트 NULL 비트맵과 원소로 구성됩니다.
INT32, FLOAT는 270,342바이트이며 INT64, DOUBLE은 532,486바이트입니다. DECIMAL은
선언 정밀도에 따라 원소 크기가 달라집니다. 이 값은 개별 ARRAY payload의 크기입니다.

[선언, 입력, 결과를 확인하는 SQL](/assets/dbms-9.0/array-read/array.sql)과
[DFQ JOIN 실습](/kr/dbms/files/read/analysis-load/#read-storage-join)을 참고하십시오.

## Native 4.0.5와 APPEND

{{< dbms_since "v9.0.0" >}}

9.0 서버와 SDK는 가변 길이 ARRAY와 대형 ARRAY 메타데이터를 사용합니다. SQLCLI APPEND의 mBoolean은 0 또는 1, mDateOnly는
2000-01-01 기준 일수, mTimeNanos는 자정 이후 나노초입니다.

[SDK 지원 범위](/kr/dbms/connect/sdk-support-scope/)

## 숫자 배열 저장과 복원 {#copy-array}

{{< dbms_since "v9.0.0" >}}

한 행의 배열 전체를 저장하려면 `SELECT id, a`를 사용합니다. 개별 측정값을 별도 열로 저장하려면 `SELECT id, a[0], a[1], a[2]`처럼 원소를 선택합니다.

파일로 배열 전체를 복사할 때는 정수와 실수 배열을 지원합니다. 이 경로에서 DECIMAL 배열은 지원하지 않습니다. [숫자 배열 저장과 복원](/kr/dbms/files/export/types/#numeric-arrays) ·
[COPY / READ](/kr/dbms/files/export/formats/#array-formats)

## 필드의 바이트를 BINARY로 읽기 {#binary-fields}

{{< dbms_since "v9.0.0" >}}

`project.image=data`로 필드를 선택하고 `type.image=BINARY` 또는 `type.image=VARBINARY`로 바이트를 받습니다. 원소별 계산에는 숫자
ARRAY를 사용합니다. [필드의 바이트를 BINARY로 읽기](/kr/dbms/files/read/read-options/#binary-fields)
