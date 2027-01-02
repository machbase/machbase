---
type: dbms
title: 보안과 권한
weight: 40
toc: true
description: "누가 어떤 연결로 어느 데이터까지 읽고 쓸 수 있는지 업무별로 확인합니다. 새 계정의 기본 권한과 파일 접근 권한도 따로 점검합니다."
aliases:
  - /dbms/security-access-control/
  - /dbms-9.0/security-access-control/
---

{{< dbms_since >}}

**인증**(Authentication)은 접속을 요청한 사용자가 누구인지 확인하는 과정입니다. **권한
부여**(Authorization)는 그 사용자가 어떤 대상에서 어떤 작업을 할 수 있는지 정합니다. 로그인에 성공한 수집
계정이라도 측정값을 입력하는 권한과 다른 팀의 기록을 조회하는 권한은 각각 확인해야 합니다.

[신규 수집 계정](/kr/dbms/operations/security/account/) · [접속 장애](/kr/dbms/troubleshooting/server-connection/) · [CSV 파일 권한](/kr/dbms/operations/security/privileges/#load-permissions)

<a id="이-장의-구성"></a>

## 작업 선택

{{< dbms-cards >}}
operations/security/security-model|역할별 계정 분리|조회, 수집, 배포, 백업에 필요한 권한 결정
operations/security/account|계정과 만료 관리|사용자 생성과 삭제, 비밀번호 정책, 활성 세션 처리
operations/security/privileges|GRANT와 REVOKE|대상 DB, 테이블, 디렉터리와 원격 주소별 허용 범위 확인
operations/security/authentication-auth-key|AUTH KEY 등록과 교체|공개키 등록, 새 연결 검증, 이전 키 폐기
operations/security/access-control|원격 접속 제어|허용한 네트워크에서 접속할 수 있는지 확인
operations/security/checklist-configuration|배포·정기 감사|실제 계정의 권한과 변경 후 검증 기록 대조
{{< /dbms-cards >}}

<a id="보안의-4대-영역"></a>

## 같은 데이터라도 작업별 권한이 다릅니다

{{< dbms-path "접속에서 작업까지" "허용한 접속 경로" "계정 인증" "대상 DB 연결" "객체와 파일 권한" >}}

설비 대시보드가 로그인에는 성공하지만 테이블을 읽지 못한다면 서버의 수신 주소를 바꾸기 전에
대상 DB와 객체 권한을 확인합니다. 반대로 TCP 연결 자체가 되지 않을 때는 테이블 권한을
추가해도 해결되지 않습니다.

| 작업 | 접속 후 확인할 내용 |
|---|---|
| 생산 현황판에서 센서 이력 조회 | 대상 DB의 `CONNECT`와 해당 테이블의 `SELECT` |
| 수집 앱으로 행 입력 | 해당 테이블에 필요한 `INSERT`와 입력 경로의 타입 지원 |
| CSV 검증과 적재 | [서버의 파일 읽기와 대상 INSERT 권한](/kr/dbms/operations/security/privileges/#load-permissions) |
| 공유한 위치에서 파일 읽기와 쓰기 | [소유자와 READ·WRITE 권한](/kr/dbms/operations/security/privileges/#stage-access) |
| 직접 경로로 보고서 내보내기 | [조회 대상의 SELECT와 출력 위치의 COPY 권한](/kr/dbms/operations/security/privileges/#grant-copy--revoke-copy) |
| 읽기 전용 백업 검증 | [마운트 관리와 백업 조회 권한](/kr/dbms/operations/security/privileges/#database-privileges-mount) |

계정과 접속 범위를 바꾼 뒤에는 운영 앱과 같은 권한의 계정으로 필요한 작업이 성공하고
허용하지 않은 작업은 거부되는지 별도 환경에서 확인합니다.
[서버 기동·연결 실패](/kr/dbms/troubleshooting/server-connection/)에서 단계별로 점검하세요.
