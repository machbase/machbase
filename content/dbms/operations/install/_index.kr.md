---
type: dbms
title: 설치와 업그레이드
weight: 10
toc: true
description: 새 서버인지 기존 시스템인지 먼저 구분하고, 환경에 맞는 설치 절차부터 SQL 확인까지 진행합니다.
nextstep: operations/install/pre-install-preparation
aliases:
  - /dbms/installation-deployment-upgrade/
  - /dbms-9.0/installation-deployment-upgrade/
---

{{< dbms_since >}}

**설치**는 서버 프로그램과 설정, 데이터를 저장할 위치를 준비해 인스턴스를 기동할 수 있게 하는 과정입니다.
**업그레이드**는 기존 데이터와 응용 프로그램을 새 버전에서도 사용할 수 있도록 전환하는 작업입니다. 프로그램을 교체하기
전에 원래 버전으로 복구할 수 있는지, 새 버전이 기존 저장 형식을 읽을 수 있는지 확인합니다.

## 설치 경로 선택

**사용 중인 DB가 있다면** 설치 홈과 데이터 위치를 확인하고 [업그레이드 전 점검](/kr/dbms/operations/install/upgrade/)부터 읽으세요.
기존 데이터가 있는 홈에 신규 설치용 초기화 명령을 실행하지 마세요.

