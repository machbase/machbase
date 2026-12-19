---
title: "함수·API·설정 찾아보기"
linkTitle: "레퍼런스"
weight: 120
toc: true
---

데이터부터 살펴보려면 분야를 고르세요. 함수나 API 이름을 알고 있다면 아래 표에서 해당 명세를 바로 열 수 있습니다.

{{< sector-links "sample" >}}

TQL 함수, JSH 모듈, API와 설정을 찾습니다. 실습 순서는 [Neo 소개](/kr/neo/introduction/)에서 시작하세요.

|원하는 작업|찾아볼 문서|
|---|---|
| 센서에서 값 수신 | [HTTP](/kr/neo/api-http/) · [MQTT](/kr/neo/api-mqtt/) · [Bridge](/kr/neo/bridges/) |
| HTTP 요청 구성 | [/db/query](/kr/neo/api-http/query/) · [/db/write](/kr/neo/api-http/write/) · [Watch](/kr/neo/api-http/watch/) · [UI API](/kr/neo/api-http/ui-api/) |
| 메시지 전송 | [MQTT 3.1.1](/kr/neo/api-mqtt/write/) · [MQTT 5](/kr/neo/api-mqtt/writev5/) · [WebSocket](/kr/neo/api-mqtt/mqtt-websocket/) |
| 인증과 시간 표현 | [API tokens](/kr/neo/security/) · [timeformat](/kr/neo/options/timeformat/) · [tz](/kr/neo/options/tz/) |
| TQL 입력·변환·출력 | [SRC](/kr/neo/tql/src/) · [MAP](/kr/neo/tql/map/) · [GROUP](/kr/neo/tql/group/) · [SINK](/kr/neo/tql/sink/) · [SCRIPT](/kr/neo/tql/script/) |
| 분석과 시각화 | [FFT](/kr/neo/tql/fft/) · [CHART](/kr/neo/tql/chart/) · [GEOMAP](/kr/neo/tql/geomap/) · [Tag Analyzer](/kr/neo/tag-analyzer/) |
| JSH 프로그래밍 | [JSH](/kr/neo/jsh/) · [Globals](/kr/neo/jsh/global/) · [Modules](/kr/neo/jsh/modules/) · [Commands](/kr/neo/jsh/commands/) |
| 외부 연결 | [OPC UA](/kr/neo/jsh/modules/opcua/) · [MQTT](/kr/neo/jsh/modules/mqtt/) · [HTTP](/kr/neo/jsh/modules/http/) · [machcli](/kr/neo/jsh/modules/machcli/) |
| 실행과 운영 | [Shell](/kr/neo/shell/) · [CLI](/kr/neo/operations/command-line/) · [HCL](/kr/neo/operations/server-config/) · [Timer](/kr/neo/timer/) |
| SQL 실행과 문법 | [Neo SQL Editor](/kr/neo/getting-started/sql-editor/) · [DBMS SQL](/kr/dbms/sql/) · [DDL](/kr/dbms/sql/syntax/ddl-syntax/) · [DML](/kr/dbms/sql/syntax/dml-syntax/) |


## 같은 이름의 기능 구분 {#scope}

Neo의 HTTP 입력은 [Neo HTTP API](/kr/neo/api-http/)를 따릅니다. 예전 DBMS HTTP/REST의 지원 이력은
[DBMS 호환성](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)에서 확인하세요.
SQL 에디터의 `-- env:`는 Neo가 처리하며 SQL 문법은 [DBMS 레퍼런스](/kr/dbms/sql/)에서 관리합니다.
