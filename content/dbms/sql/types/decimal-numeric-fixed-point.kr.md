---
type: dbms
title: "DECIMAL · NUMERIC 고정소수점"
weight: 20
toc: true
description: "단가, 세율, 계측값에 필요한 전체 자릿수와 소수 자릿수를 정하고 반올림 뒤의 범위를 확인합니다."
aliases:
  - /dbms/reference/sql/types/decimal-numeric-fixed-point/
  - /dbms-9.0/reference/sql/types/decimal-numeric-fixed-point/
---

{{< dbms_since "v8.7.0" >}}

소수 두 자리까지 금액을 그대로 보관하려면 `DECIMAL(M,2)`를 사용합니다.
`M`은 정수부와 소수부를 합친 자리 수입니다. 예를 들어 `DECIMAL(5,2)`는
정수부 세 자리, 소수부 두 자리로 −999.99부터 999.99까지 저장합니다.

`NUMERIC`, `DEC`, `FIXED`, `NUMBER`는 `DECIMAL`의 별칭입니다.
`NUMBER`는 Machbase의 호환용 별칭입니다. `DESC`, `SHOW`와 결과 메타데이터에는
대표 이름 `DECIMAL`이 표시됩니다.

## 선언 문법

```text
DECIMAL
DECIMAL(precision)
DECIMAL(precision, scale)

NUMERIC
NUMERIC(precision)
NUMERIC(precision, scale)
```

| 선언 | 해석 |
|------|------|
| `DECIMAL` | `DECIMAL(10,0)` |
| `DECIMAL(M)` | `DECIMAL(M,0)` |
| `DECIMAL(M,D)` | precision `M`, scale `D` |

- precision은 전체 유효 숫자 수이며 `1`부터 `65`까지 지정합니다.
- scale은 소수점 이하 숫자 수이며 `0`부터 `30`까지 지정합니다.
- scale은 precision보다 클 수 없습니다.
- `UNSIGNED`와 `ZEROFILL`은 지원하지 않습니다.
- `CREATE TABLE`에서 `DECIMAL(M,D)` 뒤에 `DEFAULT`를 붙이면 구문 오류가 발생합니다.
  값을 지정해야 하는 경우 INSERT 대상 열과 값 목록에 명시하세요.

```sql
CREATE TRANSACTION TABLE invoice_rate (
    invoice_id LONG PRIMARY KEY,
    amount     DECIMAL(18,2),
    tax_rate   NUMERIC(7,4)
);
```

## 반올림과 범위 초과

입력 값의 소수 자릿수가 scale을 초과하면 0에서 멀어지는 방향의 절반 올림
(round-half-away-from-zero)을 적용합니다.

```sql
CREATE TRANSACTION TABLE decimal_rounding (
    id     INTEGER PRIMARY KEY,
    amount DECIMAL(5,2)
);

INSERT INTO decimal_rounding VALUES (1, 1.235);   -- 1.24
INSERT INTO decimal_rounding VALUES (2, -1.235);  -- -1.24
```

소수부를 반올림하면서 정수부 자릿수가 늘어날 수 있습니다. 아래는 모두 `DECIMAL(5,2)` 기준입니다.

| 입력 | 반올림 결과 | 저장 여부 |
|---:|---:|---|
| 1.235 | 1.24 | 저장 |
| −1.235 | −1.24 | 저장 |
| 999.994 | 999.99 | 저장 |
| 999.995 | 1000.00 | 정수부 네 자리로 범위를 넘어 `ERR-02053` |

범위를 벗어난 값은 오류로 처리합니다. NULL은 숫자와 별도로 관리하므로
계측값 0.00과 값을 모르는 상태를 구분할 수 있습니다.

## 테이블 타입별 지원

| 테이블 타입 | DECIMAL 컬럼 | 주요 사용 위치 |
|------------|:------------:|----------------|
| LOG | O | 금액과 정산 이벤트의 정확한 집계 |
| TAG | O | 정해진 소수 자릿수의 계측값과 집계 대상 열 |
| VOLATILE | O | 상태와 캐시 값, 기본 키 |
| LOOKUP | O | 기준 금액과 비율, 기본 키와 보조 인덱스 |
| TRANSACTION | O | 관계형 업무 데이터, PK/UNIQUE/일반 인덱스 |

