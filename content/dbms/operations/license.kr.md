---
type: dbms
toc: true
title: Express 라이선스와 저장소 사용량
weight: 20
description: 기본 Express의 기준 용량은 64 GiB이며 새 SELECT 제한은 80 GiB를 초과한 뒤 적용됩니다.
nextstep: troubleshooting/express-3038
---

> 이미 오류 3038로 조회가 막혔다면 [서버 로그로 차단 원인 확인](/kr/dbms/troubleshooting/express-3038/)부터 진행하세요.
> 이 페이지는 9.0 Standard의 Express 정책을 기준으로 합니다. 이전 설치본은 검사 간격과 SYS 권한, 로그 표기가 다를 수 있습니다.

## 어떤 라이선스로 시작했나요?

Standard 엔진은 `conf/license.dat`가 없으면 기본 Express로 시작합니다.
기본 Express의 `PROCESS_MAX_SIZE`는 4 GiB이고 `CPU_COUNT`는 1입니다.
EXPRESS-UP의 용량과 자원 설정은 발급 조건에 따라 달라집니다.
`machbase.conf`의 값을 바꾸는 것만으로 라이선스의 기준 용량을 올릴 수 없습니다.

기본 Express에서도 [`TX_TABLE_BUFFER_SIZE`](/kr/dbms/reference/configuration/configuration/#tx-table-buffer-size)로 TRANSACTION 공유 버퍼 크기(기본 128 MiB)를 변경할 수 있습니다.
유휴 읽기 세션 풀의 한도(`TX_TABLE_SESSION_POOL_MAX_MEMORY_SIZE`)는 64 MiB로 고정됩니다.

조회가 가능한 상태에서 다음 SQL을 실행하세요.

```sql
SELECT TYPE, VIOLATE_STATUS, VIOLATE_MSG
FROM V$LICENSE_INFO;
```

출력 예시입니다.

```text
EXPRESS   0   Valid : DBS storage (32.00/64.00 GiB), limit 80.00 GiB
```

| 읽을 값 | 의미 | 예시 |
|---|---|---:|
| 괄호 안의 첫 값 | 마지막 성공 점검의 DBS 사용량 | 32 GiB |
| 괄호 안의 두 번째 값 | 라이선스 기준 용량 | 64 GiB |
| limit | 이 값보다 클 때 새 SELECT 제한 | 80 GiB |

## 경고와 제한의 차이 {#thresholds}

{{< dbms-lab "license" "용량별 조회 가능 여부" >}}

기준을 64 GiB로 두고 사용량을 80 GiB로 바꿉니다. 경계 확인에서 **1바이트 추가**를 선택해 보세요.
실제 판정은 바이트 단위입니다. 반올림된 화면 표시가 같아도 허용 여부는 달라집니다.

| 기준 용량의 비율 | 기본 Express | EXPRESS-UP 기준 100 GiB 예시 | 성공한 점검 직후 |
|---|---|---|---|
| 75% 미만 | 48 GiB 미만 | 75 GiB 미만 | MM-INFO, 조회 허용 |
| 75% 이상 100% 미만 | 48 이상 64 GiB 미만 | 75 이상 100 GiB 미만 | 매번 MM-WARN, 조회 허용 |
| 100% 이상 125% 이하 | 64 이상 80 GiB 이하 | 100 이상 125 GiB 이하 | 로그 경고와 Neo 경고 대상, 조회 허용 |
| 125% 초과 | 80 GiB 초과 | 125 GiB 초과 | SYS 포함 모든 사용자의 새 SELECT 차단, 쓰기 허용 |

## 사용량은 어떻게 결정되나요?

기동할 때 한 번, 이후 약 5분마다 `DBS_PATH` 아래의 일반 파일을 하위 디렉터리까지 찾아
**논리 크기**를 합산합니다. 심볼릭 링크는 건너뜁니다. 1 GiB는 1,073,741,824바이트입니다.

테이블·인덱스·DW 파일·KV 테이블 파일만 합산한 `V$STORAGE` 조회에는
`transaction.store` 아래의 다른 파일이 빠질 수 있습니다. 운영체제가 표시하는 디스크 할당량도
논리 크기와 다를 수 있습니다. 감시할 때는 마지막 판정 시각과 `SELECT=allowed` 또는 `SELECT=blocked`를 함께 기록하세요.

| 상황 | 판정 |
|---|---|
| 10:00 점검에서 한도 초과 | 새 SELECT 차단 |
| 10:02 보존 정책으로 저장량 감소 | 다음 성공 점검 전까지 직전 판정 유지 |
| 10:05경 측정 실패 | 마지막 성공 판정인 차단 상태 유지 |
| 이후 성공 점검에서 한도 이하 | 같은 연결에서 조회 재개 |

시간은 설명용입니다. 재로그인이나 SQL 실행은 즉시 재측정을 유발하지 않습니다.
용량 초과 해제와 에디션 변경은 다른 작업입니다. 라이선스를 교체했다면
[라이선스 설치와 적용](/kr/dbms/operations/admin/server-database/) 절차를 따르세요.
