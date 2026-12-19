---
title: "저장된 데이터를 대시보드로 공유하기"
linkTitle: "시각화"
weight: 70
toc: true
---

표본의 시간대와 패널의 시간 범위를 맞추세요. 분야별 파일에는 고정값을 그리는 미리보기와 테이블을 읽는 대시보드가 들어 있습니다.

{{< sector-links "dashboard" >}}

## 따라 하기 · 펌프 진동 {#pump}

[첫 대시보드](/kr/neo/getting-started/first-dashboard/)는 예제 SQL의 고정값을 사용합니다.
이제 [저장해 둔 데이터](/kr/neo/storage/)를 읽는 패널을 만들고 두 차트를 비교합니다.

## TAG 테이블에서 시리즈 만들기 {#series}

**Dashboard → + → Line**을 열고 [Series](/kr/neo/dashboard/chart-setting/)에서 다음 값을 지정합니다.

| 항목 | 설정 | 이유 |
|---|---|---|
| Table / Tag | `EDGE_PUMP` / `PUMP_07` | 다른 펌프와 섞이지 않도록 합니다. |
| Time field / Value field | `TIME` / `VALUE` | 측정 시각을 가로축에 둡니다. |
| Aggregator | `value` | 원본 8건으로 최고점을 확인합니다. |
| Alias | `PUMP_07 (mm/s)` | 범례에 장비와 단위를 남깁니다. |

**TIME**은 UTC 2026-01-01 00:00:00부터 00:00:08까지로 맞추세요. 한국 표준시는 09:00:00부터 09:00:08까지입니다.
**Apply** 후 최고값이 7.8인지 확인하고 **Save**로 패널을 추가합니다.
선택지가 없는 경우 **Switch to typing**에서 아래 SQL로 같은 값을 그릴 수 있습니다.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TIME_MS, VALUE AS VIBRATION
FROM EDGE_PUMP WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

## 교대조에 전달하기 {#handoff}

1. [패널 설정](/kr/neo/dashboard/panel/)의 범위가 대시보드 전체 범위를 덮어쓰는지 확인합니다.
2. 과거 사건을 전달할 때는 절대 시각과 시간대를 함께 기록합니다. 연속 수집 중에는 `now`,
   저장된 마지막 자료를 기준으로 볼 때는 `last`를 선택합니다.
3. 대시보드를 저장하고 [공유](/kr/neo/dashboard/board/)에서 보기 전용 링크를 복사합니다. 받는 사람도 로그인해야 합니다.
4. TAG 패널에서는 **Show Taganalyzer**로 구간을 조사합니다. 촬영 자료가 있다면 [영상 동기화](/kr/neo/dashboard/video-panel/)로 같은 시각을 대조하세요.
