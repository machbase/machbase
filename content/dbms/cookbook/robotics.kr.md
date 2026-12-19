---
type: dbms
toc: true
title: "로봇 관절과 힘 센서의 시각 정렬"
weight: 6
domain: "robotics"
description: "관절 신호를 정렬하고 두 작업 주기의 차이를 재생합니다."
linkTitle: "로봇·Physical AI"
---

{{< dbms_since "v9.0.0" >}} Standard

4초 작업을 두 번 재현합니다. 관절 각도 J1·J2(°), 각속도(°/s), 토크(N·m)는 1초마다, 힘(N)은 0.5초마다 기록합니다.
작업 주기와 단계 번호를 함께 저장해야 같은 동작끼리 비교할 수 있습니다.

[로봇·Physical AI ZIP](/assets/examples/robotics.zip) ·
[sample.csv](/assets/examples/robotics/sample.csv) ·
[sample.json](/assets/examples/robotics/sample.json) ·
[setup.sql](/assets/examples/robotics/setup.sql) · [analysis.sql](/assets/examples/robotics/analysis.sql)

개별 파일이 브라우저에서 열리면 ZIP을 풀어 사용하세요. 예제 시각은 2026-01-01 UTC 기준입니다.

## 표본에서 확인하기 {#sample}

{{< sector-lab >}}

재생한 뒤 2초와 6초를 번갈아 선택하세요. 단계 2의 J1은 60°에서 85°로 변합니다. J2로 바꾸면 50°와 65°입니다. 토크는 3에서 6 N·m로 늘어납니다.
그림은 두 관절의 상대각으로 계산한 평면 모형입니다.

## 테이블과 데이터 준비 {#load}

`RT_ARM`의 `NAME`은 `ARM_01`, `TIME`은 관측 시각, `VALUE`는 관절 J1 각도(°)입니다.

생성할 테이블은 `RT_ARM`, `RT_FORCE`, `RT_POSE`, `RT_ARM_CHECK`입니다. `RT_ARM_CHECK`는 Neo의 자동화 실습에서만 사용합니다.

[빠른 시작](/kr/dbms/getting-started/quick-start/)에서 준비한 **빈 실습 DB**에서
[setup.sql](/assets/examples/robotics/setup.sql)을 한 번 실행하세요.
앞서 Neo에서 같은 DB에 적재했다면 [저장 결과](#verify)부터 확인하세요. 아래 테이블 정의는 준비 파일의 일부입니다.

[schema.sql](/assets/examples/robotics/schema.sql) · 기본 테이블 정의 발췌

```sql
CREATE TAG TABLE RT_ARM (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED,
    J2 DOUBLE,
    SPEED_DPS DOUBLE,
    TORQUE_NM DOUBLE,
    CYCLE_ID INTEGER,
    STEP_ID INTEGER
);
```

### 직접 검산하기 {#verify}

[verify.sql](/assets/examples/robotics/verify.sql)의 `ARM_01` 조회 결과는 **8건**입니다. 최대 토크(N·m)의 값이 **6**인지 확인하세요.

```sql
SELECT COUNT(*) AS N, MAX(TORQUE_NM) AS METRIC FROM RT_ARM WHERE NAME = 'ARM_01';
```

바로 보이지 않으면 `EXEC TABLE_FLUSH(RT_ARM);` 후 다시 조회합니다. 건수가 더 많으면 중복 입력 여부를 확인하고 새 실습 DB에서 한 가지 방법으로만 입력하세요.

결과표에는 UTC 시각을 표시합니다. SQL 도구의 [시간대](/kr/dbms/query/time-zones/)가 한국 표준시라면
첫 관측은 00:00:00 UTC와 같은 순간인 **09:00:00**로 보입니다.

## 관절과 힘을 같은 시각에 맞추기 {#analyze}

[analysis.sql](/assets/examples/robotics/analysis.sql)

```sql
SELECT a.CYCLE_ID, a.STEP_ID, a.VALUE AS J1, a.J2, a.TORQUE_NM,
       f.VALUE AS FORCE_N, TO_TIMESTAMP(f.TIME) AS FORCE_NS
FROM RT_ARM a ASOF JOIN RT_FORCE f
ON a.NAME = f.NAME TOLERANCE 500ms
ORDER BY a.TIME;
```

단계 2에 해당하는 두 행입니다.

| CYCLE_ID | STEP_ID | J1 | J2 | TORQUE_NM | FORCE_N | FORCE_NS |
|---|---|---|---|---|---|---|
| 1 | 2 | 60 | 50 | 3 | 6 | 1767225602000000000 |
| 2 | 2 | 85 | 65 | 6 | 11 | 1767225606000000000 |

관절 측정 8건을 왼쪽에 두고 힘 측정 16건을 연결합니다. `ASOF JOIN`은 같은 팔에서 현재 또는 직전 500 ms 이내의 마지막 힘을 고릅니다.
단계 2에서 첫 주기는 **60°, 50°, 3 N·m, 6 N**, 두 번째 주기는 **85°, 65°, 6 N·m, 11 N**입니다.
6.5초의 9 N은 6초 동작 이후의 값입니다. 시계가 다른 장치라면 시간 동기화 상태부터 확인하세요.

## 주기별 자세와 배열 원소 비교 {#detail}

[detail.sql](/assets/examples/robotics/detail.sql)

```sql
SELECT STEP_ID, MAX(CASE WHEN CYCLE_ID = 1 THEN VALUE END) AS BASE_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN VALUE END) AS TEST_J1,
       MAX(CASE WHEN CYCLE_ID = 2 THEN TORQUE_NM END) AS TEST_NM
FROM RT_ARM WHERE NAME = 'ARM_01'
GROUP BY STEP_ID ORDER BY STEP_ID;

SELECT TS, ANGLES[0] AS J1, ANGLES[1] AS J2
FROM RT_POSE ORDER BY TS;
```

| STEP_ID | BASE_J1 | TEST_J1 | TEST_NM |
|---|---|---|---|
| 0 | 0 | 0 | 1 |
| 1 | 30 | 30 | 2 |
| 2 | 60 | 85 | 6 |
| 3 | 20 | 20 | 2 |

단계마다 한 주기에 한 행씩 있습니다. 이 조건에서 `MAX(CASE …)`로 두 주기를 나란히 놓으면 단계 2의 J1만 25° 차이 납니다.
자세를 한 번에 읽을 때는 `RT_POSE`의 `DOUBLE[2]`에 담은 두 각도를 `ANGLES[0]`과 `ANGLES[1]`로 조회합니다. LOG 테이블의 `TS`는 측정 시각입니다.

## 다음 단계 {#next}

[Neo에서 대시보드와 API 만들기](/kr/neo/cookbook/robotics/#dashboard) · [다른 SQL 실습](/kr/dbms/cookbook/)
