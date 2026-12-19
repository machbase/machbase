---
title: "HTTP·MQTT·Bridge로 데이터 받기"
linkTitle: "수집과 연결"
weight: 30
toc: true
---

파일의 열 순서와 시각 단위를 먼저 확인하세요. 아래에서 분야를 고르면 같은 표본을 HTTP CSV, HTTP JSON 또는 MQTT 중 한 가지 방법으로 입력할 수 있습니다.

{{< sector-links "load" >}}

## 따라 하기 · 펌프 진동 {#pump}

파일로 받은 측정값과 계속 들어오는 메시지를 같은 테이블에 저장해 봅니다.
터미널 없이 웹 UI로 실습하려면 [저장과 SQL](/kr/neo/storage/)의 준비 SQL로 바로 가세요.

| 데이터가 있는 곳 | 선택 | 첫 확인 |
|---|---|---|
| 게이트웨이의 CSV 파일 | [HTTP 쓰기](/kr/neo/api-http/write/) | 응답의 성공 여부와 입력 건수 |
| 장비가 직접 발행하는 메시지 | [MQTT](/kr/neo/api-mqtt/write/) | 토픽, 태그, 마지막 측정 시각 |
| 외부 DB나 기존 브로커 | [Bridge](/kr/neo/bridges/) | 연결 대상과 구독할 토픽 또는 조회문 |

## 빈 실습 테이블 준비 {#prepare}

[웹 UI](/kr/neo/getting-started/webui/)의 SQL 탭에서 아래 문장을 한 번만 실행하세요.
이미 같은 이름이 있으면 기존 행을 지우지 말고 다른 실습 DB를 사용합니다.
[API 보안](/kr/neo/security/)에서 실습용 토큰을 발급하고 터미널의 `NEO_TOKEN` 환경 변수에 설정합니다.
예제는 같은 장비의 로컬 서버와 Bash를 사용합니다.

[테이블 생성 SQL 받기](/assets/industrial/pump-create.sql)

```sql
CREATE TAG TABLE EDGE_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);
```

## HTTP로 여덟 행 입력 {#http}

[CSV 파일](/assets/industrial/pump.csv)을 `pump.csv`로 저장한 디렉터리에서 실행합니다.
첫 줄은 열 이름이고 `1767225600000`은 밀리초이므로 `header=skip`과 `timeformat=ms`를 지정합니다.

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @pump.csv \
  "http://127.0.0.1:5654/db/write/EDGE_PUMP?timeformat=ms&header=skip"
```

응답에서 `success`가 참이고 8건이 입력됐는지 확인하세요. 중간에 오류가 나면 일부 행이
이미 저장됐을 수 있습니다. 전체 파일을 재전송하기 전에 아래 SQL로 확인하세요.

## MQTT로 다른 펌프 한 건 입력 {#mqtt}

MQTT 클라이언트 `mosquitto_pub`을 준비합니다. 기본 토큰 인증에서는 토큰을 사용자 이름으로 보냅니다.
이 CSV 토픽에는 헤더 없이 **나노초**를 사용합니다. HTTP의 13자리 값을 그대로 보내지 마세요.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/EDGE_PUMP:csv -m 'PUMP_08,1767225600000000000,2.1'
```

```sql
EXEC TABLE_FLUSH(EDGE_PUMP);
SELECT NAME, COUNT(*) AS N, MAX(VALUE) AS PEAK
FROM EDGE_PUMP GROUP BY NAME ORDER BY NAME;
```

`PUMP_07`은 8건과 최고값 7.8, `PUMP_08`은 1건과 2.1입니다. MQTT를 건너뛰면 첫 태그만 보입니다.
이미 브로커가 있다면 [MQTT 브리지](/kr/neo/bridges/mqtt/)로 연결하고
[구독자 설정](/kr/neo/bridges/grance/)에서 대상 토픽과 저장 경로를 정하세요.
같은 토픽을 두 경로에서 중복 수집하지 않도록 합니다.

[입력값 필터링](/kr/neo/processing/) · [파일 일괄 가져오기](/kr/neo/import-export/) · [시간대](/kr/neo/options/tz/)
