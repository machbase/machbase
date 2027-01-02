---
type: dbms
title: 성능 튜닝
weight: 60
toc: true
description: "입력부터 조회까지 어느 구간이 느려졌는지 구분하고, 변경 전후에 같은 입력과 같은 결과를 비교합니다."
aliases:
  - /dbms/performance-tuning/
  - /dbms-9.0/performance-tuning/
---

{{< dbms_since >}}

**성능 튜닝**은 처리 시간을 가장 많이 차지하거나 처리량을 제한하는 부분인 **병목**을 측정하고 개선하는 과정입니다.
같은 보고서가 늦게 열려도 원인은 읽는 데이터의 양, 정렬에 필요한 메모리, 동시에 들어오는 다른 요청 등으로 다를 수
있습니다.

같은 데이터와 동시 접속 조건에서 기준 시간을 기록하고 한 번에 한 가지씩 바꾸세요. 실행 시간이 짧아졌더라도 결과 행
수와 값이 같아야 개선 효과를 판단할 수 있습니다.

[진단 순서](/kr/dbms/operations/tuning/performance-approach/) · [실행 계획 읽기](/kr/dbms/operations/tuning/performance-query-tuning/#explain-사용) · [메모리 부족](/kr/dbms/troubleshooting/performance/#memory-out-of)

<a id="이-장의-구성"></a>

## 증상별 진입점

{{< dbms-cards >}}
operations/tuning/performance-tuning-modeling|장비와 컬럼이 늘수록 처리량 감소|측정 이력과 자주 바뀌지 않는 기준 정보를 구분해 저장
operations/tuning/index-tuning|인덱스가 있어도 전체를 조회|조회 조건, 키 순서, 구축 상태 및 쓰기 비용 대조
operations/tuning/performance-tuning|수집 속도가 떨어지거나 입력이 밀림|배치 크기, 동시 연결, 실패 행, 최종 저장 시각을 함께 측정
operations/tuning/performance-query-tuning|조회와 분석이 느림|실행 계획에서 스캔 범위, JOIN, 정렬과 윈도 확인
operations/tuning/cache-tuning-memory|반복 조회가 느리거나 메모리 증가|실행 계획 재사용과 데이터 읽기, 동시 작업 메모리 구분
operations/tuning/tuning-storage-cluster|특정 디스크 또는 노드만 느림|기록 시각을 맞춰 장치 대기, 체크포인트, 노드별 부하 대조
{{< /dbms-cards >}}

<a id="권장-진단-순서"></a>

## 어느 시점부터 늦어졌나요?

{{< dbms-path "변경 검증" "현재 상태 기록" "병목 구간 분리" "한 항목 변경" "결과와 영향 대조" >}}

먼저 **같은 장비, 같은 조회 기간, 같은 동시 요청 수**의 정상 기록과 문제 기록을 준비합니다.
정렬 결과나 관측 수가 달라졌다면 응답이 빨라져도 같은 업무를 처리했다고 볼 수 없습니다.

| 처음 느려지는 시점 | 구별할 사항 |
|---|---|
| 실행하기 전 | 연결 풀에서 대기하는 시간과 연결을 연 뒤의 실제 요청 지연 |
| SQL을 실행한 뒤 첫 결과를 받기 전 | 잠금 대기, 스캔 대상, 집계와 정렬 작업량 |
| 첫 결과 이후 모든 행을 받을 때까지 | 실제 반환 행 수, 열 크기와 클라이언트의 처리 속도 |
| 파일 업로드나 배치의 끝 | 저장 응답, 실패 처리, 재시도와 파일 시스템의 여유 |

서버가 오류를 반환했다면 [문제 해결](/kr/dbms/troubleshooting/)부터 시작하세요.
설정이나 인덱스를 바꾸기 전에 [세션과 문장 상태](/kr/dbms/operations/admin/diagnosis-observability/#execution-session)를
기록합니다. 처리량과 지연은 하드웨어, 분포, 스키마와 동시성에 따라 달라지므로 고정된 추천값을
모든 운영 환경에 적용하지 마세요.
