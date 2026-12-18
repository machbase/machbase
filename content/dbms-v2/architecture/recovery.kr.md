---
type: dbms-v2
toc: true
title: 백업·복원·마운트의 역할
weight: 60
description: 이력을 읽어야 하는 경우와 전체 서비스를 과거 시점으로 복구해야 하는 경우의 절차가 다릅니다.
---

{{< v2-figure "backup" >}}

| 목표 | 선택할 방법 | 확인 사항 |
|---|---|---|
| 과거 측정 구간 조회 | 지원되는 백업을 읽기 전용 MOUNT | 별칭과 조회 기간 |
| 서비스 전체 복구 | 별도 대상에 전체 백업 또는 올바른 증분 체인 복원 | 버전, 부모 백업, 스키마, 행 수, 합계 |
| 외부 분석팀에 전달 | [COPY TO FILE](/kr/dbms-v2/files/export/) | 선택한 열과 데이터 타입, 결과 파일 |
| 원본을 줄이고 통계 유지 | [ROLLUP](/kr/dbms-v2/tables/rollup/)과 [보존 정책](/kr/dbms-v2/operations/admin/policy-data-retention/) | 집계 누락, 원본 재생성 가능 여부 |

## 장애 시 어디까지 돌아갈 수 있나요?

먼저 허용할 데이터 손실 구간을 정하고, 해당 구간보다 자주 백업할 수 있는지 확인합니다.
서비스 재개에 필요한 시간에는 이미지 복원 외에도 인스턴스 기동, 조회 결과 대조와 애플리케이션 전환이 포함됩니다.
최근 백업의 파일 이름만으로 성공을 판단하지 말고 [복구 검증 실습](/kr/dbms-v2/cookbook/check-restore/)에서
백업 전의 값과 일치하는지 확인합니다.

[백업 문법](/kr/dbms-v2/sql/syntax/backup-restore-mount-syntax/) · [지원 조합](/kr/dbms-v2/reference/support-scope-constraints/backup-mount/) · [복원 실패 대응](/kr/dbms-v2/troubleshooting/recovery-backup/)
