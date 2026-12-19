---
toc: true
title: "API 오류와 서버 부하 비교하기"
weight: 3
domain: "it"
description: "응답 지연과 오류 직전의 서버 부하를 비교합니다."
linkTitle: "IT·인프라"
---

**지금은 정상인데 왜 요청이 실패했을까요?** API_01의 요청 8건과 별도 오류 로그 2건을 함께 봅니다.
행마다 요청 1건의 응답시간(ms), 상태 코드, 당시 CPU·메모리·디스크 사용률(%)과 수신량(MB)을 담았습니다.

[IT·인프라 ZIP](/assets/examples/it.zip) · [sample.csv](/assets/examples/it/sample.csv) ·
[sample.json](/assets/examples/it/sample.json) · [preview.dsh](/assets/examples/it/preview.dsh) ·
[dashboard.dsh](/assets/examples/it/dashboard.dsh)

개별 파일이 브라우저에서 열리면 ZIP을 풀어 사용하세요. 예제 시각은 2026-01-01 UTC 기준입니다.

## 그래프에서 표본 비교하기 {#sample}

{{< sector-lab >}}

전체 8초에서 CPU 기준을 85%로 두면 2건, 95%로 올리면 1건입니다. HTTP 500 이상은 그대로 2건이므로 오류율은 25%입니다.
4~7초 구간에서 4초의 610 ms와 7초의 48 ms를 비교하세요.

## Neo에서 첫 화면 열기 {#open}

1. [Neo를 설치하고 시작](/kr/neo/getting-started/)한 뒤 [웹 UI](/kr/neo/getting-started/webui/)에 로그인합니다.
2. 새 탭에서 **Open a file**로 [preview.dsh](/assets/examples/it/preview.dsh)를 엽니다.
   이 파일은 [preview.sql](/assets/examples/it/preview.sql)의 고정값으로 그려서 테이블이 필요 없습니다.
3. 선 위에 포인터를 올려 **API_01에서 4초에 96%까지 치솟은 CPU 사용률**을 확인합니다. 새로 고침해도 표본은 그대로입니다.

![API_01에서 4초에 96%까지 치솟은 CPU 사용률](/images/examples/it.png)

## 표본을 테이블에 저장하기 {#load}

`RT_HOST`의 `NAME`은 `API_01`, `TIME`은 관측 시각, `VALUE`는 CPU 사용률(%)입니다.

생성할 테이블은 `RT_HOST`, `RT_ERROR`, `RT_HOST_CHECK`입니다. `RT_HOST_CHECK`는 Neo의 자동화 실습에서만 사용합니다.

