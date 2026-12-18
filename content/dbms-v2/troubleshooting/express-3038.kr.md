---
type: dbms-v2
toc: true
title: 오류 3038 · DBS 용량 초과로 조회가 막힐 때
weight: 2
description: 먼저 오류 메시지에 DBS storage가 있는지 확인합니다. 3038은 다른 라이선스 위반에도 쓰입니다.
nextstep: operations/license
---

## 1. 조회가 가능한지 확인

| 증상 | 다음 조치 |
|---|---|
| SELECT가 실행됨 | [라이선스와 용량](/kr/dbms-v2/operations/license/)에서 마지막 성공 점검 결과를 확인합니다. |
| SYS도 SELECT 실행 불가 | 아래 서버 로그에서 조회 판정을 확인합니다. 차단 중에는 라이선스 뷰도 조회할 수 없습니다. |
| 서버 자체에 연결할 수 없음 | [서버 기동과 인증](/kr/dbms-v2/troubleshooting/server-connection/)부터 확인합니다. |

## 2. 마지막 성공 점검 찾기

9.0 Standard의 Express를 기준으로 합니다. Linux 기본 trace 경로라면 서버에서 다음을 실행하세요.

```bash
grep -E 'DBS storage|Failed to measure Express' "$MACHBASE_HOME/trc/machbase.trc" | tail -n 5
```

```text
[MM-WARN] EXPRESS DBS storage used>80.00 GiB, base=64.00 GiB, warning=48.00 GiB, limit=80.00 GiB, SELECT=blocked
```

- `used>80.00 GiB`는 한도를 넘었다는 뜻입니다. 초과를 확인한 순간 탐색을 멈추므로 정확한 총량은 알 수 없습니다.
- `MM-WARN`은 경고입니다. 조회 제한 여부는 `SELECT` 뒤의 값으로 구별하세요.
- `Failed to measure Express`가 마지막이면 직전 성공 로그를 추가로 찾습니다. 측정 실패 시 직전 판정을 유지합니다.

## 3. 사용량이 작아 보이는 이유

예를 들어 테이블·인덱스·DW·KV 네 항목의 합계가 59.63 GiB이고,
현장에서 보고한 DBS 전체 크기가 106 GB라고 가정합니다.
기본 Express 제한은 80 GiB로 약 85.9 GB입니다. 네 항목만 보면 한도 아래지만
DBS의 전체 논리 크기는 한도를 넘을 수 있습니다.
`DBS_PATH`에 있는 파일 중 `transaction.store` 등 합계에서 빠진 항목을 확인하세요.
측정 시점과 단위가 다른 두 수치의 차액을 특정 파일의 크기로 단정할 수 없습니다.

## 4. 안전하게 공간을 확보하고 조회 재개

{{< v2-path "복구 순서" "유입량 조절" "백업 확인" "DB에서 정리" "점검 성공" "다시 조회" >}}

1. 차단 중에도 쓰기는 가능합니다. 필요하면 수집량을 조절하세요.
2. 보관해야 하는 기간과 백업 상태를 먼저 확인합니다. [보존 정책](/kr/dbms-v2/operations/admin/policy-data-retention/)과 테이블별 삭제 절차를 사용합니다.
3. 다음 점검에서 `SELECT=allowed`가 기록되는지 확인합니다. 삭제한 행 수만으로 실제 파일 크기 감소량을 예측할 수 없습니다.
4. 기존 연결에서 `V$LICENSE_INFO`를 다시 조회합니다. 용량이 한도 이하면 별도 재시작이나 재접속은 필요하지 않습니다.

> **운영체제에서 DBS 내부 파일을 직접 지우지 마세요.** 다른 경로만 정리해도 DBS 사용량은 줄지 않습니다.

## 5. 계속 차단될 때 기술지원에 전달할 정보

- 서버 빌드와 라이선스 종류, 적용한 기준 용량, 실제 DBS 경로
- 오류 발생 시각과 마지막 성공 점검 시각, `used`·`base`·`limit`·`SELECT`가 보이는 로그
- 데이터 정리 시각, 이후의 측정 실패 메시지, 재시도 시각과 결과

이전 빌드에는 점검 간격이 약 1시간인 경우가 있습니다. 해당 빌드의 로그 형식과 SYS 제한 적용 여부도 확인하세요.
원본을 모두 유지해야 한다면 관리 담당자와 라이선스 용량 조정을 검토합니다.
비밀번호나 라이선스 파일 원문은 진단 기록에서 제외합니다.
