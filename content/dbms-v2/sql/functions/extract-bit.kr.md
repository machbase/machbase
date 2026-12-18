---
type: dbms-v2
title: EXTRACT_BIT
weight: 234
toc: true
hiddenNav: true
funcgroup: 변환
description: 바이너리 프레임 안의 비트나 숫자를 추출합니다. 필드 위치와 바이트 순서를 확인합니다.
original: /kr/dbms/reference/sql/functions/functions-full/
---

**Machbase 9.0 Standard 실행 예제**

```sql
SELECT EXTRACT_BIT(X'80',0), EXTRACT_LE_BIT(X'80',0);
```

**이 입력의 결과 타입**  `SHORT`, `SHORT`

**예상 결과**  `1`, `0`

0x80의 최상위 비트는 1이고 최하위 비트는 0입니다. 같은 위치 0의 의미가 다릅니다. 입력은 BINARY 또는 VARBINARY입니다.

함께 보기 · [EXTRACT_LE_BIT](/kr/dbms-v2/sql/functions/extract-le-bit/) · [EXTRACT_LONG](/kr/dbms-v2/sql/functions/extract-long/) · [EXTRACT_ULONG](/kr/dbms-v2/sql/functions/extract-ulong/) · [EXTRACT_LE_LONG](/kr/dbms-v2/sql/functions/extract-le-long/) · [EXTRACT_LE_ULONG](/kr/dbms-v2/sql/functions/extract-le-ulong/)

## 문법과 사용 조건 {#reference}

{{< v2-cut >}}

바이너리 프레임에서 비트를 추출하는 함수 모음입니다.
`EXTRACT_*`는 빅엔디안, `EXTRACT_LE_*`는 리틀엔디안 모델을 사용합니다.
모든 함수는 `BINARY/VARBINARY`를 입력으로 받으며 frame이 NULL이면 결과도 NULL입니다.

**엔디안 모델**

- `EXTRACT_*`: MSB 우선 (`bit 0`은 `byte[0]`의 MSB)
- `EXTRACT_LE_*`: LSB 우선 (`bit 0`은 `byte[0]`의 LSB)
- 비트 인덱스는 프레임 전체 기준으로 0부터 시작합니다.

**공통 규칙**

- 단일 비트: `0 <= bit_pos < frame_bits`
- 범위 추출: `start_bit >= 0`, `1 <= bit_count <= 64`,
  `start_bit + bit_count <= frame_bits`
- `EXTRACT_FLOAT*`는 32비트, `EXTRACT_DOUBLE*`는 64비트를 읽습니다.
- signed 추출은 2의 보수(two's complement)로 해석하고 64비트로 부호 확장합니다.
- 범위 오류: `ERR_QP_INVALID_ARG_VALUE` (`ERR-02229` 계열)
- 인자 타입 오류: `ERR_QP_FUNCTION_ARG_TYPE`

### EXTRACT_BIT

```
EXTRACT_BIT(frame, bit_pos) / EXTRACT_LE_BIT(frame, bit_pos) → TINYINT
```

단일 비트를 0 또는 1로 반환합니다.

```sql
-- frame = 0x80 (1000 0000)
SELECT EXTRACT_BIT(frame, 0)    AS be_bit0,
       EXTRACT_LE_BIT(frame, 0) AS le_bit0
FROM (SELECT X'80' AS frame) bits;
```

### EXTRACT_LONG, EXTRACT_ULONG

```
EXTRACT_ULONG(frame, start_bit, bit_count) → BIGINT UNSIGNED
EXTRACT_LE_ULONG(frame, start_bit, bit_count) → BIGINT UNSIGNED
EXTRACT_LONG(frame, start_bit, bit_count) → BIGINT
EXTRACT_LE_LONG(frame, start_bit, bit_count) → BIGINT
```

1~64비트를 부호 없는/2의 보수 정수로 읽습니다.

```sql
-- frame = 0x12 34
SELECT EXTRACT_ULONG(frame, 0, 16)    AS be_u16,  -- 0x1234
       EXTRACT_LE_ULONG(frame, 0, 16) AS le_u16   -- 0x3412
FROM (SELECT X'1234' AS frame) bytes_in;
```

첫 열은 4,660이고 두 번째 열은 13,330입니다. 같은 2바이트를 읽어도 어느 바이트를 상위 자리로 해석하느냐에 따라 달라집니다.

### EXTRACT_FLOAT,EXTRACT_DOUBLE

```
EXTRACT_FLOAT(frame, start_bit) → FLOAT
EXTRACT_LE_FLOAT(frame, start_bit) → FLOAT
EXTRACT_DOUBLE(frame, start_bit) → DOUBLE
EXTRACT_LE_DOUBLE(frame, start_bit) → DOUBLE
```

32/64비트를 IEEE754 float/double로 재해석하며, 지정한 비트 구간이 frame 안에
들어와야 합니다.

```sql
SELECT EXTRACT_FLOAT(frame, 0)      AS be_f32,
       EXTRACT_LE_FLOAT(frame, 0)   AS le_f32,
       EXTRACT_DOUBLE(frame, 64)    AS be_f64,
       EXTRACT_LE_DOUBLE(frame, 64) AS le_f64
FROM (SELECT X'3F800000000000003FF0000000000000' AS frame) sensor_bin;
```

### EXTRACT_SCALED_DOUBLE

```
EXTRACT_SCALED_DOUBLE(frame, start_bit, bit_count, signed, scale, offset) → DOUBLE
EXTRACT_LE_SCALED_DOUBLE(frame, start_bit, bit_count, signed, scale, offset) → DOUBLE
```

1~64비트를 `signed=0`이면 부호 없는 값, `signed=1`이면 2의 보수 signed 값으로
읽고 `raw * scale + offset`을 반환합니다.

```sql
-- 20비트 센서값, scale 0.01, offset -40.0
SELECT EXTRACT_SCALED_DOUBLE(frame, 0, 20, 0, 0.01, -40.0)    AS be_value,
       EXTRACT_LE_SCALED_DOUBLE(frame, 0, 20, 0, 0.01, -40.0) AS le_value
FROM (SELECT X'010203' AS frame) sample;
```

이 설정에서는 앞의 20비트를 큰 쪽부터 읽으면 약 1.28, 작은 쪽부터 읽으면 약 1,931.21이 됩니다.
실제 센서 프레임은 장비 사양에서 바이트 순서, 비트 시작 위치, 부호 여부를 먼저 확인하세요.
