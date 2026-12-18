---
type: dbms-v2
toc: true
title: 두 모터의 최신 온도와 변화량
weight: 32
description: 현재 온도가 가장 높은 모터와 가장 많이 상승한 모터가 같은지 확인합니다.
nextstep: getting-started/first-python
---

{{< dbms_since "v9.0.0" >}}

**9.0 Standard**의 [첫 센서 실습](/kr/dbms-v2/getting-started/first-sensor/)에 이어 실행합니다.
`V2_TEMPS`에 motor-A가 세 건 있어야 합니다. [모터 B 추가와 조회 SQL](/assets/dbms-v2/start/first-query.sql)은
아래 본문과 같습니다. 둘 중 한 방법으로만 실행하세요.

이미 실행했는지 기억나지 않으면 먼저 모터별 건수를 확인합니다.

```sql
SELECT name, COUNT(*) AS n FROM V2_TEMPS GROUP BY name ORDER BY name;
```

- A만 3건이면 1단계부터 시작합니다.
- A가 3건, B가 2건이면 입력을 생략하고 [2단계의 조회](#latest)부터 실행하세요.
- 그 외에는 추가 입력을 멈추고 연결한 DB, 테이블 이름과 기존 측정 시각을 대조합니다.

## 1. 다른 간격으로 들어온 모터 B 추가

```sql
INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:00'), 22);
INSERT INTO V2_TEMPS VALUES ('motor-B', TO_DATE('2026-01-01 10:00:15'), 28);
EXEC TABLE_FLUSH(V2_TEMPS);
```

## 2. 이름별로 마지막 관측 선택 {#latest}

```sql
SELECT name, time, value
FROM V2_TEMPS
LATEST ON time PARTITION BY name
ORDER BY name;
```

| 이름 | 마지막 측정 | 온도 |
|---|---|---:|
| motor-A | 10:00:20 | 34 |
| motor-B | 10:00:15 | 28 |

두 행의 시각이 다릅니다. 전체에서 가장 늦은 시각 하나로만 필터링하면 motor-B가 빠집니다.

## 3. 같은 모터의 직전 값과 비교

```sql
SELECT name, time, value,
       value - LAG(value, 1) OVER (
           PARTITION BY name ORDER BY time
       ) AS delta
FROM V2_TEMPS
ORDER BY name, time;
```

| 이름 | 시각 | 온도 | 직전 대비 변화량 |
|---|---|---:|---:|
| motor-A | 10:00:00 | 31 | NULL |
| motor-A | 10:00:10 | 35 | +4 |
| motor-A | 10:00:20 | 34 | −1 |
| motor-B | 10:00:00 | 22 | NULL |
| motor-B | 10:00:15 | 28 | +6 |

**마지막 온도는 A가 높고 마지막 두 관측 사이의 상승폭은 B가 큽니다.**
두 모터는 측정 간격이 다르므로 시간당 변화율을 구하려면 각 시각 차이로 나눠야 합니다.
첫 측정의 NULL은 비교할 값이 없다는 뜻입니다. 이 행을 0으로 바꾸면 변화가 없는 행과 구별할 수 없습니다.

- [Python으로 집계](/kr/dbms-v2/getting-started/first-python/)를 계속하려면 테이블을 유지합니다.
- 여기서 끝내면 [실습 정리 SQL](/assets/dbms-v2/start/finish-sensor.sql)로 직접 만든 테이블만 삭제합니다.
- 같은 시각의 관측이 여러 개라면 [동률 처리](/kr/dbms-v2/troubleshooting/tie-conflict/)를 확인합니다.
