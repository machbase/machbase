---
type: dbms-v2
title: machdeployeradmin
description: Cluster 노드가 있는 호스트에서 Deployer의 실행 상태와 메타데이터를 확인합니다.
nextstep: reference/command-line-tools/machcoordinatoradmin
weight: 90
toc: true
original: /kr/dbms/reference/command-line-tools/machdeployeradmin/
---

{{< dbms_since >}}

Cluster Edition에서 **해당 호스트의 Deployer 프로세스**를 관리합니다. 일반적인 클러스터 제어는
[Coordinator의 관리 도구](/kr/dbms-v2/reference/command-line-tools/machcoordinatoradmin/)에서 진행합니다.
설치 직후 또는 Coordinator에서 Deployer에 접근할 수 없을 때 로컬 상태부터 확인하세요.

## 어느 호스트에서 실행할까요?

예를 들어 Broker가 있는 서버의 Deployer만 응답하지 않는다면 해당 서버에서 아래 순서로 확인합니다.

1. 해당 호스트에 있는 Deployer의 설치 경로와 포트를 배포 기록에서 확인합니다.
2. 서버를 기동한 운영체제 계정으로 Deployer 관리 셸을 엽니다.
3. 아래 설치 홈을 실제 경로로 바꾼 뒤 프로세스 상태를 조회합니다.

```bash
export MACHBASE_DEPLOYER_HOME=/home/machbase/deployer
export MACHBASE_HOME="$MACHBASE_DEPLOYER_HOME"
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
machdeployeradmin -e
```

PID가 출력되면 프로세스는 실행 중입니다. Coordinator에서 보이는 상태가 다르면 주소, 링크 포트,
배포 기록과 `trc` 디렉터리의 로그를 대조합니다.
[Cluster 진단](/kr/dbms-v2/troubleshooting/cluster/)을 참고하세요.

## 옵션 목록

```bash
machdeployeradmin -h
```

| 옵션 | 설명 |
|------|------|
| `-u`, `--startup` | Deployer 프로세스 시작 |
| `-s`, `--shutdown` | Deployer 프로세스 정상 종료 |
| `-k`, `--kill` | Deployer 프로세스 강제 중지 |
| `-c`, `--createdb` | Deployer 메타데이터 생성 |
| `-d`, `--destroydb` | Deployer 메타데이터 삭제 |
| `-e`, `--check` | Deployer 프로세스 실행 여부 확인 |
| `-i`, `--silent` | 배너 출력 없이 실행 |

## 프로세스 관리

아래 명령은 각각 다른 작업입니다. 현재 상태가 확인된 뒤 한 가지를 선택합니다.

### 시작

이미 초기화를 마쳤고 현재 중지된 Deployer를 시작합니다.

```bash
machdeployeradmin -u
```

### 정상 종료

패키지 배포나 노드 변경이 진행 중이면 완료 여부를 먼저 확인합니다.

```bash
machdeployeradmin -s
```

### 강제 중지

정상 종료할 수 없는 예외 상황에서만 대상 프로세스와 진행 중인 배포에 미칠 영향을 확인하고 사용합니다.

```bash
machdeployeradmin -k
```

### 실행 상태 확인

```bash
machdeployeradmin -e
```

실행 중이면 PID를 출력합니다.

```
Machbase Deployer is running with pid(29373)!
```

## 메타데이터 관리

별도 홈에 새 Deployer를 직접 설치하는 경우에만 메타데이터를 생성합니다.

```bash
machdeployeradmin -c
```

**`machdeployeradmin -d`는 Deployer 메타데이터를 삭제합니다.**
일시적인 통신 오류나 접속 장애만으로 초기화하지 마세요. 폐기할 설치 홈과 복구 수단을 확인한 뒤 진행합니다.

## Deployer 역할

Deployer는 다음 작업을 Coordinator의 지시에 따라 수행합니다.

- Broker, Warehouse, Lookup 노드에 Machbase 패키지 배포 및 설치
- 노드 설정 파일 생성 및 관리
- 노드 시작/종료 지시 전달
- 노드 업그레이드 지원

## 사용 예시

| 작업 | 순서 |
|---|---|
| 새 Deployer 설치 | 올바른 전용 홈 확인 → `-c` 성공 → `-u` → `-e` → Coordinator에서 등록 및 상태 확인 |
| 중지한 Deployer 재기동 | `-e`로 중지 상태 확인 → `-u` → `-e` → Coordinator 상태 대조 |
| 정상 종료 | 진행 중인 작업 확인 → `-s` → `-e`로 최종 상태 확인 |

[수동 설치와 등록](/kr/dbms-v2/operations/install/cluster-edition/#manual-machcoordinatoradmin-coordinator-deployer)에서
Coordinator와 Deployer의 실행 위치를 비교할 수 있습니다.

## 참고

클러스터 구성 및 노드 관리의 대부분은 `machcoordinatoradmin`을 통해 수행합니다. `machdeployeradmin`은 Coordinator와의 통신이 불가능하거나 Deployer 자체에 문제가 있을 때 직접 개입하는 용도로 사용합니다.

자세한 클러스터 관리 방법은 [machcoordinatoradmin](/kr/dbms-v2/reference/command-line-tools/machcoordinatoradmin/)을 참고하십시오.
