---
title: "릴리스와 다운로드"
type: docs
weight: 10
toc: false
linkTitle: "릴리스"
---

## Machbase 9.0 릴리스 안내 {#release-90}

Neo와 DBMS는 같은 릴리스 번호를 사용합니다. **9.0**에 추가된 Neo의 [JSON 입력 순서](/kr/neo/api-http/write/#json)와
[HTTP 연결 시간 제한](/kr/neo/operations/command-line/)을 확인하세요.
[DBMS 변경 이력](/kr/dbms/release-notes/)에서는 SQL과 저장 엔진의 변경, 지원 종료와 이전 절차를 확인할 수 있습니다.

아래 링크는 현재 내려받을 수 있는 패키지를 가리킵니다. `machbase-neo version`으로 설치 버전을 확인하세요.
이전 패키지에서는 9.0 기능을 사용할 수 있다고 가정하지 마세요.

### 공개 설치 파일 {{< neo_latestver >}} {#latest-version}

사용 중인 플랫폼에 맞는 최신 패키지를 선택해 주십시오.

| OS         | 아키텍처       |  다운로드 |
|:-----------|:---------------|:----------|
| Linux      | arm64          | [machbase-neo-{{< neo_latestver >}}-linux-arm64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-linux-arm64.zip)   |
| Linux      | x64            | [machbase-neo-{{< neo_latestver >}}-linux-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-linux-amd64.zip)   |
| macOS      | arm64          | [machbase-neo-{{< neo_latestver >}}-darwin-arm64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-darwin-arm64.zip) |
| macOS      | x64            | [machbase-neo-{{< neo_latestver >}}-darwin-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-darwin-amd64.zip) |
| Windows    | x64     | [machbase-neo-{{< neo_latestver >}}-windows-amd64.zip]({{< neo_releases_url >}}/download/{{< neo_latestver >}}/machbase-neo-{{< neo_latestver >}}-windows-amd64.zip) |

### 기타 Linux 배포판

미리 제공되는 패키지가 사용 중인 배포판과 호환되지 않는 경우, 소스 코드를 직접 빌드할 수 있습니다.

1. Go 1.25.12 이상과 gcc가 설치되어 있는지 확인합니다.
2. [GitHub](https://github.com/machbase/neo-server)에서 `neo-server` 저장소를 클론합니다.
3. `go run mage.go install-neo-web`을 실행해 Machbase Neo 웹 UI를 내려받습니다.
4. `go run mage.go install-neo-engine`을 실행해 Machbase Engine을 내려받습니다.
5. `go run mage.go machbase-neo`를 실행해 Machbase Neo를 빌드합니다.
6. 빌드된 실행 파일은 `./tmp/machbase-neo` 경로에 생성됩니다.
7. 원하는 설치 경로에 실행 파일을 복사합니다.

### 변경 사항 {{< neo_latestver >}}

자세한 변경 내역은 [Changes](https://github.com/machbase/neo-server/releases/tag/{{< neo_latestver >}})에서 확인할 수 있습니다.

### 이전 버전

과거 버전은 [GitHub 릴리스 페이지](https://github.com/machbase/neo-server/releases)에서 내려받을 수 있습니다.

{{< callout type="warning" emoji="⚠️">}}
과거 **v1.5.0**까지 제공되었던 **Edge / Fog 에디션**은 v1.5.0 이후 단일 “Standard” 에디션으로 통합되었습니다.<br/>
Raspberry Pi와 같은 소형 기기에서 구버전을 실행해야 한다면 Edge 에디션을 선택하십시오.<br/>
워크스테이션이나 서버처럼 메모리와 CPU 코어가 충분한 환경에서는 Fog 에디션을 선택하십시오.
{{< /callout >}}

### CLASSIC SDK

CLASSIC 패키지는 레거시 MACHBASE DBMS와 JDBC, ODBC, C 클라이언트 라이브러리 등 애플리케이션 드라이버를 포함합니다.
Windows x64에는 별도 ODBC 설치 파일도 제공합니다.

| OS         | 아키텍처       |  다운로드 |
|:-----------|:---------------|:----------|
| Linux      | x64            | [machbase-classic-8.7.3.official-LINUX-X86-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-LINUX-X86-64-release.tgz) |
| Linux      | arm64          | [machbase-classic-8.7.3.official-LINUX-ARM_CORTEX_A53-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-LINUX-ARM_CORTEX_A53-64-release.tgz) |
| Windows    | x64            | [machbase-classic-8.7.3.official-WINDOWS-X86-64-release.msi](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-WINDOWS-X86-64-release.msi)<br>[machbase-odbc-8.7.3.official-WINDOWS-X86-64-release.msi](https://github.com/machbase/packages/releases/download/8.7.3/machbase-odbc-8.7.3.official-WINDOWS-X86-64-release.msi) |
| macOS      | arm64          | [machbase-classic-8.7.3.official-DARWIN-ARM_M1-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-DARWIN-ARM_M1-64-release.tgz) |
| macOS      | x64            | [machbase-classic-8.7.3.official-DARWIN-X86-64-release.tgz](https://github.com/machbase/packages/releases/download/8.7.3/machbase-classic-8.7.3.official-DARWIN-X86-64-release.tgz) |
