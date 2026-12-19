---
title: "수집 상태 점검과 운영 준비"
type: docs
weight: 500
linkTitle: "운영과 관리"
toc: true
---

수집이 멈춘 것처럼 보이면 마지막 행과 시각 단위를 확인하고, 아래 예제의 예상 건수와 비교해 입력 누락과 화면 설정 문제를 구분하세요.

{{< sector-links "verify" >}}

## 데이터가 멈췄을 때 {#triage}

전체 서버의 상태와 특정 센서의 수집 상태를 따로 확인하세요.
[펌프 테이블](/kr/neo/storage/)에 다음 SQL을 실행하면 태그별 최초·최종 측정 시각과 건수를 볼 수 있습니다.

```sql
SELECT NAME, COUNT(*) AS N, MIN(TIME) AS FIRST_AT, MAX(TIME) AS LAST_AT
FROM EDGE_PUMP GROUP BY NAME ORDER BY NAME;
```

`PUMP_07`은 8건, 최초와 최종 시각의 차이는 7초입니다. 이 실습은 고정 자료이므로 시간이 더 진행하지 않습니다.
운영 센서는 예상 수집 주기와 마지막 **측정** 시각을 비교하고, 장비 시계가 틀렸거나 과거 자료를 재전송한 경우도 구분하세요.

| 증상 | 확인 순서 |
|---|---|
| 서버에 접속할 수 없음 | [실행 상태](/kr/neo/getting-started/start-stop/) → [바인드 주소와 포트](/kr/neo/operations/address-ports/) |
| 연결되지만 입력 실패 | [토큰과 인증서](/kr/neo/security/) → [HTTP 필드 순서](/kr/neo/api-http/write/#json) 또는 [MQTT 토픽](/kr/neo/api-mqtt/write/) |
| 행은 늘지만 차트가 비어 있음 | [시간 단위](/kr/neo/options/timeformat/) → [시간대](/kr/neo/options/tz/) → 패널의 시간 범위 |
| 점검 기록만 멈춤 | [타이머](/kr/neo/timer/) 상태 → TQL 경로 → 대상 LOG 테이블 |
| 서버 전체 문제 | [서버 메트릭](/kr/neo/operations/metrics/) → [DBMS 진단](/kr/dbms/operations/admin/diagnosis-observability/) |

## 운영 전 준비 {#prepare}

설정 파일과 TQL·JSH·대시보드 파일의 위치를 기록하고 별도로 보관합니다.
DB 데이터는 [백업·복원 절차](/kr/dbms/operations/admin/backup-restore-mount/)를 확인하고,
복구 연습용 환경에서 행 수와 최근 측정 시각을 대조하세요.
[Linux 서비스](/kr/neo/operations/service-linux/)와 [Windows 서비스](/kr/neo/operations/service-windows/)의 실행 계정 및 파일 접근 권한도 확인합니다.

### 이 장에서 안내하는 내용

{{< children_toc />}}
