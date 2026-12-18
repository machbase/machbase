---
type: dbms-v2
toc: true
title: INSERT로 한 행씩 확인하기
weight: 10
description: 테이블의 열 순서가 바뀌어도 입력의 의미가 유지되도록 대상 열 이름을 명시합니다.
---

{{< dbms_since >}}

## 첫 입력

[첫 센서 테이블](/kr/dbms-v2/getting-started/first-sensor/)에서 `V2_TEMPS`를 만든 상태로 다음 한 행을 추가합니다.
기존 세 건과 시각이 겹치지 않는 예입니다. 이 문장은 한 번만 실행하세요.

```sql
INSERT INTO V2_TEMPS (name, time, value)
VALUES ('motor-A', TO_DATE('2026-01-01 10:00:30'), 36);
```

## 입력 성공과 조회 결과 구분

INSERT의 결과가 1행이면 다시 입력하지 않습니다. 아래의 좁은 시간 조건으로 곧바로 읽으면
TAG의 입력 반영 시점 때문에 일시적으로 0행이 나올 수 있습니다.
같은 WHERE 조건을 유지한 채 SELECT만 다시 실행하세요.

이 실습에서는 다음 명령으로 버퍼를 내린 뒤 측정값을 확인합니다.
운영 중인 모든 입력마다 호출하는 명령은 아닙니다.

```sql
EXEC TABLE_FLUSH(V2_TEMPS);
```

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
  AND time >= TO_DATE('2026-01-01 10:00:30')
  AND time <  TO_DATE('2026-01-01 10:00:31');
```

입력이 반영되면 10시 00분 30초의 값 36이 한 건입니다.
계속 보이지 않으면 연결한 DB와 태그 이름, 세션 시간대를 대조하고
[읽기 경로와 가시성](/kr/dbms-v2/architecture/visibility/)을 확인하세요.
같은 입력을 여러 번 실행했다면 먼저 [중복 처리 조건](/kr/dbms-v2/ingestion/quality/)을 확인하세요.

## 어떤 열을 직접 넣을까요?

- 태그 이름은 장비 안에서만 유일할 수 있습니다. 다른 공장에도 같은 장비가 있으면 이름 규칙에 공장 ID를 포함합니다.
- 장비 시각은 입력 프로그램이 알고 있는 시간대를 함께 관리합니다.
- DEFAULT가 있는 열을 생략하는 것과 SQL NULL을 직접 지정하는 것은 다릅니다.
- 반복 실행에는 문자열 조합 대신 파라미터 바인딩을 적용하세요.

[INSERT 전체 문법](/kr/dbms-v2/sql/syntax/dml-syntax/#insert-into) · [이름 있는 인자](/kr/dbms-v2/sql/syntax/named-bind-parameter-syntax/) · [실습 정리](/assets/dbms-v2/start/finish-sensor.sql)
