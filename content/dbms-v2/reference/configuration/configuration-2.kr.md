---
type: dbms-v2
title: Cluster 노드별 주소와 포트 설정
weight: 20
toc: true
original: /kr/dbms/reference/configuration/configuration-2/
description: SQL 연결, 내부 링크, HTTP 관리, 복제에 사용할 포트를 역할별로 찾고 마이크로초 단위 제한 시간을 구분합니다.
nextstep: operations/install/cluster-edition
---

{{< v2-lookup "노드 설정 찾기" "예) PORT, Warehouse" >}}

현장 수집기가 Broker와 연결되지 않을 때는 **수집기의 목적지 포트**가 무엇인지 확인하세요.
같은 서버에서 열려 있는 클러스터 링크와 관리 포트에 SQL을 보내도 연결할 수 없습니다.

| 작업 | 함께 확인할 설정과 역할 |
|---|---|
| 수집기와 대시보드의 SQL 연결 | Broker의 `PORT_NO`와 클라이언트가 지정한 주소 |
| 노드 등록 및 내부 통신 | 등록 대상 노드의 `CLUSTER_LINK_HOST`, `CLUSTER_LINK_PORT_NO` |
| 관리 도구로 상태 확인 | Coordinator와 Deployer의 `HTTP_ADMIN_PORT` |
| 저장 경로·복제 상태 확인 | Warehouse의 `DBS_PATH`, 서비스 포트와 복제 관리자 포트 |
| 기준표 관리 | Lookup 노드의 클러스터 링크와 역할, [LOOKUP 테이블](/kr/dbms-v2/tables/lookup/)의 용도를 구분 |

[설치 예제](/kr/dbms-v2/operations/install/cluster-edition/)와 [역할별 구성](/kr/dbms-v2/architecture/cluster/)에서 노드별 주소를 대조하세요.
Coordinator나 Deployer는 해당 설치 홈의 `conf/machbase.conf`를 사용합니다.
Broker와 Warehouse는 등록 때 생성되어 대상 노드에 배포된 설정을 확인합니다.
한 노드에서 확인한 값이 모든 노드에 동일하다고 단정하지 마세요.

{{< dbms_since >}}

## Coordinator 설정

Coordinator는 클러스터 전체 메타데이터와 노드 상태를 관리합니다.

| 프로퍼티 | 기본값 | 설명 |
|----------|--------|------|
| `CLUSTER_LINK_HOST` | localhost | Coordinator의 클러스터 링크 주소. 여러 호스트로 구성할 때는 노드 간 통신에 사용할 실제 주소를 명시 |
| `CLUSTER_LINK_PORT_NO` | 3868 | 클러스터 내부 통신 포트 |
| `CLUSTER_LINK_THREAD_COUNT` | 16 | 클러스터 링크 처리 스레드 수 |
| `CLUSTER_LINK_MAX_LISTEN` | 512 | 클러스터 링크 최대 listen 연결 수 |
| `CLUSTER_LINK_MAX_POLL` | 4096 | 클러스터 링크 최대 poll 이벤트 수 |
| `CLUSTER_LINK_BUFFER_SIZE` | 33554432 | 클러스터 링크 버퍼 크기(바이트). 기본 32MB |
| `HTTP_ADMIN_PORT` | 5779 | Coordinator/Deployer 관리 REST 포트 |
| `HTTP_THREAD_COUNT` | 2 | 관리 REST 요청 처리 스레드 수 |

