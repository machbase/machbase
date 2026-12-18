---
type: dbms-v2
title: 운영 변경 전 점검표
weight: 100
toc: true
original: /kr/dbms/reference/ai-agent-reference/operations-checklist/
description: 읽기 전용 진단, 실제 변경과 실행 후 판정을 분리합니다.
nextstep: reference/ai-agent-reference/error-resolution-map
---

{{< dbms_since >}}

> 백업에서 복원한 서버가 시작됐습니다. 앱을 연결하기 전에 어떤 값으로 복원 성공을 확인할 수 있나요?

서버의 실행 상태와 백업한 데이터의 복원 여부는 따로 확인합니다.
[복원 시험](/kr/dbms-v2/cookbook/check-restore/)에서는 백업 종류에 따라
같은 센서 테이블의 기대 건수와 합계가 다릅니다.

## 먼저 읽기 전용으로 확인하기

1. 증상이 시작된 시각, 오류 전문, 영향을 받은 서비스·호스트와 노드를 적습니다.
2. [설치 검증](/kr/dbms-v2/operations/install/validation-checklist/)에서 해당 설치 홈의
   `machadmin -e` 결과, SQL 접속 주소와 실제 데이터베이스를 대조합니다.
3. 현재 상태를 [시스템 카탈로그](/kr/dbms-v2/reference/system-catalog/)와 서버 로그에서 확인합니다.
   조회 자체가 차단됐다면 [Express 저장소 진단](/kr/dbms-v2/troubleshooting/express-3038/)처럼
   SQL을 실행할 수 없는 동안에도 확인 가능한 기록부터 살펴봅니다.
4. 예상한 상태와 관찰한 차이를 적고, 실제로 변경할 대상이 남아 있는지 판단합니다.

## 복원 결과를 검산하는 예

앞의 예제에서는 **별도 설치 홈**에 복원을 완료한 뒤 복원한 서버의 포트로 접속합니다.
기존 서비스와 같은 포트에 계속 연결돼 있으면 원본을 다시 읽게 됩니다.

| 준비한 백업 | 확인 대상 | 예제의 기대 결과 |
|---|---|---|
| 1월에 한정한 기간 이미지 | `sensor_tag` | 2행, 측정값 합계 21 |
| 전체 백업과 이후의 증분 이미지 | `sensor_tag` | 4행, 측정값 합계 46 |
| 같은 전체·증분 복원본 | `ZZ_J` | 전체 3행, `COUNT(j)`는 2. ID 1의 SQL NULL만 집계에서 제외 |

기간 이미지에서 나중에 만든 `ZZ_J`가 없을 수 있습니다. 기대값과 다르면 **사용한 백업 시점과 경로**,
명령의 종료 상태, 접속한 서버와 테이블 소유자를 먼저 대조하세요.
[읽기 전용 MOUNT](/kr/dbms-v2/reference/system-catalog/vstorage-mount/)는 이미지 내용을 확인하는 방법입니다.
서비스를 복원할 수 있는지는 [별도 환경의 복원 절차](/kr/dbms-v2/operations/admin/backup-restore-mount/#backup-practice)까지 확인합니다.

## 실제 변경이 필요할 때

진단만 요청한 경우에는 현재 상태와 추가로 확인할 값을 전달합니다.
변경을 진행할 때는 다음 질문에 답할 수 있도록 영향을 정리하세요.

| 작업 | 실행 전 확인 | 실행 후 판단 |
|---|---|---|
| [서버 재시작](/kr/dbms-v2/operations/admin/) | 설치 홈, 중단 구간, 수집기 재연결 방식 | 같은 데이터베이스에 앱이 다시 연결되고 새 입력이 보이는지 |
| 세션 종료 | 대상 세션, 실행 중인 요청과 미확정 변경 | 해당 작업만 종료됐는지, 처리 중이던 데이터의 반영 상태가 어떤지 |
| [보존 기간 변경과 삭제](/kr/dbms-v2/operations/admin/policy-data-retention/) | 가장 오래된 필수 원본, 삭제 기준 시각, 복구 사본 | 남은 데이터 범위와 다음 보존 작업 시각 |
| [설정 변경](/kr/dbms-v2/reference/configuration/) | 기존 값, 적용 시점, 원래 값으로 되돌리는 방법 | 실행 중인 서버에 반영된 값과 증상 변화 |
| 백업 복원 | 대상 홈, 전체·증분 백업의 연결 관계, 허용 중단 시간 | 대표 테이블의 건수·합계와 앱의 조회 결과 |
| [Cluster 노드 변경](/kr/dbms-v2/operations/admin/cluster/) | 노드 역할, 같은 그룹의 복제 상태와 대상 범위 | Coordinator에서 본 전체 상태와 Broker를 통한 실제 조회 |

확인한 작업 대상과 요청·승인 범위를 맞춘 뒤 한 단계씩 진행합니다.
원본 삭제처럼 설정을 원래 값으로 돌려도 데이터가 돌아오지 않는 작업은
복구 사본과 복원 범위를 먼저 확인하세요. 개별 명령은 [운영 절차](/kr/dbms-v2/operations/admin/)를 따릅니다.
