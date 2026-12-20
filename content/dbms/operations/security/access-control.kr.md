---
type: dbms
title: "원격 연결과 리스너 주소 관리"
weight: 50
toc: true
description: "클라이언트가 DB에 들어오는 경로와 DB가 외부 파일을 읽는 경로를 구분합니다."
aliases:
  - /dbms/security-access-control/access-control/
  - /dbms-9.0/security-access-control/access-control/
---

{{< dbms_since >}}

| 연결 방향 | 예시 | 확인할 설정 |
|---|---|---|
| 클라이언트 → DB 서버 | 현장 대시보드와 수집기 접속 | `BIND_IP_ADDRESS`, `GRANT_REMOTE_ACCESS`, 네트워크 허용 범위 |
| DB 서버 → 외부 파일 | 원격 Parquet 조회 | [READ ON ENDPOINT](/kr/dbms/operations/security/privileges/#dfq-파일-읽기) |
| DB 사용자 → STAGE | 공유 위치에서 읽기·쓰기 | [READ · WRITE ON STAGE](/kr/dbms/files/stage/privileges/) |
| DB 서버 → 결과 저장소 | HTTPS로 결과 전송 | [COPY ON ENDPOINT](/kr/dbms/operations/security/privileges/#grant-copy--revoke-copy) |

서버에 연결할 수 있는 관리 경로에서 현재 값을 확인합니다.

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS');
```

리스너 설정은 서버가 시작할 때 적용됩니다. 운영 중인 리스너가 자동으로 다시 바인드된다고
가정하지 말고 `machbase.conf`를 변경한 뒤 승인된 재시작 절차를 수행하십시오.

<a id="remote-access-configuration"></a>

## 원격 접속 설정

`GRANT_REMOTE_ACCESS`는 원격 클라이언트가 Machbase에 연결할 수 있는지 제어합니다.
Machbase 서버가 외부 파일에 접속할 때는 [DFQ ENDPOINT 권한](/kr/dbms/operations/security/privileges/#dfq-파일-읽기)을
적용합니다.

아래 두 줄은 서로 다른 구성의 예입니다. 운영 목적에 맞는 **한 값만** 설정합니다.

```ini
# 원격 접속 허용
GRANT_REMOTE_ACCESS = 1

# 원격 접속 차단
GRANT_REMOTE_ACCESS = 0
```

값을 바꾸기 전에 다음을 확인합니다.

1. 애플리케이션, 모니터링, 백업 클라이언트의 접속 위치
2. 로컬 관리 접속을 유지할 방법
3. 재시작 후 원격과 비상 접속을 모두 시험할 점검 순서

`GRANT_REMOTE_ACCESS=1`만으로 모든 원격 주소를 허용하지 않도록 방화벽 허용 목록을 함께
구성하십시오.

<a id="network-exposure-bind-ip-address"></a>

## BIND_IP_ADDRESS와 네트워크 노출 제어

`BIND_IP_ADDRESS`는 서버가 클라이언트 연결을 받을 로컬 IPv4 주소입니다.
클라이언트의 IP 주소를 넣는 곳이 아닙니다. 아래 세 예 중 실제 설치 호스트와 맞는 주소 하나를
사용합니다. 서버에서만 접속한다면 루프백 주소로 범위를 제한할 수 있습니다.

```ini
# 모든 IPv4 인터페이스
BIND_IP_ADDRESS = 0.0.0.0

# 로컬 IPv4 인터페이스
BIND_IP_ADDRESS = 127.0.0.1

# 지정한 내부 IPv4 인터페이스
BIND_IP_ADDRESS = 10.0.0.5
```

서버에 존재하지 않는 주소를 지정하면 시작에 실패할 수 있습니다. 설정 변경 전 현재 인터페이스
주소를 확인하고, 재시작 후 실제 수신 주소와 포트를 운영체제 도구로 검증하십시오.

`0.0.0.0`이 필요하면 방화벽이나 보안 그룹에서 허용할 소스 주소와 포트를 제한합니다. 구체적인
허용 범위는 배포 운영체제와 네트워크 정책을 따릅니다.

## 적용 후 확인

1. 재시작 후 예상한 서버 인터페이스와 포트에서 리스너가 동작하는지 확인합니다.
2. 허용한 앱의 새 연결로 로그인한 후 필요한 테이블 조회가 되는지 확인합니다.
3. 접속 제어 정책상 제외한 경로가 차단되는지 분리된 검증 환경에서 확인합니다.
4. 장애가 계속되면 [서버·연결·인증 오류 구분](/kr/dbms/troubleshooting/server-connection/)을 따릅니다.
