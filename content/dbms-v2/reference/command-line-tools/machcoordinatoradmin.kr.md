---
type: dbms-v2
title: machcoordinatoradmin
description: Coordinator 프로세스와 클러스터 전체의 상태를 구분하고 역할별 관리 명령을 확인합니다.
nextstep: operations/admin/cluster
weight: 80
toc: true
original: /kr/dbms/reference/command-line-tools/machcoordinatoradmin/
---

{{< dbms_since >}}

Cluster Edition의 관리 도구입니다. Coordinator의 설치 홈에서 명령을 실행합니다.
다른 역할이 같은 호스트에 있어도 셸과 환경 변수를 구분하세요.

## 상태 확인부터 시작하기

다음은 [Cluster 설치 예제](/kr/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin)의
Coordinator 홈을 사용하는 경우입니다. 첫 명령의 경로를 실제 설치 환경에 맞춥니다.

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
"$MACHBASE_COORDINATOR_HOME/bin/machcoordinatoradmin" -e
```

| 확인 대상 | 옵션 | 결과 해석 |
|---|---|---|
| 로컬 Coordinator | `-e` | 로컬 프로세스 상태와 PID 확인 |
| 전체 노드 | `--cluster-status` | 등록된 노드와 역할별 상태 대조 |
| Deployer 포함 상세 상태 | `--cluster-status-full --verbose` | 목표 상태, 실제 상태와 복제 경로 확인 |
| 개별 노드 | `--list-node=node` | 지정할 노드의 주소와 설치 홈 확인 |
| 등록 패키지 | `--list-package` | 변경할 노드가 사용할 패키지 이름 확인 |

`-e`가 성공해도 Broker를 통한 SQL과 Warehouse의 복제 상태는
[설치 검증](/kr/dbms-v2/operations/install/validation-checklist/#cluster)에서 별도로 확인합니다.
상태 변경 명령은 현재 클러스터를 확인하고 유지보수 영향과 복구 방법을 검토한 뒤 사용하세요.

## 옵션 목록

```bash
machcoordinatoradmin -h
```

### 기본 관리 옵션

| 옵션 | 설명 |
|------|------|
| `-u`, `--startup` | Coordinator 프로세스 시작 |
| `-s`, `--shutdown` | Coordinator 프로세스 정상 종료 |
| `-k`, `--kill` | Coordinator 프로세스 강제 중지 |
| `-c`, `--createdb` | Coordinator 메타데이터 생성 |
| `-d`, `--destroydb` | Coordinator 메타데이터 및 패키지 파일 삭제 |
| `-e`, `--check` | Coordinator 프로세스 실행 여부 확인 |
| `-i`, `--silent` | 배너 출력 없이 실행 |
| `--home-path=path` | Machbase 홈 경로 지정 |

### 설정 조회 옵션

| 옵션 | 설명 |
|------|------|
| `--configuration[=name]` | 설정 키와 값 출력. 특정 키만 출력 가능 |
| `--configure[=name]` | 시스템 속성 목록 또는 지정한 속성 출력 |

### 클러스터 상태 제어

| 옵션 | 설명 |
|------|------|
| `--activate` | 클러스터 상태를 Service로 전환 |
| `--deactivate` | 클러스터 상태를 Deactivate로 전환 |
| `--cluster-status` | 클러스터 각 노드 상태 요약 출력 |
| `--cluster-status-full` | 클러스터 각 노드 상태 상세 출력 |
| `--cluster-node` | 클러스터 정보 출력 |
| `--verbose` | 상태 출력 시 Deployer 상태 포함 |

### 패키지 관리

| 옵션 | 설명 |
|------|------|
| `--list-package[=package]` | 등록된 패키지 목록 출력. 특정 패키지만 출력 가능 |
| `--add-package=package` | 패키지 추가 |
| `--remove-package=package` | 패키지 삭제 |

### 노드 관리

| 옵션 | 설명 |
|------|------|
| `--list-node[=node]` | 노드 정보 목록 출력 |
| `--add-node=node` | 노드 추가 |
| `--remove-node=node` | 노드 삭제 |
| `--attach-node=node` | 기존 노드를 클러스터 메타에 연결 |
| `--detach-node=node` | 노드를 클러스터 메타에서 분리 |
| `--upgrade-node=node` | 노드 업그레이드 |
| `--startup-node=node` | 특정 노드 시작 |
| `--shutdown-node=node` | 특정 노드 정상 종료 |
| `--kill-node=node` | 특정 노드 강제 중지 |

### Lookup 노드 관리

| 옵션 | 설명 |
|------|------|
| `--startup-lookup` | Lookup 노드 시작 |
| `--shutdown-lookup` | Lookup 노드 종료 |
| `--set-lookup-master=node` | Lookup master 노드 지정 |

### 웨어하우스 그룹/상태 관리

| 옵션 | 설명 |
|------|------|
| `--set-group-state=[normal\|readonly]` | 특정 웨어하우스 그룹 상태 변경 |
| `--set-warehouse-state=[normal\|scrapped]` | `--node`로 지정한 Warehouse 노드 상태 변경 |
| `--force-restore-warehouse=node` | scrapped Warehouse 노드 강제 복구 |

### 브로커 관리

| 옵션 | 설명 |
|------|------|
| `--deactivate-broker=node` | 지정 노드를 inactive 상태로 전환 |
| `--activate-broker=node` | 지정 노드를 normal 상태로 전환 |

### 스냅샷 관리

| 옵션 | 설명 |
|------|------|
| `--snapshot-interval=sec` | 스냅샷 실행 주기(초) 설정 |
| `--exec-snapshot` | 스냅샷 즉시 실행 (`--group` 필요) |
| `--snapshot-recover=node` | 지정 노드 스냅샷 복구 |
| `--exec-sync=node` | 지정 노드 동기화 실행 |
| `--snapshot-clean` | 스냅샷 정리 |

### 호스트 리소스 모니터링

| 옵션 | 설명 |
|------|------|
| `--get-host-resource` | 각 노드의 호스트 리소스 정보 출력 |
| `--host-resource-enable` | 호스트 리소스 정보 수집 시작 |
| `--host-resource-disable` | 호스트 리소스 정보 수집 중지 |

### 추가 옵션 (다른 옵션과 함께 사용)

| 추가 옵션 | 필수 옵션 | 설명 |
|----------|----------|------|
| `--file-name=filename` | `--add-package` | 패키지 파일 이름 |
| `--port-no=portno` | `--add-node`, `--attach-node` | 서비스 포트 번호 |
| `--http-admin-port=portno` | Coordinator/Deployer `--add-node`, `--attach-node` | 관리 REST 포트 번호 |
| `--deployer=node` | `--add-node` | Deployer 노드 이름 |
| `--package-name=name` | `--add-node`, `--upgrade-node` | 설치 소스 패키지 이름 |
| `--home-path=path` | `--add-node`, `--attach-node` | 노드 설치 경로 |
| `--node-type=유형` | `--add-node`, `--attach-node` | 데이터 노드는 `broker`, `warehouse`, `lookup`. 관리 노드 등록은 설치 예제 참조 |
| `--lookup-type=[master\|slave\|monitor]` | `--add-node`, `--attach-node` | Lookup 노드 유형 |
| `--node=node` | `--set-warehouse-state` | 상태 변경 대상 노드 |
| `--alias=alias` | `--add-node`, `--attach-node` | 노드 별칭 |
| `--dbs-path=path` | `--add-node` (Broker/Warehouse) | 데이터베이스 파일 경로 |
| `--group=groupname` | `--add-node`, `--attach-node`, `--set-group-state`, `--exec-snapshot` | 노드 그룹 이름 |
| `--replication=host:port` | `--add-node`, `--attach-node` | 해당 Warehouse 자신의 복제 관리자 host:port |
| `--no-replicate` | 새 Warehouse 노드 등록 | 기존 노드에서 데이터를 복제하지 않고 등록. 기존 그룹의 복제본 교체 시 임의로 사용하지 않음 |
| `--primary=host:port` | `-u`, `--startup` | Secondary Coordinator의 Primary 지정 |
| `--host=host` | `--get-host-resource` | 특정 호스트 지정 |
| `--metric=[cpu\|memory\|disk\|network]` | `--get-host-resource` | 출력할 메트릭 종류 |

## 사용 예시

아래는 독립적인 명령입니다. 조회 결과를 확인한 뒤 필요한 작업만 선택합니다.
셸의 `PATH`에는 대상 Coordinator의 `bin`이 있어야 합니다.

### 실행 상태 확인

```bash
machcoordinatoradmin -e
```

### 클러스터 상태 확인

```bash
machcoordinatoradmin --cluster-status
machcoordinatoradmin --cluster-status-full
```

### 클러스터 활성화/비활성화

서비스를 활성화할 때 `machcoordinatoradmin --activate`를 사용합니다.
서비스를 중지하는 전환은 `machcoordinatoradmin --deactivate`입니다.
두 명령은 반대 작업입니다. 명령 전후에 상태와 클라이언트 영향을 확인하세요.

### Warehouse 노드 추가

다음은 `192.168.0.32` 호스트의 예시입니다. IP, 그룹, Deployer, 패키지와 디렉터리를 실제 값으로 바꿔야 합니다.
그룹을 처음 만드는 경우와 기존 복제 그룹에 노드를 추가하는 경우의 조건이 다릅니다.
[수동 배포 예제](/kr/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-lookup-broker-warehouse)의
노드 등록과 복제 설정을 먼저 대조하세요. 등록 전 데이터 경로도 확인합니다.

```bash
machcoordinatoradmin \
  --add-node=192.168.0.32:5401 \
  --node-type=warehouse \
  --deployer=192.168.0.32:5201 \
  --package-name=machbase \
  --home-path=/home/machbase/warehouse_a1 \
  --port-no=5400 \
  --replication=192.168.0.32:5402 \
  --group=Group1 \
  --alias=warehouse-a1 \
  --dbs-path=/data/machbase/warehouse_a1_dbs
