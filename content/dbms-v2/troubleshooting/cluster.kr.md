---
type: dbms-v2
title: "Cluster 노드 장애와 연결 실패"
weight: 60
toc: true
description: "노드 상태와 실제 조회·입력 결과를 대조해 최초 장애 지점과 영향을 받은 서비스를 찾습니다."
original: /kr/dbms/troubleshooting/cluster/
---

{{< dbms_since >}}

<a id="node-state-status-abnormal-cluster"></a>

## Cluster 노드 상태가 비정상일 때

설치된 관리 도구에서 해당 클러스터의 전체 노드 상태를 조회합니다.
프로세스 재시작이나 노드 추가·제거 전에 상태 출력과 최초 오류를 저장합니다.
`machclusterctl`을 사용한다면 먼저 명령이 참조하는 `cluster.yaml`과 배포 대상을 확인합니다.

```bash
machcoordinatoradmin --cluster-status
machclusterctl status
```

| 관찰 | 우선 확인 |
|---|---|
| 관리 도구에서 전체 구성을 보지 못함 | 설정 파일의 대상, Coordinator의 최초 오류와 응답 |
| 특정 Broker로 연결할 때만 실패 | 해당 Broker의 상태와 클라이언트가 쓰는 주소·포트 |
| 일부 태그나 쓰기에서만 실패 | 관련 Warehouse 그룹의 가용 상태, 복제와 디스크 상태 |
| 배포 직후 일부 노드가 올라오지 않음 | Deployer 작업 기록과 노드별 패키지 및 설정 차이 |

1. 어떤 역할에서 최초 오류가 발생했는지 확인합니다.
2. 해당 노드와 선행 역할의 로그 시각을 맞춰 비교합니다.
3. 호스트, 프로세스, 디스크, 네트워크와 설정 파일 변경 이력을 확인합니다.
4. 복제 및 재배치 상태와 클라이언트 영향 범위를 기록합니다.
5. [역할별 복구 절차](/kr/dbms-v2/operations/admin/cluster/#recovery-state-status-warehouse)에 따라 한 노드씩 조치하고
   변경 전후의 전체 상태를 비교합니다.

노드 이름, 서비스 포트와 노드 간 통신 포트를 추측해 start/add/remove 명령을 실행하지
마십시오. 실제 `cluster.yaml`과 배포 도구 도움말을 기준으로 합니다. 자세한 안전 제한은
[Cluster 운영](/kr/dbms-v2/operations/admin/cluster/)을 참고하십시오.

<a id="error-cluster-edition"></a>

## Cluster Edition 제한 오류

```sql
SELECT * FROM V$VERSION;
```

오류가 Edition 제한인지 판단할 때는 현재 Edition과
[Edition별 지원 범위](/kr/dbms-v2/reference/support-scope-constraints/edition/)를 대조합니다. Standard 전용
기능을 우회하는 비공식 절차를 사용하지 말고, 같은 요구를 충족하는 Cluster 지원 기능 또는
별도 Standard 환경을 검토합니다.

## 복구 후 확인

정상 노드 수만 비교하면 실제로 데이터를 읽지 못하는 문제를 놓칠 수 있습니다.
이전에 실패했던 Broker로 다시 접속해 같은 태그와 시간 범위를 조회합니다.
쓰기 장애였다면 이미 성공한 원본 행을 식별한 후 누락된 입력과 재처리 결과를 대조하세요.
장애 시각, 영향받은 그룹, 사용한 복구 경로와 결과를 기록합니다.
