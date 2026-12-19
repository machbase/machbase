---
type: dbms
title: "Cluster 노드 관리와 서비스 복귀"
weight: 90
toc: true
description: "한 노드의 장애가 어느 연결과 데이터에 영향을 주는지 확인하고, 복제와 업무 조회를 함께 대조합니다."
aliases:
  - /dbms/operations-configuration-recovery/cluster/
  - /dbms-9.0/operations-configuration-recovery/cluster/
---

{{< dbms_since >}}

| 하려는 작업 | 진행 전에 확인할 기준 |
|---|---|
| 일부 경로에서 연결이 끊김 | [노드 장애 진단](/kr/dbms/troubleshooting/cluster/)에서 최초 이상 노드와 영향 범위 확인 |
| 서비스 중 노드 교체 | [중지와 재기동](#node-start-cluster) 중 남은 노드의 처리 여유 확인 |
| 노드 추가·제거 | [데이터 이전과 별칭](#node-cluster), 배포 구성의 실제 경로 확인 |
| Warehouse 복귀 | [복제 상태 및 보관 데이터 대조](#recovery-state-status-warehouse) |
| 장애 전환 후 보존 작업 점검 | [실행 Broker의 다음 예정 시각](#retention-schedule-cluster) 비교 |

구성 변경은 설치된 버전의 관리 명령과 검증한 운영 절차를 사용하세요.
노드별 역할이 다르므로 한 명령으로 전체를 재기동하기 전에 중지했을 때의 영향을 확인합니다.

## 구성 요소

| 역할 | 확인 |
|------|------|
| Coordinator | 노드 구성과 노드 상태 |
| Deployer | 패키지와 노드 배포 |
| Broker | 클라이언트 연결과 쿼리 라우팅 |
| Warehouse | 데이터 저장과 쿼리 처리 |
| Lookup | 참조 데이터 서비스 |

노드 수와 배치는 가용성, 처리량, 장애 영역 요구사항을 근거로 설계합니다. 고정 노드 수나
하드웨어 사양을 모든 환경에 적용하지 않습니다.

<a id="status-check-state-cluster"></a>

## 상태 확인

변경 전후에 Coordinator 관점의 전체 노드 구성과 각 노드의 프로세스 및 자원을 확인합니다.
상태 문자열과 명령 옵션은 설치된 도구의 도움말을 기준으로 합니다.

```bash
machcoordinatoradmin --help
machclusterctl --help
```

- 예상한 노드가 모두 등록돼 있는가
- 노드 역할, 호스트, 포트, 그룹이 배포 기록과 같은가
- 서비스와 복제 상태는 정상이고 격리된 노드(`scrap`)는 예상과 일치하는가
- 노드별 CPU, 메모리, 디스크, 네트워크 편차가 있는가
- Broker를 통한 실제 연결과 쿼리가 성공하는가

[machcoordinatoradmin 옵션](/kr/dbms/reference/command-line-tools/machcoordinatoradmin/)과
[machclusterctl status](/kr/dbms/reference/command-line-tools/machclusterctl/#status)에서
현재 설치에 맞는 조회 명령을 확인합니다.

<a id="machclusterctl-connect-export"></a>

<a id="connect와-설정-export"></a>

## 접속과 설정 내보내기

`machclusterctl connect`로 접속할 때 대상 Broker와 네이티브 포트를 명시하고 실제
`CURRENT_DATABASE()`와 표본 쿼리를 확인합니다. 설정 내보내기에는 호스트, 포트, 경로와 운영
정보가 포함될 수 있으므로 접근 권한을 제한하고, 적용 전에 기존 파일과 변경분을 비교합니다.
구성 내보내기 파일은 노드 설정을 담습니다. 데이터 복구를 위해서는 [데이터 백업](/kr/dbms/operations/admin/backup-restore-mount/)을
별도로 준비하세요.

<a id="node-start-cluster"></a>

<a id="node-시작종료"></a>

<a id="노드-시작종료"></a>

## 노드 시작과 종료

노드 제어 전 다음을 확인합니다.

1. 대상 노드 이름, 별칭, 호스트, 역할
2. 클라이언트 연결과 진행 중 쿼리 및 Appender
3. Warehouse 그룹의 이중화와 데이터 상태
4. 노드 중지 시 남은 처리 용량
5. 시작 및 중지 순서와 롤백
6. 유지보수 뒤 정상 판정 기준

강제 종료는 정상 종료가 반복해서 실패하고 데이터와 복구 영향을 판단한 경우에만
사용합니다. 단순 시간 초과에 바로 kill을 실행하지 않습니다.

<a id="machclusterctl-start-stop-destroy"></a>

## Cluster 전체 제어와 destroy

전체 시작과 중지는 Coordinator, Deployer, Broker, Warehouse, Lookup 의존 순서를 현재
릴리스 운영 절차서에서 확인합니다. `destroy`는 노드 구성과 노드 데이터를 제거할 수 있는
파괴적 작업입니다.

- 대상 클러스터와 배포 설정의 호스트·포트·별칭이 일치하는지 확인
- 최신 백업과 복원 검증
- 서비스 소유자 승인과 클라이언트 차단
- 외부 `DBS_PATH` 포함 삭제 범위 확인
- 롤백 불가능 영역 명시
- 실행 후 호스트별 잔여 프로세스와 경로 확인

일반 상태 복구에 `destroy`를 사용하지 않습니다.

<a id="node-cluster"></a>

<a id="node-추가제거"></a>

<a id="노드-추가제거"></a>

## 노드 추가와 제거

추가 전 패키지, 버전, 포트, 경로, 파일 시스템, 네트워크를 확인합니다. 제거 전에는 데이터
이중화와 이전 완료, 노드를 참조하는 별칭, 그룹, 모니터링을 확인합니다. 노드
제거는 설치 홈과 데이터 경로를 삭제할 수 있으므로 관련 명령의 도움말과 별도 환경에서 삭제 범위를 확인합니다.

<a id="state-alter-status-cluster"></a>

## 상태 변경

Broker 비활성화, Warehouse 그룹 읽기 전용, 노드 scrap 같은 상태 변경은 목적이 다릅니다.
문제 노드를 숨기기 위해 상태를 임의 변경하지 않습니다.

| 목적 | 먼저 확인 |
|------|-----------|
| 새 연결 차단 | Broker drain과 기존 연결 |
| 쓰기 중단 | Warehouse 그룹과 진행 중 Append |
| 노드 격리 | 복제와 데이터 손상 근거 |
| 서비스 복귀 | 정상 동작 여부, 데이터 동기화, 표본 쿼리 |

<a id="recovery-state-status-warehouse"></a>

## Warehouse 복구

1. 장애 시각과 최초 오류를 보존합니다.
2. 프로세스, 디스크, 네트워크, 복제 상태를 확인합니다.
3. 남은 노드의 이중화와 서비스 영향을 판단합니다.
4. 단순 재시작, reattach, rebuild 중 지원되는 경로를 선택합니다.
5. 복구 진행률과 오류를 관찰합니다.
6. 완료 후 노드별 행 및 시간 범위와 쿼리 결과를 비교합니다.

데이터 손상 여부를 확인하지 않고 노드를 normal로 강제 전환하지 않습니다.
예를 들어 장애 이전에 정상 수집되던 센서 두 개를 고르고 동일한 조회 구간에서 행 수,
마지막 관측 시각과 대표값을 비교합니다. 클라이언트가 실제로 연결하는 Broker를 통해
같은 결과가 보이는지까지 확인한 후 트래픽을 복귀시킵니다.

<a id="limitations-cluster"></a>

## 제약과 점검표

에디션별 SQL, ROLLUP, 백업, ALTER SYSTEM 지원 범위는
[지원 범위](/kr/dbms/reference/support-scope-constraints/)를 확인합니다.

- 모든 노드와 클라이언트 SDK 릴리스가 호환되는가
- 유지보수 중 허용되는 읽기와 쓰기 범위가 정의됐는가
- 백업, 복원과 노드 복구 훈련이 완료됐는가
- 호스트, 포트, 경로를 배포 기록과 대조했는가? 운영 변경은 다른 담당자와 교차 확인하는 것을 권장합니다.
- 모니터링과 알림이 새 노드 구성을 반영하는가
- 변경 후 Broker 연결, 쿼리, Append, 메타데이터를 검증했는가

<a id="retention-schedule-cluster"></a>

## Retention 시작 기준과 장애 전환

{{< dbms_since "v9.0.0" >}}

DBMS 9.0의 START AT은 원래 요청을 처리하는 Broker에서 최초 절대 시각을 확정해 전파합니다.
노드마다 오늘/내일을 다시 판단해 시작 기준을 다르게 만들지 않습니다. 관련 기능을 지원하는
동일 버전의 노드로 구성하며 구버전 노드와 새 일정 정보의 혼합 실행을 가정하지 마십시오.

실행 완료에 따른 NEXT_RUN_TIME은 실제 작업을 수행한 Broker별로 관리합니다.
원래 시작 기준이 같아도 모든 Broker의 완료와 다음 예정 시각이 단일 기준으로
동기화되는 것은 아닙니다. 실제 실행 Broker의 `V$RETENTION_JOB`과 대상 데이터 상태를 함께 봅니다.

Broker 장애 전환에서 완료가 확인되지 않은 회차는 재실행될 수 있습니다. DELETE와 다음
예정 시각 저장 사이 장애도 같은 회차의 재실행을 유발할 수 있어, 정확히 한 번 실행을
보장하지 않습니다. 지난 여러 회차를 모두 연속 실행하지 않고 원래 주기의 미래 슬롯으로 복귀합니다.

[최초 시각, 실행 일정, 재시작 규칙](/kr/dbms/operations/admin/policy-data-retention/#retention-restart)을 함께 확인합니다.

## 취소 요청이 전달되지 않을 때

{{< dbms_since "v9.0.0" >}}

취소 요청에는 별도 TCP 연결이 필요합니다. MAX_SESSION_COUNT의 여유와 Cluster에서 원래 Broker로 전달되는지 확인하세요. 서버가 원래 연결의 종료를
감지하면 실행 또는 잠금 대기 중인 문장을 취소합니다.

[실행 취소](/kr/dbms/connect/concepts-common/#cancel90)
