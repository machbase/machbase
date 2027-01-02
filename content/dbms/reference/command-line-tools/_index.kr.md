---
type: dbms
title: 명령행 도구 레퍼런스
description: SQL 접속, 파일 적재, 서버 관리와 클러스터 운영에 필요한 터미널 명령을 찾습니다.
weight: 40
toc: true
aliases:
  - /dbms-9.0/reference/command-line-tools/
---

**명령행 도구**는 터미널에서 프로그램 이름과 옵션을 입력해 서버를 관리하거나 데이터를 처리하는 프로그램입니다.
`machadmin`으로 서버 상태를 확인하고, `machsql`로 연결해 SQL을 실행하고, `machloader`로
파일의 행을 적재할 수 있습니다.

{{< dbms_since >}}

명령행 도구는 **운영체제 터미널**에서 실행합니다. `Mach>`가 보인다면 SQL 클라이언트 안입니다.
`EXIT;`로 나오거나 다른 터미널을 열고 명령을 실행하세요.

## 작업에 맞는 도구 고르기

| 질문 | 도구와 첫 확인 | 실행 위치 |
|---|---|---|
| 서버가 떠 있나요? | [machadmin](/kr/dbms/reference/command-line-tools/machadmin/) · `machadmin -e` | 대상 설치 홈을 지정한 서버 |
| 어떤 서버와 DB에 연결됐나요? | [machsql](/kr/dbms/reference/command-line-tools/machsql/) · 접속 후 `SELECT * FROM V$VERSION;` | 클라이언트 |
| 이 컴퓨터의 CSV를 옮기고 싶어요 | [csvimport / csvexport](/kr/dbms/reference/command-line-tools/csvimport-csvexport/) · 헤더 유무 확인 | 파일을 읽거나 쓸 클라이언트 |
| 데이터 타입과 날짜 형식을 유지하고 싶어요 | [machloader](/kr/dbms/reference/command-line-tools/machloader/) · 형식 파일 확인 | 파일을 읽거나 쓸 클라이언트 |
| 센서명과 단위를 미리 등록하려고 합니다 | [tagmetaimport](/kr/dbms/reference/command-line-tools/tagmetaimport/) · 메타 컬럼 순서 확인 | CSV가 있는 클라이언트 |
| 클러스터의 노드 상태를 확인하려면요? | [machclusterctl](/kr/dbms/reference/command-line-tools/machclusterctl/) · `machclusterctl status` | Primary Coordinator 관리 셸 |

PUT·GET은 [machsql 내장 명령](/kr/dbms/reference/command-line-tools/machsql/#put)입니다. 앱에서는 전용 API를 호출합니다. [Native SDK 전송 API](/kr/dbms/connect/stage-transfer/)

{{< dbms_since "v9.0.0" >}}
Standard에서 DB 서버가 직접 접근할 수 있는 파일을 저장 전에 검증하려면
[VALIDATE COPY](/kr/dbms/ingestion/validate-load/)를 사용하세요.
`machloader`와 달리 SQL의 파일 경로와 읽기 권한을 서버 기준으로 확인합니다.

## 도구 목록

| 도구 | 에디션 | 설명 |
|------|--------|------|
| [machadmin](/kr/dbms/reference/command-line-tools/machadmin/) | Standard / Cluster | 서버 시작/종료, 데이터베이스 생성/삭제, 라이선스 관리 |
| [machsql](/kr/dbms/reference/command-line-tools/machsql/) | Standard / Cluster | 대화형 SQL 터미널 도구 |
| [machloader](/kr/dbms/reference/command-line-tools/machloader/) | Standard / Cluster | CSV 등 텍스트 파일 가져오기/내보내기 |
| [csvimport / csvexport](/kr/dbms/reference/command-line-tools/csvimport-csvexport/) | Standard / Cluster | CSV 파일 전용 간편 가져오기/내보내기 래퍼 |
| [tagmetaimport](/kr/dbms/reference/command-line-tools/tagmetaimport/) | Standard / Cluster | TAG 테이블 메타데이터 일괄 가져오기 |
| [machclusterctl](/kr/dbms/reference/command-line-tools/machclusterctl/) | Cluster | 클러스터 전체 시작/종료/관리 도구 |
| [machcoordinatoradmin](/kr/dbms/reference/command-line-tools/machcoordinatoradmin/) | Cluster | Coordinator 노드 관리 및 클러스터 구성 도구 |
| [machdeployeradmin](/kr/dbms/reference/command-line-tools/machdeployeradmin/) | Cluster | Deployer 노드 관리 도구 |

## machsql 접속 옵션과 관리 명령 구분 {#공통-접속-옵션}

다음은 `machsql`의 접속 옵션입니다. 도구마다 옵션 이름과 기본값이 다르므로 다른 도구를
사용할 때는 해당 도구의 옵션 사전이나 `--help` 출력을 확인하세요.
예를 들어 **`machsql -s`는 서버 주소 지정**, **`machadmin -s`는 서버 중지**입니다.
또한 `machsql -f`는 SQL 파일 실행, `machadmin -f`는 라이선스 정보 조회입니다.

| 옵션 | 기본값 | 설명 |
|------|--------|------|
| `-s`, `--server` | 127.0.0.1 | 서버 IP 주소 |
| `-P`, `--port` | 5656 | 서버 포트 번호 |
| `-u`, `--user` | SYS | 사용자 이름 |
| `-p`, `--password` | 초기 계정 예시 MANAGER | 사용자 비밀번호. 생략하면 대화형으로 입력 |

## 도구 위치

설치 패키지에 포함된 도구는 `$MACHBASE_HOME/bin/` 디렉터리에서 확인합니다.
사용 가능한 도구는 설치한 Edition과 패키지에 따라 다릅니다.

```bash
ls "$MACHBASE_HOME/bin/"
# machadmin  machsql  machloader  csvimport  csvexport  tagmetaimport  ...
```

PATH에 `$MACHBASE_HOME/bin`이 등록되어 있으면 도구 이름만으로 실행할 수 있습니다.

```bash
export PATH="$MACHBASE_HOME/bin:$PATH"
command -v machsql
command -v machadmin
```

두 경로가 의도한 설치 홈과 일치하면 [접속부터 첫 조회까지](/kr/dbms/getting-started/quick-start/)를 진행하세요.

## WebAdmin / MWA

{{< dbms_version_status "unsupported" "v8.7.0" >}} 8.5의 WebAdmin과 정적 ClusterAdmin UI를 사용하던 운영 절차와 시작 스크립트는 서버 및 클러스터 명령행 도구로 이전하세요.

[8.5에서 이전하기](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)

## Collector

{{< dbms_version_status "unsupported" "v9.0.0" >}} 8.5와 8.7에서 사용하던 Collector 도구는 `machcollector`, `machcollectord`, `machcollectoradmin`과 정규식 유틸리티 `machregex`입니다. 업그레이드 전에 수집 경로, 파싱 규칙과 대상을 기록하세요.

[9.0.0부터 지원이 종료된 기능](/kr/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-900)
