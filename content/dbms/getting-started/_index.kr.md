---
type: dbms
title: 시작하기
weight: 10
toc: true
description: 서버 설치 여부와 하고 싶은 일에 따라 첫 실습을 고르세요. 설치된 서버가 있으면 첫 SQL부터 실행할 수 있습니다.
nextstep: getting-started/edge-platform
aliases:
  - /dbms-9.0/getting-started/
---

**Machbase DBMS**는 장비와 응용 프로그램에서 보내는 기록을 저장하고 여러 사용자가 SQL로 조회할 수 있게
하는 서버입니다. 온도계가 매초 값을 보낸다면 센서 이름, 측정 시각, 온도를 한 행에 담아 시간에 따른 변화를 추적할 수
있습니다.

첫 실습에서는 클라이언트로 서버에 연결하고, 테이블에 값을 넣은 다음 같은 값을 다시 읽습니다. 접속에 성공한 뒤 입력한
행 수와 조회 결과까지 맞으면 데이터를 저장하고 읽는 경로가 모두 동작하는 것입니다.

{{< dbms_since >}} 기본 연결과 행 입력을 먼저 익힌 뒤 실습에 표시된 버전과 에디션을 확인하세요.

## 먼저 환경을 확인하세요

| 현재 상태 | 시작할 곳 | 완료 기준 |
|---|---|---|
| 아직 제품을 검토 중 | [에지부터 기업 서버까지 배치 설계](/kr/dbms/getting-started/edge-platform/) | 어떤 데이터를 현장에 두고 무엇을 중앙에 보낼지 설명할 수 있습니다. |
| 서버가 없는 Linux 사용자 | [Linux 설치 및 실행](/kr/dbms/operations/install/standard-edition/#linux) | `machadmin -e`로 서버 상태를 확인합니다. |
| Windows 사용자 | [Windows 설치](/kr/dbms/operations/install/standard-edition/#windows) | 서비스 상태와 접속 포트를 확인합니다. |
| 서버가 실행 중 | [10분 SQL 실습](/kr/dbms/getting-started/quick-start/) | 서비스 시작 이벤트를 넣고 발생 시각과 수신 시각을 비교합니다. |
| Neo 웹 화면을 사용 중 | [SQL 에디터](/kr/neo/getting-started/sql-editor/) | 실습 DB에 연결해 조회 결과를 표로 확인합니다. |

## 분야별 표본으로 시작하기 {#sectors}

표본의 단위와 시각을 먼저 확인하고 준비 SQL을 한 번 실행하세요. 설치 전에도 각 실습의 표와 그래프를 살펴볼 수 있습니다.

{{< sector-links "sample" >}}

## 첫 입력부터 분석까지

센서 실습은 **모터 A 세 건 입력 → 모터 B 두 건 추가 → Python으로 집계** 순서로 진행합니다.
각 단계가 같은 테이블을 사용합니다. 현장 데이터를 한 번에 연결해 보려면
[PRESS-07 정지 조사 실습](/kr/dbms/getting-started/press-incident/)을 선택하세요.

{{< dbms-cards >}}
getting-started/overview|테이블과 SQL의 역할|행과 열, 기본 키, 측정 시각을 모터 사례로 이해하기
getting-started/first-sensor|첫 번째 센서 기록|태그 이름과 시간을 지정해 온도 세 건 저장하기
getting-started/first-query|두 모터의 시계열 분석|모터 B를 추가하고 두 모터의 최신값과 변화량을 비교하기
getting-started/first-python|첫 번째 Python 프로그램|앞에서 넣은 다섯 건을 센서별로 요약하기
getting-started/first-file|첫 번째 CSV|별도 입력 파일을 저장하기 전에 SQL로 확인하기
getting-started/command-cheatsheet|명령 치트시트|셸 명령, machsql 명령, SQL 구분하기
{{< /dbms-cards >}}

## 내 데이터로 넘어가기

개별 행을 입력하는 실습은 구조를 확인하기 위한 것입니다. 수집 방식은 [입력 방법 선택](/kr/dbms/ingestion/)에서,
실제 저장 모델은 [스키마 설계](/kr/dbms/schema-design/)에서 결정하세요.

{{< dbms_since "v9.0.0" >}} Standard Edition에서 조회 결과를 다른 사람에게 전달하려면 [파일 반출 시작하기](/kr/dbms/files/export/getting-started/)에서
`COPY`를 사용합니다. 한 문장의 결과를 로컬 파일, S3 객체 또는 HTTPS 업로드 중 한 곳에 저장할 수 있습니다.
[출력 대상과 SQL 문법](/kr/dbms/sql/syntax/copy-syntax/)도 확인하세요.
[결과를 파일로 저장](/kr/dbms/files/export/getting-started/)하거나 [업무별 경로](/kr/dbms/getting-started/choose-next-doc/)로 이어갈 수 있습니다.

## 독립 서버에서 실습 경로 고르기 {#standalone}

[설치 확인](/kr/dbms/operations/install/validation-checklist/) → [모델 선택](/kr/dbms/schema-design/) → [SQL](/kr/dbms/sql/) → [입력 검증](/kr/dbms/ingestion/validate-load/) → [운영](/kr/dbms/operations/admin/) → [복원 확인](/kr/dbms/cookbook/check-restore/)

[펌프 진동 8건](/kr/dbms/getting-started/pump/)으로 설계와 조회를 한 번에 연습할 수 있습니다.
[Neo 첫 대시보드](/kr/neo/getting-started/first-dashboard/)에서는 같은 자료를 그래프로 확인합니다.