관리 포트가 파일과 다르면 서버 기동 환경의 `MACHBASE_HTTP_ADMIN_PORT`도 확인하세요.
유효한 숫자로 지정한 환경변수가 우선합니다.
8.7에서 지원을 종료한 DB HTTP 서비스 설정인 [HTTP_PORT_NO](/kr/dbms-v2/reference/configuration/configuration/#removed-properties-870)와
클러스터 관리용 `HTTP_ADMIN_PORT`는 용도가 다릅니다.

## 클러스터 링크 타임아웃 설정

다음 설정에는 **마이크로초**(μs)를 사용합니다. 예를 들어 5초는 `5000000`으로 입력합니다.
연결을 맺는 한 번의 제한 시간, 실패 후 재시도가 이어지는 기간, 이미 열린 연결에서 응답을 기다리는 시간을 구분하세요.
SQL 실행 시간을 초 단위로 조정하는 [QUERY_TIMEOUT](/kr/dbms-v2/sql/syntax/system-session-alter-syntax/#set-query_timeout)과 별개입니다.

| 프로퍼티 | 기본값(μs) | 설명 |
|----------|-----------|------|
| `CLUSTER_LINK_ACCEPT_TIMEOUT` | 5000000 | accept 타임아웃 (5초) |
| `CLUSTER_LINK_CHECK_INTERVAL` | 1000000 | 연결 상태 확인 주기 (1초) |
| `CLUSTER_LINK_CONNECT_RETRY_TIMEOUT` | 60000000 | 연결 재시도 최대 시간 (60초) |
| `CLUSTER_LINK_CONNECT_TIMEOUT` | 5000000 | 연결 타임아웃 (5초) |
| `CLUSTER_LINK_HANDSHAKE_TIMEOUT` | 5000000 | 핸드셰이크 타임아웃 (5초) |
| `CLUSTER_LINK_RECEIVE_TIMEOUT` | 30000000 | 수신 타임아웃 (30초) |
| `CLUSTER_LINK_SEND_TIMEOUT` | 30000000 | 송신 타임아웃 (30초) |
| `CLUSTER_LINK_REQUEST_TIMEOUT` | 60000000 | 요청 타임아웃 (60초) |
| `CLUSTER_LINK_SESSION_TIMEOUT` | 3600000000 | 세션 타임아웃 (1시간) |
| `CLUSTER_LINK_LONG_WAIT_INTERVAL` | 1000000 | 장시간 대기 간격 (1초) |
| `CLUSTER_LINK_LONG_TERM_CALLBACK_INTERVAL` | 1000000 | 장기 콜백 주기 (1초) |

## Broker 설정

Broker는 클라이언트의 쿼리를 받아 Warehouse로 분산 처리합니다. Broker의 `machbase.conf`에는
서버 공통 설정과 클러스터 설정을 지정합니다. 지원 프로퍼티와 기본값은 Edition과 노드
역할에 따라 다르므로 Standard Edition의 설정 파일을 그대로 적용하지 마십시오.

| 프로퍼티 | 기본값 | 설명 |
|----------|--------|------|
| `PORT_NO` | 5656 | 클라이언트 연결 포트 |
| `QUERY_PARALLEL_FACTOR` | 4 | 병렬 쿼리 처리 스레드 수 (Cluster 기본값) |
| `CLUSTER_LINK_HOST` | localhost | 등록할 Broker의 클러스터 링크 주소를 명시 |
| `CLUSTER_LINK_PORT_NO` | 3868 | 배포 시 지정한 Broker 클러스터 통신 포트 확인 |

## Warehouse 설정

Warehouse는 실제 데이터를 저장하고 처리하는 노드입니다. 저장 관련 설정과 함께 다음
클러스터 설정을 사용합니다. `DDL_LOCK_TIMEOUT`처럼 Standard Edition 전용인 프로퍼티는
Cluster Edition에서 지원하지 않습니다.

| 프로퍼티 | 기본값 | 설명 |
|----------|--------|------|
| `PORT_NO` | 5656 | Warehouse 서비스 포트 |
| `CLUSTER_LINK_HOST` | localhost | 등록할 Warehouse의 클러스터 링크 주소를 명시 |
| `CLUSTER_LINK_PORT_NO` | 3868 | 배포 시 지정한 Warehouse 클러스터 통신 포트 확인 |
| `DBS_PATH` | ?/dbs | Warehouse 데이터 파일 저장 경로 |

## 클러스터 상태 확인

Coordinator의 시스템 속성 목록을 확인하려면 아래 명령을 사용합니다.
설치 홈과 대상 Coordinator를 먼저 확인하세요.

```bash
machcoordinatoradmin --configure
```

다음은 Coordinator가 관리하는 구성 키 `decision`을 고르는 예입니다.
시스템 속성 목록의 `--configure`와 구성 키에 사용하는 `--configuration`은 구별하세요.

```bash
machcoordinatoradmin --configuration=decision
```

## 클러스터 포트 구성 예시

아래 두 예제는 포트 배치가 다릅니다. 실제로 설치한 구성 하나를 기준으로 대조하세요.
서비스·링크·HTTP 관리 포트는 서로 바꿔 쓸 수 없습니다.

### 설치 안내와 같은 구성

| 역할 | SQL 서비스 또는 노드 서비스 | 클러스터 링크 | HTTP 관리 | 복제 관리자 |
|---|---:|---:|---:|---:|
| Coordinator | — | 5101 | 5102 | — |
| Deployer | — | 5201 | 5202 | — |
| Lookup | — | 5301 | — | — |
| Broker | 5656 | 5401 | — | — |
| Warehouse | 5500 | 5501 | — | 5502 |

이 구성에서 Broker를 등록할 때는 5401을, 앱에서 SQL을 실행할 때는 5656을 사용합니다.
`machclusterctl`의 Warehouse 복제 관리자 포트는 서비스 포트에 2를 더한 값입니다.
[노드 등록과 상태 확인](/kr/dbms-v2/reference/command-line-tools/machcoordinatoradmin/)도 참고하세요.

### 한 호스트에서 서로 다른 서비스 포트를 지정한 구성

기존 단일 호스트 예시에서 Broker와 두 Warehouse의 서비스·링크 포트 조합을 유지한 경우입니다.
두 Warehouse가 같은 호스트에 있으므로 서비스 포트도 각각 5400, 5500을 사용합니다.

| 노드 | 서비스 포트 | HTTP 관리 포트 | 클러스터 링크 포트 | 복제 관리자 포트 |
|---|---:|---:|---:|---:|
| Coordinator | — | 5102 | 5101 | — |
| Deployer | — | 5202 | 5201 | — |
| Broker | 5757 | — | 5301 | — |
| Warehouse-A1 | 5400 | — | 5401 | 5402 |
| Warehouse-A2 | 5500 | — | 5501 | 5502 |

이 예제의 5301은 Broker 링크에서 사용합니다. Lookup 노드를 같은 호스트에 추가할 때는
첫 번째 예제의 5301을 그대로 쓰면 충돌합니다. Broker에 별도의 HTTP 관리 포트 5302를 지정하지 않습니다.
표에 없는 노드, 호스트별 주소와 시작 순서는 [Cluster 설치 절차](/kr/dbms-v2/operations/install/cluster-edition/)에서 확인하세요.
