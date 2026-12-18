---
type: dbms-v2
toc: true
title: Express 경고와 SELECT 차단 구분
weight: 240
description: 현장 PC의 DB 용량이 64 GiB를 넘었습니다. 사용자가 정상적으로 조회할 수 있는지 확인합니다.
nextstep: cookbook/check-restore
---

{{< dbms_since "v9.0.0" >}} Standard

## 입력과 실행 조건

[기본 Express](/kr/dbms-v2/operations/license/)에 연결해 조회가 가능한 동안 상태를 읽습니다.
예시를 재현하기 위해 운영 서버를 채우지 마세요. 아래 계산기로 경계를 살펴볼 수 있습니다.

## 실행 SQL

[이 예제의 SQL](/assets/dbms-v2/cookbook/storage-limit.sql)

```sql
SELECT TYPE, VIOLATE_STATUS, VIOLATE_MSG FROM V$LICENSE_INFO;
```

## 결과 해석

조회가 가능할 때의 예입니다. `TYPE`이 `EXPRESS`이고 `VIOLATE_STATUS`가 0이어도
`VIOLATE_MSG`가 `Valid : DBS storage (65.10/64.00 GiB), limit 80.00 GiB`라면
기본 용량 64 GiB를 넘어 65.10 GiB를 사용 중입니다. 조회는 가능하지만 공간 확보가 필요합니다.

아래 표는 사용량별 판정 기준입니다. 64 GiB부터 80 GiB까지 양 끝을 포함해 Neo 경고 대상입니다.

| 기본 Express의 점검 예시 | 경고와 판정 | 새 SELECT |
|---|---|---|
| 49 GiB | MM-WARN | 허용 |
| 65 GiB | MM-WARN, Neo 경고 대상 | 허용 |
| 정확히 80 GiB | MM-WARN, Neo 경고 대상 | 허용 |
| 80 GiB + 1바이트 | SELECT=blocked | SYS 포함 차단 |

조회가 차단되면 `V$LICENSE_INFO`도 읽을 수 없습니다. 오류 3038이 발생하면 서버 로그의 최근 성공 점검 기록부터 확인합니다.

{{< v2-lab "license" "용량 경계에서 차단 조건 확인" "" >}}

## 내 데이터에 적용할 때

점검이 성공해 한도 이하가 확인되면 기존 연결에서도 다시 조회됩니다. 측정 실패 시 직전 판정이 유지됩니다. 운영체제에서 DBS 내부 파일을 직접 지우지 마세요.

[로그 확인과 안전한 공간 확보](/kr/dbms-v2/troubleshooting/express-3038/)
