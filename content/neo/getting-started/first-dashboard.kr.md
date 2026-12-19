---
title: "내 데이터에 맞는 첫 대시보드 만들기"
linkTitle: "첫 대시보드"
weight: 17
toc: true
---

분야를 고르면 예제 데이터와 완성된 대시보드를 함께 받을 수 있습니다. `preview.dsh`는 테이블 없이 열 수 있고,
`dashboard.dsh`는 같은 데이터를 저장한 후 사용합니다. 분야마다 사용할 시각 범위와 패널 SQL이 다릅니다.

{{< sector-cards >}}

## 패널 구성 따라 하기 · 펌프 진동 {#pump}

**목표**는 1초 간격의 진동 속도 8건을 그려 가장 큰 값과 시각을 찾는 것입니다.
[설치](/kr/neo/getting-started/installation/)한 서버를 [시작](/kr/neo/getting-started/start-stop/)하고
[웹 UI](/kr/neo/getting-started/webui/)에 로그인하세요. 아래 두 방법 모두 읽기 전용 SQL을 사용합니다.

[전체 예제 (.zip)](/assets/industrial/field-guide.zip) · [원본 CSV](/assets/industrial/pump.csv)

## 완성된 화면 먼저 열기 {#open}

1. [펌프 대시보드 파일](/assets/industrial/pump-preview.dsh)을 내려받습니다. 브라우저에 내용이 보이면 링크를 다른 이름으로 저장하세요.
2. Neo의 새 탭으로 파일을 끌어 놓거나 **Open a file**을 누릅니다. 이전 화면의 이름은 **Drop & Open**입니다.
3. 가장 높은 점에 포인터를 올립니다. **시작 3초 뒤에 7.800 mm/s**가 표시됩니다.

![펌프 진동 여덟 점과 00시 00분 03초의 최고점](/images/neo/pump-board.png)

이 파일은 SQL에 포함된 고정값으로 동작합니다. 새로 고침을 해도 값은 바뀌지 않습니다.
실제 수집을 시험하려면 [HTTP와 MQTT 입력](/kr/neo/ingestion/)으로 진행하세요.

## 직접 만들기 {#build}

1. 새 탭에서 **Dashboard**를 엽니다.
2. 상단 **TIME**에서 시작과 끝을 아래 표처럼 입력하고 **Apply**를 누릅니다.
3. **+**로 새 패널을 만들고 **Line**을 선택합니다. **Series**의 연필 아이콘 **Switch to typing**을 누릅니다.
4. [미리보기 SQL](/assets/industrial/pump-preview.sql) 전체를 붙여 넣습니다. 제목을 `PUMP_07 · Vibration (mm/s)`로 입력하고 **Apply**로 확인합니다.
5. **Save**로 패널을 추가하고 대시보드를 새 이름으로 저장합니다. 저장된 `.dsh`는 **Explorer**에서 다시 엽니다.

| 화면의 시간대 | From | To |
|---|---|---|
| UTC | 2026-01-01 00:00:00 | 2026-01-01 00:00:08 |
| 한국·일본 표준시(UTC+9) | 2026-01-01 09:00:00 | 2026-01-01 09:00:08 |

![UTC 기준으로 입력한 TIME 범위](/images/neo/pump-time.png)

패널 SQL의 첫 열은 유닉스 에포크 기준 **밀리초**, 두 번째 열은 진동 속도입니다.
마지막 행은 시작 7초 뒤이며, 끝 시각은 한 칸 더 넓게 잡았습니다.

```sql
SELECT * FROM (
SELECT 1767225600000 AS TIME, 2.1 AS VIBRATION
UNION ALL SELECT 1767225601000 AS TIME, 2.4 AS VIBRATION
UNION ALL SELECT 1767225602000 AS TIME, 2.3 AS VIBRATION
UNION ALL SELECT 1767225603000 AS TIME, 7.8 AS VIBRATION
UNION ALL SELECT 1767225604000 AS TIME, 4.1 AS VIBRATION
UNION ALL SELECT 1767225605000 AS TIME, 2.5 AS VIBRATION
UNION ALL SELECT 1767225606000 AS TIME, 2.2 AS VIBRATION
UNION ALL SELECT 1767225607000 AS TIME, 2.6 AS VIBRATION
) ORDER BY 1;
```

![Apply로 확인한 Line 패널과 진동 최고점](/images/neo/pump-panel.png)

## 그래프와 읽은 값 비교하기 {#verify}

아래 그래프에서 3초를 선택하고 4초 평균과 비교하세요. 순간 최고값이 평균에 가려질 수 있습니다.

{{< pump-signal >}}

- **보이는 점이 없다면** 기본 범위 `now-1h` 대신 위의 고정 시각을 입력하고 화면의 시간대를 확인하세요.
- **축이 엉뚱한 날짜라면** 패널의 밀리초 값과 DBMS의 나노초 입력값을 섞지 않았는지 확인하세요.
- **저장한 데이터로 바꾸려면** [TAG 테이블 준비](/kr/neo/storage/) 후 [시리즈 설정](/kr/neo/visualization/)을 따라 하세요.
