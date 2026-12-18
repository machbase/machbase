---
type: dbms-v2
title: "BOOLEAN · 참, 거짓, 미정"
weight: 60
toc: true
description: "장치가 멈춘 상태와 아직 상태를 보내지 않은 경우를 나누고 조건마다 남는 행을 확인합니다."
original: /kr/dbms/reference/sql/types/boolean/
---

{{< dbms_since "v9.0.0" >}}

장치의 작동 여부를 저장할 때는 `BOOLEAN`을 사용합니다. 작동 중이면 `TRUE`, 정지했으면 `FALSE`, 상태를 아직 수신하지 못했다면 `NULL`로 구분합니다.

```sql
SELECT TRUE, FALSE, TRUE AND NULL, FALSE AND NULL;
```

결과는 `true`, `false`, `NULL`, `false`입니다. 상태가 알려진 행만 찾으려면 `IS NOT NULL`을 사용합니다.

## 정지한 장치와 응답 없는 장치

빈 실습용 DB에 세 장치를 등록합니다. 1번은 정지, 2번은 가동, 3번은 아직 응답이 없습니다.

```sql
CREATE LOOKUP TABLE device_flags (
    id INTEGER PRIMARY KEY,
    active BOOLEAN DEFAULT 0
);
INSERT INTO device_flags VALUES (1, 0);
INSERT INTO device_flags VALUES (2, 1);
INSERT INTO device_flags VALUES (3, NULL);

SELECT COUNT(*) AS total, COUNT(active) AS known FROM device_flags;
SELECT id FROM device_flags WHERE active ORDER BY id;
SELECT id FROM device_flags WHERE NOT active ORDER BY id;
SELECT id FROM device_flags WHERE active IS NOT TRUE ORDER BY id;
```

| 확인하려는 상태 | 조건 | ID |
|---|---|---|
| 가동 중 | `WHERE active` | 2 |
| 정지 확인 | `WHERE NOT active` | 1 |
| 가동을 확인할 수 없음 | `WHERE active IS NOT TRUE` | 1, 3 |

전체는 3행이고, 상태를 아는 장치는 `COUNT(active) = 2`입니다.
정지한 장치만 세어야 하는 보고서에는 `NOT active`를 씁니다. 연락이 없는 장치까지
점검 대상이면 `active IS NOT TRUE`를 씁니다.

이 실습에서 만든 테이블은 `DROP TABLE device_flags;`로 정리합니다.

## 입력과 비교

| 입력 방식 | 정수 0 | 정수 1 | 그 밖의 정수 |
|---|---|---|---|
| INSERT, UPDATE, DEFAULT, 정수 바인드, 비교 | 거짓 | 참 | 자동 변환 불가 |
| `CAST(정수 AS BOOLEAN)` | 거짓 | 참 | 참 |

실수와 DECIMAL은 자동으로 참·거짓으로 변환되지 않습니다.
여러 상태 코드에 서로 다른 뜻이 있다면 정수 열을 유지하세요.

[입력 예제](/kr/dbms-v2/schema-design/schema-objects-definition/#schedule)

```sql
SELECT CAST(TRUE AS INTEGER), CAST(FALSE AS INTEGER),
       CAST(NULL AS BOOLEAN);
```

참과 거짓을 정수로 변환하면 각각 1과 0입니다. NULL은 그대로 유지됩니다.

## NULL과 조건식

```sql
SELECT NULL IS UNKNOWN AS undecided,
       FALSE AND NULL AS and_result,
       TRUE OR NULL AS or_result;
SELECT CAST('yes' AS BOOLEAN) AS enabled,
       CAST(0 AS BOOLEAN) AS disabled,
       CAST(TRUE AS INTEGER) AS one_value;
SELECT TRUE OR NULL, FALSE AND NULL, NOT TRUE, TRUE AND NULL;
```

| SQL | 결과 |
|---|---|
| TRUE OR NULL | true |
| FALSE AND NULL | false |
| NOT TRUE | false |
| TRUE AND NULL | NULL |

`WHERE`는 참인 행만 남깁니다. 숫자만 쓰면 `ERR-02135`가 발생합니다.
참인 행만 세려면 `WHERE flag`로 제한하고 `COUNT(*)`를 사용합니다.
BOOLEAN에는 `SUM`, `AVG`, `MIN`, `MAX`를 적용할 수 없습니다.

문자열 변환은 대소문자와 양끝 공백을 무시합니다. 참은 true, yes, on, 1이고 거짓은 false, no, off, 0입니다. t, n, of처럼 유일한 접두어는
허용하지만 o는 모호합니다. 명시적 정수 CAST에서는 0 외의 정수가 모두 참입니다.

```sql
SELECT CAST(2 AS BOOLEAN), CAST(-1 AS BOOLEAN), CAST('of' AS BOOLEAN);
```

첫 두 값은 true, 마지막 값은 false입니다. 다음 예제에서는 2번만 조회되다가 UPDATE 후 1번과 2번이 조회됩니다.

```sql
CREATE LOOKUP TABLE MB90_duty_flag (
    id INTEGER PRIMARY KEY,
    active BOOLEAN DEFAULT 0
);
INSERT INTO MB90_duty_flag VALUES(1, 0);
INSERT INTO MB90_duty_flag VALUES(2, 1);
SELECT id FROM MB90_duty_flag WHERE active = 1;
UPDATE MB90_duty_flag SET active = 1 WHERE id = 1;
SELECT id FROM MB90_duty_flag WHERE 1 = active ORDER BY id;
SELECT TRUE = 1, FALSE = 0;
```

마지막 두 비교 결과는 모두 참입니다. 결과를 확인한 뒤 방금 만든 테이블만 정리합니다.

```sql
DROP TABLE MB90_duty_flag;
```

`IN (0, 1)`과 `BETWEEN 0 AND 1`은 NULL을 제외합니다. Cluster의 분산 IN 하위 질의는 WHERE 최상위 AND 조건에서 사용합니다. 분산 NOT IN 하위 질의는 7050 오류입니다. 값 목록을 쓰는 NOT IN은 허용됩니다.

### BOOL과 미정 값

```sql
SELECT CAST('yes' AS BOOL), NULL IS NOT TRUE;
```

BOOL은 BOOLEAN과 같습니다. 두 결과는 모두 true입니다. WHERE NOT flag는 거짓만, WHERE flag IS NOT TRUE는 미정까지 포함합니다. 숫자만
조건으로 쓰는 아래 예는 2135로 거절됩니다.

```sql
SELECT 1 WHERE 1;
```

### 표시 형식과 조건

```sql
SELECT TRUE AS flag, 1 AS n, 0 = 1 AS matched, CAST(NULL AS BOOLEAN) AS missing;
SELECT TRUE AS t, FALSE AS f;
SELECT CAST(NULL AS BOOLEAN) AS n;
SELECT TRUE OR NULL AS a, FALSE AND NULL AS b, NOT TRUE AS c;
SELECT 1 AS n WHERE TRUE AND NULL;
```

첫 결과의 true는 논리값이고 1은 정수입니다. NULL 값을 반환하는 행과 조건에 맞지 않아 한 행도 반환하지 않는 결과를 구분하세요.