**한 가지 방법만 선택하세요.** 같은 DB에 이미 적재했다면 [검증](#verify)으로 이동합니다.

- **SQL 탭만 사용** — 빈 실습 DB에서 [setup.sql](/assets/examples/it/setup.sql) 전체를 한 번 실행하고 [검증](#verify)으로 이동합니다.
- **HTTP 또는 MQTT로 수집** — 빈 실습 DB에서 [schema.sql](/assets/examples/it/schema.sql)만 실행한 뒤 아래 세 명령 중 하나를
  사용합니다. 관련 데이터가 있으면 이 파일에서 함께 준비합니다.

로컬 서버용 [토큰](/kr/neo/security/)을 환경 변수 `NEO_TOKEN`에 설정하고 압축을 푼 분야 폴더에서 Bash로 실행하세요.
HTTP 응답의 `success`와 입력 건수를 확인합니다. 오류가 나면 재전송 전에 이미 입력된 행부터 조회합니다.

### HTTP · 헤더가 있는 CSV와 밀리초 {#csv}

[sample.csv](/assets/examples/it/sample.csv)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @sample.csv \
  "http://127.0.0.1:5654/db/write/RT_HOST?timeformat=ms&header=skip"
```

### HTTP · 열 순서를 지정한 JSON과 밀리초 {#json}

[sample.json](/assets/examples/it/sample.json)

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: application/json" --data-binary @sample.json \
  "http://127.0.0.1:5654/db/write/RT_HOST?timeformat=ms"
```

### MQTT · 헤더 없는 CSV와 나노초 {#mqtt}

[mqtt.csv](/assets/examples/it/mqtt.csv) · `mosquitto_pub`의 사용자 이름에 토큰을 지정합니다. 전송 후에는 SQL로 실제 저장 여부를 확인하세요.

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/RT_HOST:csv -q 1 -f mqtt.csv
```

### 저장된 값 확인 {#verify}

[verify.sql](/assets/examples/it/verify.sql)의 `API_01` 조회 결과는 **8건**입니다.
HTTP 500 이상 응답 비율(%)의 값이 **25**인지 확인하세요.

```sql
SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01';
```

바로 보이지 않으면 `EXEC TABLE_FLUSH(RT_HOST);` 후 다시 조회합니다. 건수가 더 많으면 중복 입력 여부를 확인하고 새 실습 DB에서 한 가지 방법으로만 입력하세요.

## TQL과 JSH로 기준값 비교하기 {#process}

[TQL](/kr/neo/tql/) 탭에서 [process.tql](/assets/examples/it/process.tql)을 실행합니다.
CPU 사용률이 **85% 이상**인 2건의 시각(ns)과 값이 CSV로 출력됩니다.

```js
SQL("SELECT TO_TIMESTAMP(TIME), VALUE FROM RT_HOST WHERE NAME = 'API_01' ORDER BY TIME")
FILTER(value(1) >= 85)
CSV()
```

[JSH](/kr/neo/jsh/)로 [example.js](/assets/examples/it/example.js)의 배열에 같은 기준을 적용합니다.
이 파일은 DB를 읽지 않습니다. 두 파일의 기준값을 같이 바꿔 건수를 비교하세요.

```js
const values = [33, 38, 58, 91, 96, 70, 40, 35];
const matches = values.filter(v => v >= 85);
console.println(JSON.stringify({ count: matches.length, peak: Math.max(...values) }));
```

```bash
machbase-neo jsh -C @./example.js
```

```json
{"count": 2, "peak": 96}
```

## 저장된 데이터 분석하기 {#analyze}

CPU 최고값만으로는 어떤 요청이 실패했는지 알기 어렵습니다. `analysis.sql`로 오류 메시지를 대조하고 `detail.sql`로 두 서버의 최근값과 응답시간 분포를 비교하세요.

[analysis.sql](/assets/examples/it/analysis.sql) · [detail.sql](/assets/examples/it/detail.sql) ·
[오류 발생 직전의 부하 확인 · DBMS](/kr/dbms/cookbook/it/#analyze)

## 저장된 값으로 대시보드 만들기 {#dashboard}

새 탭에서 [dashboard.dsh](/assets/examples/it/dashboard.dsh)를 열어 앞의 미리보기와 대조합니다.
이 패널은 `RT_HOST`에서 CPU 사용률을 읽습니다. 직접 만들려면 **Dashboard → + → Line → Series → Switch to typing**에
[dashboard.sql](/assets/examples/it/dashboard.sql)을 넣고 **Apply → Save**를 누르세요.

```sql
SELECT TO_TIMESTAMP(TIME) / 1000000 AS TS_MS, VALUE AS READING
FROM RT_HOST WHERE NAME = 'API_01' ORDER BY TIME;
```

**TIME** · 2026-01-01 00:00:00 – 00:00:08 UTC

한국·일본 표준시 · 2026-01-01 09:00:00 – 09:00:08 (UTC+9)

패널의 첫 열은 밀리초입니다. 비어 보이면 화면의 시간대(한국은 UTC+9)와 고정 범위부터 확인합니다. 실시간으로 전환할 때는 최근 구간으로 범위를 바꾸고 SQL에도 같은 시간
조건을 추가하세요.

## 앱에서 결과 읽기 {#api}

[웹 UI](/kr/neo/getting-started/webui/)에서 `it` 폴더를 만들고 [api.tql](/assets/examples/it/api.tql)을
`it/api.tql`로 저장합니다. `N`은 건수, `METRIC`은 HTTP 500 이상 응답 비율(%)입니다.

```js
SQL("SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01'")
JSON()
```

`NEO_TOKEN`을 설정한 터미널에서 [client.py](/assets/examples/it/client.py)를 실행하세요.
기본 서버는 `http://127.0.0.1:5654`입니다. 다른 서버는 `NEO_URL`로 지정합니다. 인증 오류가 나면 토큰과 권한을, 404가 나오면 파일 경로를 확인하세요.

```bash
python3 client.py
# 8 25
```

## 점검 결과 기록과 중지 {#timer}

1. [summary.tql](/assets/examples/it/summary.tql)을 `it/summary.tql`로 저장하고 직접 한 번 실행합니다.

```js
SQL("SELECT COUNT(*) AS N, 100.0 * SUM(CASE WHEN HTTP_CODE >= 500 THEN 1 ELSE 0 END) / COUNT(*) AS METRIC FROM RT_HOST WHERE NAME = 'API_01'")
SQL("INSERT INTO RT_HOST_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

2. [history.sql](/assets/examples/it/history.sql)로 `SAMPLES=8`과 `METRIC=25`을 확인합니다. `RUN_AT`은 실행 시각입니다.
3. 주기 실행이 필요하면 [Timer](/kr/neo/timer/)에서 ID `check_it`, 주기 `@every 1m`, 파일 `it/summary.tql`로 등록합니다.
   **자동 시작을 끈 채** 직접 시작하세요.
4. 두 주기가 지난 뒤 아래 쿼리로 실행 시각을 확인하고 타이머를 **중지**합니다. 다음 1분간 새 기록이 생기지 않는지 확인한 뒤 직접 만든 타이머만 삭제합니다.

```sql
SELECT RUN_AT, SAMPLES, METRIC FROM RT_HOST_CHECK ORDER BY RUN_AT DESC LIMIT 3;
```

매번 표본 전체를 다시 읽으므로 지표가 같아도 정상입니다. 기록은 중지 후에도 남습니다. 운영에 적용하기 전에 조회 구간과 이력 보존 기간을 정하세요.

[관련 쇼케이스](/kr/neo/showcases/monitoring_statz/) · [다른 분야 실습](/kr/neo/cookbook/)
