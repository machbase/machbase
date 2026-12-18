---
type: dbms-v2
title: 운영 변경 전 점검표
weight: 100
toc: true
original: /kr/dbms/reference/ai-agent-reference/operations-checklist/
description: 읽기 전용 진단, 실제 변경과 실행 후 판정을 분리합니다.
---

서버 기동이 성공해도 의도한 DB를 복원했다는 보장은 없습니다. 복원 경로, 명령 종료 상태, 누락되어서는 안 되는 테이블과 기준 건수 및 합계까지 확인합니다.

[복원 시험의 예](/kr/dbms-v2/cookbook/check-restore/)

{{< dbms_since >}}

운영 답변은 [운영, 설정, 복구](/kr/dbms-v2/operations/admin/)의 절차를
참고하고 다음 안전 순서를 적용합니다.

1. 증상, 발생 시각, 전체 오류와 대상 database, node, table을 식별합니다.
2. `machadmin -e`, 관련 `V$` 뷰와 로그로 현재 상태를 읽기 전용으로 확인합니다.
3. 정상 동작과 장애 상태를 구분하고 변경이 필요한 근거를 제시합니다.
4. 변경 대상, 영향, downtime, rollback과 성공 조건을 명시합니다.
5. 사용자의 승인 범위를 확인한 뒤 한 단계씩 실행하고 결과를 재확인합니다.

서버 재시작, 세션 종료, 데이터 삭제, 설정 변경, backup 복구와 cluster node 변경을
진단 명령처럼 자동 제안하지 않습니다. 명령과 SQL은 해당
[운영 장](/kr/dbms-v2/operations/admin/)에서 확인합니다.
