---
type: dbms
title: "수집 지연과 입력 처리량 점검"
weight: 40
toc: true
description: "장비가 보낸 행과 DB에 반영된 행을 대조하면서 배치 크기와 동시 연결 수를 조정합니다."
aliases:
  - /dbms/performance-tuning/performance-tuning/
  - /dbms/performance-tuning/data-input-performance/
  - /dbms-9.0/performance-tuning/performance-tuning/
  - /dbms-9.0/performance-tuning/data-input-performance/
---

{{< dbms_since >}}

한 수집기가 일정 간격으로 측정한 값을 모았다가 한꺼번에 보내면 서버에서 수신한 속도와
측정부터 조회까지 걸린 시간이 달라집니다. 장비의 측정 시각, 배치를 보낸 시각, DB 응답과
업무 화면에 표시한 시각을 따로 기록하세요. 서로 다른 장비를 비교할 때는 시계와 시간대를 맞춥니다.

{{< dbms-path "수집 지연 분리" "측정" "배치 대기" "서버 응답" "결과 조회" >}}

## 입력 경로 선택

연속 수집, 개별 SQL, 파일 적재 중 [입력 방식을 먼저 선택](/kr/dbms/ingestion/)합니다.
언어별 동작은 [SDK 입력과 반출](/kr/dbms/connect/data-input-load-export/)에서 확인합니다.
서로 다른 경로를 비교할 때는 성공의 기준을 동일하게 맞춥니다.

<a id="performance-tuning-bulk"></a>

## 측정 순서

1. 실제와 비슷한 스키마, 행 크기, 인덱스를 준비합니다.
2. 연결 1개와 작은 배치로 기준값을 측정합니다.
3. 배치 크기를 한 단계씩 늘려 rows/s와 flush 및 서버 처리 응답 지연을 기록합니다.
4. 클라이언트 CPU, 메모리와 서버 CPU, I/O, 메모리를 함께 관찰합니다.
5. 연결 수를 늘리며 총처리량과 p95 및 p99 응답 시간을 비교합니다. p99는 전체 요청의
   99%가 그 시간 안에 완료되는 지연 값으로, 느린 요청의 영향을 확인할 때 사용합니다.
6. 실패, 재연결, 중복 처리 시나리오를 실행합니다.

일률적인 권장 배치 크기나 스레드 수를 사용하지 않습니다. 너무 큰 배치는 메모리와
오류 재처리 범위를 늘리고, 너무 작은 배치는 네트워크 왕복 통신 비중을 키웁니다.

## Append 운영

APPEND의 연결, 입력 완료, 실패·재시도 규칙은
[공통 연동 개념](/kr/dbms/connect/concepts-common/#append-api-batch)과
[테이블별 APPEND 지원표](/kr/dbms/connect/sdk-support-scope/#append-table-type-matrix)를
따릅니다. 배치 크기와 연결 수를 바꾸면서 초당 입력 행 수(rows/s), p95와 p99 지연,
서버 처리 응답과 실패 건수를 함께 기록합니다.

## 파일 적재

| 방식 | 측정을 끝내기 전에 대조할 자료 |
|---|---|
| [machloader](/kr/dbms/reference/command-line-tools/machloader/) | 종료 코드, 요약, 실패 행 파일과 로그 |
| [VALIDATE](/kr/dbms/sql/syntax/validate/) | 통과·거부 건수. 검증은 대상에 쓰지 않으므로 적재 시간과 별도 기록 |
| [COPY FROM FILE](/kr/dbms/ingestion/validate-load/) | 실제 삽입 건수와 대상 행 수. 오류를 수집했다면 `APPLY_STATUS`와 거부 건수 |

잘못된 행을 건너뛴 결과가 빨라 보일 수 있습니다. 사전 검증 시간을 포함했는지 표시하고
[실패 행 재처리](/kr/dbms/troubleshooting/item/#check-insert)까지 마친 결과를 비교하세요.

## 병목 분류

| 관찰 | 다음 확인 |
|------|-----------|
| 클라이언트 CPU 포화 | 직렬화, 변환, 로그 기록 |
| 네트워크 대기 증가 | 배치, 왕복 통신, 패킷 손실 |
| 서버 CPU 포화 | 인덱스 수, SQL 파싱, 동시성 |
| 스토리지 지연 시간 증가 | 체크포인트, 장치 대기열, 보존 작업 |
| 메모리 증가 | 배치 버퍼, 연결 수, 캐시 |
| 일부 노드만 느림 | 키 분포, 라우팅, 노드별 자원 |

## 변경 전후

처리량 개선은 성공 행 수와 실패 행 수가 검증된 상태에서 판단합니다. 입력 시작부터 서버
반영까지의 지연을 함께 측정하고, 변경이 조회 성능과 복구 시간에 미치는 영향도 확인합니다.