```

### 노드 목록 확인

```bash
machcoordinatoradmin --list-node
machcoordinatoradmin --list-node=192.168.0.32:5401
```

### 웨어하우스 그룹 읽기 전용 전환

이 명령을 실행하면 해당 그룹의 쓰기가 제한됩니다. 입력 클라이언트의 재시도 정책을 먼저 확인하세요.

```bash
machcoordinatoradmin --set-group-state=readonly --group=Group1
```

변경 결과와 작업 완료 여부를 확인한 뒤 운영 절차에 따라 `--set-group-state=normal --group=Group1`로 서비스 상태를 되돌립니다.

### 설정 조회

```bash
machcoordinatoradmin --configuration
machcoordinatoradmin --configuration=decision
```

### 호스트 리소스 모니터링

이미 활성화돼 있다면 상태를 변경하지 않고 필요한 지표만 조회합니다.
수집을 새로 시작할 때는 `machcoordinatoradmin --host-resource-enable`을 사용합니다.

```bash
machcoordinatoradmin --get-host-resource
machcoordinatoradmin --get-host-resource --metric=cpu
machcoordinatoradmin --get-host-resource --host=192.168.0.33
```

작업을 위해 일시적으로 켰을 때만 `machcoordinatoradmin --host-resource-disable`로 수집을 중단합니다.
