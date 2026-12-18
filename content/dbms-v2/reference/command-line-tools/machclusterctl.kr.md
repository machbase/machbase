---
type: dbms-v2
title: machclusterctl
weight: 70
toc: true
original: /kr/dbms/reference/command-line-tools/machclusterctl/
description: Cluster 설치 계획을 검사하고, 배포 후에는 노드 상태를 조회하거나 구성·패키지 변경을 관리합니다.
nextstep: operations/install/cluster-edition
---

{{< dbms_since >}}

Cluster Edition에서 `machclusterctl`을 제공하는 패키지에 적용됩니다.
처음 배포할 때는 [클러스터 설치 순서](/kr/dbms-v2/operations/install/cluster-edition/#machclusterctl)를 먼저 읽으세요.
이미 운영 중인 클러스터를 확인하려면 **`status`부터 실행**합니다.

## 주요 명령

| 하고 싶은 일 | 명령 | 먼저 확인할 조건 |
|---|---|---|
| YAML 형식과 포트 충돌 확인 | [validate](#validate) | YAML 파일 |
| 새 환경에 최초 배포 | [install](#install) | 빈 설치 경로, 패키지, SSH 접근 |
| 기존 클러스터 구성 변경 | [apply](#apply) | 실행 중인 클러스터와 변경 전후의 차이 |
| 실행 파일 교체 | [upgrade](#upgrade) | 지원되는 버전 경로와 대상 역할 |
| 역할별 동작 상태 조회 | [status](#status) | 현재 Primary Coordinator 홈 |
| 노드 별칭으로 SQL 접속 | [connect](#connect) | Broker 또는 Warehouse 별칭과 `machsql` |
| 로그 확인과 수집 | [monitor, collect trc](#trace) | 대상 별칭 또는 로컬 출력 경로 |
| 전체 또는 일부 노드 시작·중지 | [start](#start), [stop](#stop) | 노드 역할과 서비스 영향 |
| 실행 중인 구성의 YAML 저장 | [export](#export) | 쓰기 가능한 출력 경로 |
| 클러스터 제거 | [destroy](#destroy) | 전체 삭제 범위와 복구용 백업 확인 |

## 사용법

```text
machclusterctl <command> [options]
```

관리 명령은 Primary Coordinator 호스트에서 실행하는 것을 권장합니다.
배포 전 YAML에 쓰는 경로와 주소는 실제 설치 환경에 맞추세요.
배포 후에는 아래와 같이 Primary의 설치 홈을 지정합니다.

```bash
export MACHBASE_COORDINATOR_HOME=/home/machbase/coordinator
machclusterctl --help
```

## 명령 상세

### status

```bash
machclusterctl status
```

여러 설치 홈을 관리한다면 `machclusterctl status --coordinator /home/machbase/coordinator`로
대상을 명시할 수 있습니다. [역할별 상태](/kr/dbms-v2/operations/install/cluster-edition/#machclusterctl-status-check-state)와
[SQL·복제 검증](/kr/dbms-v2/operations/install/validation-checklist/#cluster)을 함께 확인하세요.

### connect

예제 YAML에 등록한 Broker의 **별칭**을 지정합니다. IP와 포트 조합이나 별칭 없는 `connect`는 사용할 수 없습니다.

```bash
machclusterctl connect broker-1
```

실제 접속 프로그램은 `machsql`입니다. 일반 SQL에는 Broker를 사용합니다.
Warehouse 직접 접속은 운영 담당자의 복제 진단 등으로 한정합니다.

### monitor와 collect trc {#trace}

```bash
machclusterctl monitor broker-1
```

위 명령은 해당 노드의 최근 로그를 표시합니다. 새 로그를 계속 보려면 `machclusterctl monitor -f broker-1`을 사용합니다.
`monitor`에서 `-f`는 실시간 추적이며 YAML 경로를 지정할 때는 `--file`을 사용합니다.

```bash
machclusterctl collect trc -o ./trc-output
```

수집 경로의 쓰기 권한과 여유 공간을 먼저 확인합니다. 로그를 공유하기 전에는 업무 데이터와 접속 정보를 확인하세요.

### export

```bash
machclusterctl export -o cluster_backup.yaml
```

현재 노드와 패키지 구성 정보를 YAML로 남깁니다. 데이터 파일 백업은 별도로 수행하세요.
`registered_path`는 Coordinator가 보관하는 사본의 현재 경로입니다.
다른 환경에 다시 설치할 때는 실제 패키지의 `origin_path`, 대상 호스트와 SSH 설정을 확인해야 합니다.

### validate

```bash
machclusterctl validate -f cluster.yaml
```

정상 결과는 `Validation passed.`입니다. YAML 구문, 필수값, 별칭 중복, 구성 관계와 파일에 선언한 포트 충돌을 검사합니다.
실제 서버의 포트 점유 및 디렉터리 접근 여부는 설치 전 별도로 확인합니다.

### install

새로 준비한 빈 설치 환경에서 실행합니다. 먼저 원격 접근 권한과 실행 계획을 확인합니다.

```bash
machclusterctl install -f cluster.yaml --dry-run --verbose
```

확인한 대상이 맞고 신규 설치가 예정된 경우에만 실제 명령인 `machclusterctl install -f cluster.yaml`을 실행합니다.
설치는 노드를 준비하고 기동합니다. 완료 후 `status`로 점검하고 `start`를 반복하지 않습니다.

### apply

현재 실행 중인 클러스터의 구성과 YAML을 비교합니다. 노드를 추가하거나 제거할 때는 변경 대상을 먼저 확인하세요.

```bash
machclusterctl apply -f cluster.yaml --dry-run
```

실제 반영 명령은 `machclusterctl apply -f cluster.yaml`입니다.
입력 중단이나 데이터 이동이 필요한지 [Cluster 운영](/kr/dbms-v2/operations/admin/cluster/)에서 확인하세요.

### upgrade

| 모드 | 대상 | 주의사항 |
|---|---|---|
| `--online` | Broker와 Warehouse | 기본 모드입니다. 노드 교체 중 일시적인 읽기 전용 상태나 연결 단절이 생길 수 있습니다. |
| `--full-stop` | Coordinator·Deployer·Lookup을 포함한 전체 역할 | 전체 중지 시간을 확보하고 전체 패키지를 사용합니다. |

두 옵션 중 하나만 고릅니다. 아래 명령은 실행 계획을 확인하는 예입니다.

```bash
machclusterctl upgrade -f cluster.yaml --online --dry-run
```

```bash
machclusterctl upgrade -f cluster.yaml --full-stop --dry-run
```

`--online` 뒤에 역할 이름을 적어 Broker만 지정하는 방식은 지원하지 않습니다.
실제 적용 전에 [버전 호환성과 업그레이드 절차](/kr/dbms-v2/operations/install/upgrade/#cluster-edition)를 확인합니다.

### start

중지한 클러스터를 다시 기동합니다. 전체 기동에는 관리 노드와 Lookup, Broker 및 Warehouse가 포함됩니다.
일부 노드만 시작하려면 `--node` 또는 `--type`으로 범위를 지정합니다.

```bash
machclusterctl start
```

시작할 때 YAML의 노드 정보가 필요하면 위 명령 대신 `machclusterctl start -f cluster.yaml`을 사용합니다.
Warehouse 노드만 대상으로 할 때는 `machclusterctl start --type warehouse`를 사용합니다.

### stop

아래 명령은 Broker 한 대만 중지합니다. 다른 Broker와 애플리케이션의 재접속 경로를 먼저 확인하세요.

```bash
machclusterctl stop --node broker-1
```

`machclusterctl stop`처럼 노드를 생략하면 **전체 클러스터가 중지**됩니다.
작업이 끝나면 `status`로 결과를 대조합니다.

### destroy

**설치 파일과 데이터가 삭제되는 작업**입니다. 서버를 잠시 끄는 경우에는 `stop`을 선택하세요.
폐기할 환경의 이름, YAML, 노드별 경로 및 백업을 대조한 뒤에만 `machclusterctl destroy -f cluster.yaml`을 사용합니다.
`-f`를 생략한 `machclusterctl destroy`는 현재 디렉터리의 `cluster.yaml`을 읽습니다.
실행 시 표시되는 클러스터 이름과 확인 질문을 읽고 대상이 확실하지 않으면 중단하세요.

## YAML 설정 파일 구조

아래는 [설치 실습의 세 호스트](/kr/dbms-v2/operations/install/cluster-edition/#machclusterctl-cluster-yaml)를
짧게 표시한 예시입니다. `cluster.yaml`로 저장한 뒤 `validate`로 먼저 검사할 수 있습니다.
IP, 경로, 패키지 파일명은 예시입니다. 실제 배포에는 해당 에디션의 패키지를 사용하세요.

```yaml
version: "1"
cluster:
  name: mc-prod
  hosts:
    node1: {address: machbase@192.168.1.10}
    node2: {address: machbase@192.168.1.11}
    node3: {address: machbase@192.168.1.12}
  package:
    name: machbase
    origin_path: /home/machbase/packages/machbase-cluster-8.7.0.official-LINUX-X86-64-release.tgz
  ssh:
    key_file: /home/machbase/.ssh/id_rsa
  defaults:
    coordinator: {home_path: /home/machbase/coordinator, cluster_link_port: 5101, http_admin_port: 5102}
    deployer: {home_path: /home/machbase/deployer, cluster_link_port: 5201, http_admin_port: 5202}
    lookup: {home_path: /home/machbase/lookup, cluster_link_port: 5301}
    broker: {home_path: /home/machbase/broker, cluster_link_port: 5401, service_port: 5656}
    warehouse: {home_path: /home/machbase/warehouse, cluster_link_port: 5501, service_port: 5500}
  coordinators:
    - {alias: coord-primary-1, host: node1, role: primary}
    - {alias: coord-secondary-1, host: node2, role: secondary}
  deployers:
    - {alias: deployer-1, host: node1}
    - {alias: deployer-2, host: node2}
    - {alias: deployer-3, host: node3}
  lookup:
    - {alias: lookup-master-1, host: node1, deployer: deployer-1, type: master}
    - {alias: lookup-monitor-1, host: node2, deployer: deployer-2, type: monitor}
  brokers:
    - alias: broker-1
      host: node1
      deployer: deployer-1
      dbs_path: /data/machbase/broker-1/dbs
    - {alias: broker-2, host: node2, deployer: deployer-2}
  warehouse_groups:
    - name: group1
      nodes:
        - alias: warehouse-group1-1
          host: node2
          deployer: deployer-2
          dbs_path: /data/machbase/warehouse-group1-1/dbs
        - alias: warehouse-group1-2
          host: node3
          deployer: deployer-3
          dbs_path: /data/machbase/warehouse-group1-2/dbs
```

`defaults`에는 역할별 기본값을 지정하고, 실제 노드 목록은 `coordinators`, `deployers`,
`lookup`, `brokers`, `warehouse_groups`에 작성합니다. `coordinator` 같은 단수 기본값 키를
노드 목록으로 잘못 사용하면 `field ... not found` 오류가 발생합니다.

## 옵션

| 옵션 | 적용 범위 |
|---|---|
| `-f`, `--file` | YAML 경로. `monitor`의 `-f`는 실시간 추적 |
| `-s`, `--silent` | 지원 명령의 진행 로그 축소 |
| `-v`, `--verbose` | 상세 진행 로그 출력 |
| `--dry-run` | 설치, 구성 변경, 업그레이드의 실행 계획 점검 |
| `--yes` | 확인 질문 생략. 대상과 복구 절차를 검증한 자동화에만 적용 |
| `--coordinator` | 관리할 Primary Coordinator 홈 지정 |
| `--node` | `start`, `stop`에 사용할 노드 별칭 |
| `--type` | `start`, `stop`에 사용할 역할 |
| `-o`, `--output` | `export` 결과 파일 |
| `-o`, `--output-dir` | `collect trc` 출력 디렉터리 |
| `-h`, `--help` | 도움말 |

## 사용 예시

예를 들어 Broker 1을 추가한 후 접속 오류가 나면 `install`을 다시 실행하기 전에 상태를 확인합니다.

```bash
machclusterctl status
machclusterctl monitor broker-1
```

노드 상태가 정상이고 SQL 포트와 접근 경로가 맞으면 `machclusterctl connect broker-1`로 접속합니다.
계속 실패한다면 [Cluster 문제 해결](/kr/dbms-v2/troubleshooting/cluster/)에서 첫 오류와 노드별 상태를 대조합니다.
