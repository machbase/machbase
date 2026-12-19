---
type: dbms
title: "스토리지 지연과 Cluster 노드별 부하"
weight: 70
toc: true
description: "DB 전체가 느린지, 특정 장치나 Warehouse에서만 지연이 나타나는지 같은 시각의 기록으로 대조합니다."
aliases:
  - /dbms/performance-tuning/tuning-storage-cluster/
  - /dbms-9.0/performance-tuning/tuning-storage-cluster/
---

{{< dbms_since >}}

예를 들어 새벽에만 파일 적재와 대시보드가 함께 느려진다면 당시의 백업·체크포인트·자동 삭제
실행 시각을 나란히 놓고 봅니다. 한 작업과 지연이 겹쳤다고 원인을 확정하지 않습니다.
같은 조회 기간과 수집량에서 작업이 겹치지 않은 시점도 함께 비교합니다.

| 증상 | 구분할 관측값 |
|---|---|
| 매일 같은 시각에 대기 발생 | 예약 작업의 실제 시작·종료와 같은 장치의 대기열 |
| 한 그룹의 입력만 지연 | 태그·키별 유입량, 관련 Warehouse와 디스크의 편차 |
| 일부 앱만 원격 연결 지연 | 앱과 Broker 사이의 왕복 지연 및 배치 크기 |
| 용량이 충분한데 새 SELECT 거부 | 오류 3038 원문과 [Express 저장소 측정 범위](/kr/dbms/troubleshooting/express-3038/) |

<a id="tuning-storage-checkpoint"></a>

<a id="스토리지와-checkpoint"></a>

## 스토리지와 체크포인트

다음 항목을 같은 시각 범위에서 비교합니다.

- 입력 rows/s와 서버 처리 응답 지연
- 쿼리 응답 시간과 읽기량
- 장치별 IOPS, 처리량, 대기열, 지연 시간
- 체크포인트 시작, 종료와 소요 시간
- 메모리와 swap 변화
- 장애 후 허용 가능한 복구 시간

다음은 Linux 예입니다. `iostat`은 sysstat 패키지에 포함됩니다.
`df`에서 실제 데이터와 백업이 놓인 파일 시스템을 확인하고 해당 장치의 지표를 대조합니다.

```bash
iostat -x 1 5
df -h
```

체크포인트 간격과 I/O 관련 설정 속성은 현재값을
[설정 레퍼런스](/kr/dbms/reference/configuration/configuration/)에서 확인합니다.
한 번에 하나만 변경하고, 재시작 필요 여부와 롤백 값을 기록합니다.

## 경로와 용량

- 데이터, 백업, 내보내기 경로의 소유권과 여유 공간을 확인합니다.
- 같은 물리 장치에 경로를 나눴다는 이유만으로 I/O가 분산된다고 가정하지 마십시오.
- 운영 중에는 데이터 파일을 수동으로 이동하지 마십시오.
- 보존 정책과 백업 공간 증가를 함께 계산합니다. [증분 백업](/kr/dbms/operations/admin/backup-restore-mount/#backup-incremental-after)에도
  TRANSACTION 저장소의 전체 스냅샷이 포함될 수 있습니다.
- 원격 파일의 [임시 저장 공간](/kr/dbms/operations/admin/#dfe--copy)을 포함해 같은 시점의 최대 사용량을 확인합니다.
- 파일 시스템 및 마운트 옵션 변경은 지원 범위와 복구 절차를 검증합니다.

오래된 데이터는 내부 파티션 테이블 이름을 직접 찾아 삭제하지 않습니다. 테이블 타입별
`DELETE ... BEFORE`, 보존 정책, 백업 정책 등 공개 SQL과 운영 기능을 사용합니다.

<a id="performance-considerations-cluster-edition"></a>

## Cluster 측정

클라이언트, Broker, Warehouse, Coordinator의 지표를 분리해 봅니다.

| 구간 | 확인 |
|------|------|
| 클라이언트 → Broker | 연결, 왕복 통신, 배치 크기 |
| Broker | 세션, 라우팅, CPU와 네트워크 |
| Warehouse | 노드별 입력, 쿼리, 디스크 편차 |
| 노드 간 통신 | 대역폭, 패킷 손실, 지연 시간 |
| Coordinator | 노드 상태와 disk-full 정책 |

특정 노드에 부하가 몰리면 태그와 키 분포, 라우팅, Warehouse 그룹, 노드별 스토리지와
네트워크 상태를 같이 봅니다. 노드 상태가 비정상이면 [Cluster 장애 진단](/kr/dbms/troubleshooting/cluster/)부터 시작합니다.
`TAG_PARTITION_COUNT`로 클러스터 노드 간 부하 분산을 조절할 수는 없습니다.

<a id="property-변경-원칙"></a>

## 설정 변경 원칙

- 이름, 허용 범위, 기본값은 설치된 버전의 설정 레퍼런스에서 확인합니다.
- 임의의 추천 숫자보다 현재 기준값과 목표를 기록합니다.
- 버퍼를 키울 때 처리량뿐 아니라 메모리와 상위 지연 시간을 측정합니다.
- 복제 관련 값을 바꾸기 전에 정상과 장애 복구 시간을 모두 비교합니다.
- 디스크 사용률에 따른 중지와 재개 기준 사이에 여유를 두어 경계에서 반복 전환되지 않도록 합니다.
- 에디션별 미지원 기능은 [지원 범위](/kr/dbms/reference/support-scope-constraints/)에서
  확인합니다.

## 변경 체크리스트

1. 노드와 구간별 병목 근거가 있는가
2. 설정 현재값과 출처를 기록했는가
3. 검증 환경에서 정상과 장애 시나리오를 측정했는가
4. 노드별 배포 순서와 재시작 필요 여부를 확인했는가
5. 결과가 나쁘면 되돌릴 값과 절차가 있는가
6. 변경 후 백업과 복구 검증까지 수행했는가