```sql
CREATE LOG TABLE payment_log (
    occurred_at DATETIME,
    amount      DECIMAL(18,2)
);

CREATE TAG TABLE meter_value (
    name   VARCHAR(80) PRIMARY KEY,
    time   DATETIME BASETIME,
    value  DECIMAL(24,6)
);

CREATE VOLATILE TABLE exchange_cache (
    rate_key DECIMAL(12,6) PRIMARY KEY,
    label    VARCHAR(32)
);

CREATE LOOKUP TABLE price_rule (
    rule_id LONG PRIMARY KEY,
    amount  DECIMAL(18,2)
);
```

Cluster Edition에서는 LOG/TAG 테이블의 DECIMAL 컬럼과 DDL 전파를 지원합니다. TRANSACTION 테이블은
DECIMAL 타입과 무관하게 Standard Edition에서 사용합니다.

## 비교와 인덱스

모든 테이블 엔진은 동일한 DECIMAL 비교 규칙을 사용합니다. 표현 scale이 달라도 수치가 같으면
동일한 값으로 비교합니다.

```sql
-- 1, 1.0, 1.00은 equality, PK, UNIQUE 비교에서 같은 값입니다.
SELECT * FROM price_rule WHERE amount = 1.00;
```

VOLATILE과 LOOKUP의 기본 키 인덱스, TRANSACTION의 일반, UNIQUE, PRIMARY KEY 인덱스에
DECIMAL을 사용할 수 있습니다. TRANSACTION 인덱스의 동등 비교, 범위 검색, 정렬은 모두 같은 수치 순서를 따릅니다.

뷰가 반환하는 DECIMAL 열도 전체 자릿수와 소수 자릿수를 유지합니다. `DESC`, `SHOW`,
`M$SYS_COLUMNS`와 클라이언트 result metadata에서 precision과 scale을 각각 확인할 수 있습니다.

## 식과 집계 함수

`+`, `-`, `*`, `/`, `ROUND`, `TRUNC`, [CAST](/kr/dbms/sql/functions/functions-full/#cast)와 다음 집계와 정렬 연산에서
DECIMAL 값을 사용할 수 있습니다.

- `SUM`, `AVG`, `MIN`, `MAX`
- `GROUP BY`, `ORDER BY`, `DISTINCT`

고정소수점 계산을 지원하지 않는 고급 통계 함수, 백분위수, `TOP_K` 등은 DECIMAL 값을 DOUBLE로
변환해 계산하므로 결과가 근삿값일 수 있습니다.

## 입출력과 클라이언트 매핑

machloader의 `.fmt`, CSV import/export와 Append 경로는 부호, NULL, precision과 scale을
보존합니다. 부동소수점 타입을 경유하지 않고 문자열 또는 각 언어의 decimal 타입으로
전달하십시오.

| 인터페이스 | 권장 매핑 |
|-----------|-----------|
| ODBC | `SQL_DECIMAL` / `SQL_NUMERIC`, `SQL_C_NUMERIC` |
| JDBC | `java.math.BigDecimal` |
| Python | `decimal.Decimal` |
| Node.js | decimal-compatible 문자열 또는 connector의 decimal 표현 |
| .NET | `decimal`, `DbType.Decimal` |

Go에서 NUMERIC 값을 처리할 때도 `float64`를 거치지 않고 드라이버가 제공하는 고정소수점 타입이나 문자열로 전달합니다.

## 타입 선택

- 통화, 세율, 정산값처럼 10진수 정확성이 필요하면 `DECIMAL`을 사용합니다.
- 센서 실수처럼 근삿값과 넓은 지수 범위가 중요하면 `FLOAT` 또는 `DOUBLE`을 사용합니다.
- 저장, 비교, 연산 중 DECIMAL을 DOUBLE로 변환하면 반올림 차이가 생길 수 있습니다.
