---
layout: neo-manual
cascade:
  layout: neo-manual
title: "Machbase Neo 9.0 · 실시간 데이터 플랫폼 활용 가이드"
weight: 10
toc: false
description: "금융 시세, 서버 로그, 센서와 이동 경로를 수집하고 분석합니다. 표본을 선택해 첫 대시보드를 만들고 앱과 연결하세요."
---

## Neo와 DBMS의 역할 {#about}

Machbase Neo는 데이터가 발생하는 에지 장치부터 기업 서버까지 설치할 수 있는 **실시간 데이터 플랫폼**입니다.
내장 Machbase DBMS에 원본을 저장하고, 웹 UI에서 데이터를 처리해 대시보드와 API로 제공합니다.
Raspberry Pi에서 센서 신호를 수집하거나 서버에서 체결 이력과 서비스 로그를 비교하는 작업을 같은 도구로 시작할 수 있습니다.

[분야별 실습](/kr/neo/cookbook/) · [여섯 분야 예제 받기](/assets/examples/all.zip) · [같은 데이터로 SQL 분석](/kr/dbms/cookbook/)

{{< label color="green" >}}기초 실습 · 펌프{{< /label >}}
{{< button color="green" href="/assets/industrial/pump-preview.dsh" >}}펌프 대시보드 (.dsh){{< /button >}}
{{< button color="green" href="/assets/industrial/field-guide.zip" >}}펌프 예제 모음 (.zip){{< /button >}}

[독립 DBMS 기술 가이드](/kr/dbms/) · [같은 자료로 SQL 실행](/kr/dbms/getting-started/pump/)

### 다운로드

{{< tabs >}}
    {{< tab name="Linux/macOS" icon="terminal">}}
    아래 스크립트를 쉘 프롬프트에 붙여 넣으면 최신 버전을 설치하실 수 있습니다.

    ```bash
    sh -c "$(curl -fsSL https://docs.machbase.com/install.sh)"
    ```
    {{< /tab >}}

    {{< tab name="Windows" icon="desktop-computer">}}
    명령줄보다 GUI를 선호하신다면 Windows 배포판에 포함된 `neow`를 실행해 주십시오.

    [Windows]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-windows-amd64.zip)용 최신 릴리스를 다운로드하십시오.

    ![interfaces](/images/neow-win.png)
    {{< /tab >}}

    {{< tab name="Choose Manually" icon="globe">}}
    [releases](./releases/) 페이지에서 원하는 버전과 플랫폼에 맞는 파일을 찾아 다운로드해 주십시오.
    {{< /tab >}}
{{< /tabs >}}


### 데이터 시각화

데이터 변환과 시각화를 위한 언어인 *TQL*을 기본으로 제공합니다.

{{< figure src="/images/data-visualization.jpg" width="740" >}}

- [TQL](/neo/tql)은 데이터 변환을 위한 DSL입니다.
- [CHART()](/neo/tql/chart/)는 데이터 시각화를 지원합니다.
- [SCRIPT()](/neo/tql/script/)를 사용하여 사용자 정의 로직을 구현하실 수 있습니다.

<span class="badge-new">NEW!</span> 지리 공간 기반 데이터 시각화를 지원합니다.

{{< figure src="/images/map-visualization.jpg" width="600" >}}

- [GEOMAP()](/neo/tql/geomap/)을 이용해 지도를 시각화해 보십시오.

### 대시보드

실시간 데이터를 즉시 모니터링하실 수 있습니다.

{{< media slug="neo-dashboard/statz-board" width="740" >}}

### API 및 인터페이스

- [x] HTTP : 애플리케이션과 엣지 디바이스가 [HTTP](/neo/api-http) REST API로 데이터를 읽고 쓸 수 있습니다.
- [x] MQTT : 로봇·장비·엣지 디바이스가 [MQTT](/neo/api-mqtt) 프로토콜(MQTT v3.1.1 & v5)로 데이터를 전송할 수 있습니다.
- [x] SSH : [ssh](/neo/shell/#remote-access-via-ssh)를 통한 명령줄 사용자 인터페이스를 지원합니다.
- [x] GUI : [Web](/neo/getting-started/webui/) 사용자 인터페이스를 제공합니다.

{{< figure src="/images/interfaces.jpg" width="600" >}}

### 브리지

외부 시스템과 쉽게 연동하실 수 있습니다.

- [x] SQLite
- [x] PostgreSQL
- [x] MySQL
- [x] MS-SQL
- [x] MQTT Broker
- [x] NATS


### 기여

다른 개발자를 위한 문서와 예제를 함께 만들어 주시면 언제든 환영합니다. 오탈자나 끊어진 링크를 발견하시면 편하게 제보해 주십시오.


[^1]: [TPCx-IoT 성능 결과](https://www.tpc.org/tpcx-iot/results/tpcxiot_perf_results5.asp?version=2)
