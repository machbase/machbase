---
title: "Timer로 주기적인 점검 결과 기록하기"
linkTitle: "자동화"
weight: 90
toc: true
---

주기적으로 저장할 지표부터 정하세요. 예제는 체결가의 VWAP, 관측 전력량, 로봇의 최대 토크 등을 같은 형식으로 기록합니다. 직접 한 번 실행하고 결과를 확인한 뒤 주기를 설정하세요.

{{< sector-links "timer" >}}

## 따라 하기 · 펌프 진동 {#pump}

현장 작업자가 매번 같은 쿼리를 실행하는 대신 **점검 시각과 결과**를 보관합니다.
[펌프 원본](/kr/neo/storage/)은 그대로 두고 별도의 LOG 테이블에 씁니다.

## 먼저 한 번 실행하기 {#once}

1. 빈 실습 DB의 SQL 탭에서 아래 테이블을 한 번 만드세요. 같은 이름이 있다면 새 실습 환경을 사용합니다.

```sql
CREATE LOG TABLE EDGE_CHECK (RUN_AT DATETIME, SAMPLES LONG, PEAK DOUBLE);
```

2. **TQL** 탭에서 [pump-summary.tql](/assets/industrial/pump-summary.tql)을 직접 실행하고 최상위 폴더에 저장합니다.

```js
SQL("SELECT COUNT(*), MAX(VALUE) FROM EDGE_PUMP WHERE NAME = 'PUMP_07'")
SQL("INSERT INTO EDGE_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

3. SQL 탭에서 `SAMPLES=8`, `PEAK=7.8`인 한 행을 확인합니다. `RUN_AT`은 점검 시각입니다. 센서의 측정 시각은 원본에 남습니다.

```sql
SELECT RUN_AT, SAMPLES, PEAK FROM EDGE_CHECK
ORDER BY RUN_AT DESC LIMIT 3;
```

## 주기적으로 실행하고 중지하기 {#timer}

- [Timer](/kr/neo/timer/)의 **+**에서 ID를 `pump_check`, 주기를 `@every 1m`, 파일을 `pump-summary.tql`로 지정합니다.
- 자동 시작은 끄고 등록한 뒤 필요할 때만 시작하세요. 두 주기가 지난 뒤 같은 SQL로 실행 시각을 비교합니다.
- 확인 후 타이머를 **중지**합니다. 더 이상 필요하지 않다면 해당 실습 타이머만 삭제하세요. 중지해도 기록은 남습니다.

매번 `PUMP_07` 전체를 집계합니다. 같은 8건을 다시 읽으므로 두 행의 최고값이 같아도 정상입니다.
실제 운영에서는 집계 범위와 보존 기간을 먼저 정하고 [운영 상태](/kr/neo/operations/)를 확인하세요.