| 현재 환경 | 첫 작업 | 완료 기준 |
|---|---|---|
| 이미 서버가 실행 중 | [설치 검증](/kr/dbms/operations/install/validation-checklist/) | 의도한 서버의 버전, 에디션과 권한 확인 |
| Linux 단일 서버 | [Standard 패키지 설치](/kr/dbms/operations/install/standard-edition/#linux-tarball) | 새 DB 생성 후 기동, SQL 접속 |
| Docker 실습 | [컨테이너 설치](/kr/dbms/operations/install/standard-edition/#linux-docker) | 데이터 볼륨과 호스트 접속 포트 확인 |
| Windows 단일 서버 | [ZIP 또는 설치 마법사](/kr/dbms/operations/install/standard-edition/#windows) | 실제 설치 홈과 서버 상태 확인 |
| 여러 노드의 분산 저장·복제 | [Cluster 구성](/kr/dbms/operations/install/cluster-edition/#overview) | Broker 접속, 노드 상태와 복제 검증 |
| 8.7에서 9.0으로 데이터 이관 | [저장소 형식 변경](/kr/dbms/operations/install/upgrade/#storage-format-migration) | 새 DB에 논리적으로 재적재하고 데이터 대조 |

{{< dbms_since "v8.5.0" >}} 8.5의 패키지 이름과 설치 순서는 [8.5 설치 가이드](/kr/dbms-8.5/getting-started/installation/)를 따르세요.
문서 속 패키지 파일명은 예시입니다. 실제 서버와 일치하는 에디션·버전·운영체제·CPU 아키텍처를 선택하세요.

### 한 대에서 처리할지, 여러 노드에 분산할지

Standard Edition은 서버 한 대에서 SQL 처리와 저장을 담당합니다. 대표 워크로드로 입력량,
데이터 보관 기간, 동시 조회를 확인합니다. TRANSACTION, Restore, Mount 등을 사용할 계획이라면
[에디션별 지원 범위](/kr/dbms/reference/support-scope-constraints/edition/)를 대조하세요.

Cluster Edition은 Coordinator, Deployer, Lookup, Broker, Warehouse로 역할을 나눕니다.
저장과 복제를 분산하려면 노드 간 통신, 복제본 배치, 장애 시 남는 처리 용량도 함께 설계합니다.
노드 수만으로 처리량을 예측하기 어려우므로 실제 쿼리와 데이터로 시험합니다.
[두 에디션의 차이](/kr/dbms/concepts/concepts-edition/)를 먼저 읽어 보세요.

### 설치 전에 구분할 대상

| 대상 | 확인할 정보 | 자주 생기는 실수 |
|---|---|---|
| 배포 패키지 | 버전, 에디션, OS, CPU, 실행 파일·라이브러리 | 다른 버전 패키지로 기존 저장소 열기 |
| 설치 홈 | `MACHBASE_HOME`과 `conf/machbase.conf` | 다른 홈의 실행 파일과 설정을 함께 사용 |
| 데이터 저장 경로 | `DBS_PATH`의 실제 위치, 여유 공간과 권한 | 홈 디렉터리만 백업하고 외부 저장소 누락 |
| 서버 인스턴스·노드 | 프로세스 상태, 로그, 접속 주소와 포트 | 관리 포트로 앱에서 SQL 연결 시도 |
| 논리 데이터베이스 | 접속 후 사용할 DB 이름, 테이블, 사용자와 권한 | 물리 초기화와 논리 DB 생성을 혼동 |

`machadmin -c`는 새 인스턴스의 데이터베이스 파일을 만듭니다.
{{< dbms_since "v8.7.0" >}} Standard의 `CREATE DATABASE`는 이미 실행 중인 인스턴스에서
논리 DB를 추가할 때 사용합니다. [다중 데이터베이스 운영](/kr/dbms/operations/admin/multi-database/)을 참고하세요.

## 설치 순서

### Standard Edition

{{< dbms-path "단일 서버 설치 순서" "환경 확인" "패키지 설치" "홈과 설정 확인" "최초 생성·기동" "SQL 검증" >}}

1. [설치 전 준비](/kr/dbms/operations/install/pre-install-preparation/)에서 패키지, 실행 계정, 저장 공간과 포트를 확인합니다.
2. 위 표의 설치 방식 **하나**를 선택하고 전용 설치 홈과 환경 변수를 준비합니다.
3. `PORT_NO`와 `DBS_PATH`를 대조합니다. 별도 라이선스를 사용할 때는 [라이선스 설치](/kr/dbms/operations/install/pre-install-preparation/#license)를 확인합니다.
4. 선택한 방식에서 지정한 순서로 새 DB를 만들고 기동합니다. 설치 마법사나 컨테이너가 이미 DB를 생성했다면 초기화를 반복하지 않습니다.
5. [설치 검증](/kr/dbms/operations/install/validation-checklist/)에서 접속, 버전, 라이선스와 SQL 실행을 확인합니다.

### Cluster Edition

{{< dbms-path "Cluster 설치 순서" "호스트·노드 배치" "권한과 포트" "배포 방식 결정" "기동" "Broker·복제 확인" >}}

1. [공통 준비](/kr/dbms/operations/install/pre-install-preparation/)와
   [노드별 환경 준비](/kr/dbms/operations/install/cluster-edition/#preparation-environment-cluster-edition)를 마칩니다.
2. 각 노드의 홈과 접속 주소, SQL·관리·노드 간 통신 포트, Warehouse 복제 그룹을 정합니다.
3. [machclusterctl 자동 배포](/kr/dbms/operations/install/cluster-edition/#machclusterctl) 또는
   [관리 도구를 이용한 수동 배포](/kr/dbms/operations/install/cluster-edition/#manual-machcoordinatoradmin)를 선택합니다.
4. 클러스터를 기동한 뒤 각 노드의 목표 상태와 실제 상태를 대조합니다.
5. [설치 검증](/kr/dbms/operations/install/validation-checklist/)에서 Broker를 통한 SQL 실행과
   복제 그룹 내부의 동기화를 각각 확인합니다. 서로 다른 그룹은 다른 데이터를 보관할 수 있습니다.

## 업그레이드

우선 [지원되는 업그레이드 경로](/kr/dbms/operations/install/upgrade/)를 확인합니다.
데이터 형식, SQL과 SDK, 설정, 라이선스, 백업 및 복구 경로를 함께 점검하세요.
새 패키지의 샘플로 운영 설정 전체를 덮어쓰지 않습니다.

전환 전후의 대표 쿼리 결과와 기준 건수를 기록해 두세요. 이전 버전으로 되돌릴 계획에는
이전 실행 파일뿐 아니라 그 버전에서 읽을 수 있는 데이터와 설정이 필요합니다.
격리된 환경에서 복원까지 실행해 필요한 시간을 확인합니다.

## 다음 단계

[10분 빠른 시작](/kr/dbms/getting-started/quick-start/)에서 첫 데이터를 저장하고
[스키마 설계](/kr/dbms/schema-design/)에서 실제 업무에 맞는 테이블을 선택하세요.
운영 전에는 전용 계정, 입력 오류 처리, 보관과 백업을 준비하고
[모니터링](/kr/dbms/operations/admin/diagnosis-observability/),
[성능 튜닝](/kr/dbms/operations/tuning/performance-approach/),
[Cluster 운영](/kr/dbms/operations/admin/cluster/)에서 점검할 항목을 정합니다.
