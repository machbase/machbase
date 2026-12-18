---
type: dbms-v2
toc: true
title: 첫 센서 기록 저장하기
weight: 31
description: 한 모터에서 10초 간격으로 수집한 온도 세 건을 저장합니다. 이어지는 실습에서 두 번째 모터를 추가합니다.
nextstep: getting-started/first-query
---

{{< dbms_since >}}

태그 이름에는 측정 대상을, 시간에는 **장비에서 읽은 시각**을 담습니다.
여러 모터에서 온도가 들어와도 측정 구조가 같으면 이름으로 구분해 한 TAG 테이블에서 관리할 수 있습니다.

{{< v2-path "실습 순서" "모터 A" "10초 간격 3건" "V2_TEMPS" "시간순 조회" >}}

## 1. 빈 실습 DB에서 테이블 만들기

[10분 빠른 시작](/kr/dbms-v2/getting-started/quick-start/)과 같은 방법으로 서버에 연결합니다.
`V2_TEMPS`가 이미 있으면 그 테이블을 재사용하지 마세요. 다른 실습 DB를 선택하거나
전체 실습에서 사용할 새 이름을 지정합니다. 이름을 바꿨다면 **첫 센서 SQL과 모터 B 입력,
Python 프로그램, 정리 SQL**의 `V2_TEMPS`도 모두 같은 이름으로 바꾸세요.
연결 정보는 자동으로 전달되지 않으므로 세 단계에서 같은 서버와 DB, 계정을 사용합니다.

[첫 센서 SQL](/assets/dbms-v2/start/first-sensor.sql)을 한 번 실행하거나 아래 문장을 순서대로 실행하세요.

```sql
CREATE TAG TABLE V2_TEMPS (
    name VARCHAR(40) PRIMARY KEY,
    time DATETIME BASETIME,
    value DOUBLE SUMMARIZED
);
```

| 열 | 입력 예 | 이유 |
|---|---|---|
| name | motor-A | 같은 모터에서 매번 같은 태그 이름을 사용합니다. |
| time | 2026-01-01 10:00:00 | `BASETIME`으로 지정한 측정 시각입니다. |
| value | 31 | 같은 단위(°C)의 측정값입니다. |

## 2. 온도 세 건 입력

```sql
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:00'), 31);
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:10'), 35);
INSERT INTO V2_TEMPS VALUES ('motor-A', TO_DATE('2026-01-01 10:00:20'), 34);
EXEC TABLE_FLUSH(V2_TEMPS);
```

`TABLE_FLUSH`는 실습에서 버퍼의 데이터를 내리기 위해 호출합니다.
매 입력 후 호출할 필요는 없습니다. 실시간 수집에서는 [데이터 가시성](/kr/dbms-v2/architecture/visibility/)도 확인하세요.

## 3. 태그 이름으로 결과 확인

```sql
SELECT name, time, value
FROM V2_TEMPS
WHERE name = 'motor-A'
ORDER BY time;
```

| 이름 | 시각 | 온도(°C) |
|---|---|---:|
| motor-A | 10:00:00 | 31 |
| motor-A | 10:00:10 | 35 |
| motor-A | 10:00:20 | 34 |

같은 이름이 세 번 나오는 것이 정상입니다. 각 행은 서로 다른 시각의 측정입니다.
테이블을 유지한 채 [두 모터의 변화량](/kr/dbms-v2/getting-started/first-query/)으로 진행합니다.

## 여기서 마칠 때만 정리

아래 명령은 테이블과 데이터를 모두 제거합니다. 이 실습에서 직접 만든 테이블인지 확인하세요.

```sql
DROP TABLE V2_TEMPS;
```
