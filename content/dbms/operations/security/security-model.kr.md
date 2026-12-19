---
type: dbms
title: "업무 역할별 계정과 최소 권한"
weight: 10
toc: true
description: "대시보드 조회, 설비 데이터 입력, 테이블 배포를 서로 다른 역할로 나누고 각 연결에서 필요한 권한을 확인합니다."
aliases:
  - /dbms/security-access-control/security-model/
  - /dbms-9.0/security-access-control/security-model/
---

{{< dbms_since >}}

| 연결 주체 | 필요한 동작 | 별도 관리할 동작 |
|---|---|---|
| 대시보드 | 허용된 테이블 조회 | 데이터 변경과 객체 생성 |
| 설비 수집기 | 대상에 데이터 추가, 필요할 때만 결과 대조 | 테이블 구조 변경 |
| 배포 도구 | 지정한 DB의 객체 생성·삭제 | 운영 조회 및 데이터 입력 |
| 백업 담당자 | 지정 범위 백업 | 계정 관리, 업무 데이터 수정 |

해당 역할에 실제로 필요한 명령부터 정하세요. 신규 사용자가 `MACHBASEDB`에서 기본으로 갖는
생성·삭제 권한도 [권한 관리](/kr/dbms/operations/security/privileges/#privileges-grant-exclude)에서 확인합니다.

## Machbase 보안 구조

{{< dbms-path "연결 단계" "접속 제어" "사용자 인증" "DB 선택" "작업 권한 확인" >}}

1. `BIND_IP_ADDRESS`와 `GRANT_REMOTE_ACCESS`에 따라 접속할 수 있는 네트워크 범위가 정해집니다.
2. 연결에서 선택한 비밀번호 또는 AUTH KEY 인증으로 사용자를 확인합니다.
3. 현재 DB와 테이블 및 파일 원본에 대해 실행 계정의 권한을 확인합니다.

같은 사용자도 접속한 DB가 다르면 실행 결과가 달라질 수 있습니다.

## 기본 계정 SYS

초기 관리자 `SYS`는 계정 생성과 권한 관리에 사용합니다. 에디션·라이선스에 따른
제품 제약은 SYS에게도 적용될 수 있습니다. 예를 들어 Express의 DBS 초과로 인한
[조회 차단](/kr/dbms/troubleshooting/express-3038/)은 관리자 로그인으로 해제되지 않습니다.

| 항목 | 내용 |
|------|------|
| 계정명 | `SYS` |
| 기본 비밀번호 | `MANAGER` |
| 권한 | 모든 권한 보유 (슈퍼유저) |
| 삭제 가능 여부 | 불가 |

> 설치 직후 초기 비밀번호를 변경합니다. 아래 새 비밀번호 자리는 운영 환경의
> 비밀 관리 절차에 따라 교체하고, 변경 뒤 새 세션의 접속을 확인합니다.
>
> ```sql
> ALTER USER SYS IDENTIFIED BY '새_비밀번호';
> ```

<a id="상세-정본"></a>

## 관련 문서

- 사용자 생명 주기와 비밀번호 정책: [계정 관리](/kr/dbms/operations/security/account/)
- 데이터베이스, 테이블, DFQ 권한과 GRANT/REVOKE: [권한 관리](/kr/dbms/operations/security/privileges/)
- 공개키 등록과 롤오버: [AUTH KEY 인증](/kr/dbms/operations/security/authentication-auth-key/)
- 원격 접속과 listener: [접속 제어](/kr/dbms/operations/security/access-control/)

다음 예제는 SYS 소유의 `sensor_log`와 논리 DB `factory_a`가 준비된 Standard 실습 환경을
가정합니다. 동일 이름의 기존 계정이 없는지 확인하고 **예시 비밀번호를 교체**한 후 사용합니다.
각 역할의 구문을 독립적으로 실행하고 새 연결에서 허용 범위를 점검하세요.

## 최소 권한 원칙

운영 환경에서는 다음 원칙을 적용하십시오.

- **SYS는 관리 작업 전용**: 일상적인 데이터 조회나 입력에는 SYS 계정을 사용하지 않습니다.
- **용도별 계정 분리**: 읽기 전용 계정, 데이터 입력 계정, 배포(DDL) 계정, 백업 계정을 분리합니다.
- **테이블 단위 권한 제한**: 계정이 접근해야 하는 테이블에만 필요한 DML 권한을 부여합니다.
- **DFQ 원본 범위 제한**: 필요한 서버 디렉터리 또는 원격 엔드포인트와 인증 출처만
  [부여합니다](/kr/dbms/operations/security/privileges/#dfq-파일-읽기).
- **정기 점검**: 불필요한 계정을 제거하고 권한이 과도하게 부여된 계정을 확인합니다.

```sql
-- 읽기 전용 계정
CREATE USER reader IDENTIFIED BY 'Reader#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM reader;
GRANT SELECT ON sys.sensor_log TO reader;

-- 입력한 데이터를 다시 읽어 확인하는 수집 계정
CREATE USER writer IDENTIFIED BY 'Writer#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM writer;
GRANT SELECT, INSERT ON sys.sensor_log TO writer;

-- DDL 전용 계정 (테이블 생성/삭제)
CREATE USER deploy IDENTIFIED BY 'Deploy#Strong123';
REVOKE DDL ON DATABASE MACHBASEDB FROM deploy;
GRANT CONNECT ON DATABASE factory_a TO deploy;
GRANT DDL ON DATABASE factory_a TO deploy;
```

위 `writer`는 직접 입력 결과를 조회하기 위해 `SELECT`도 받습니다. 조회가 필요 없다면
최소 범위의 `INSERT`만 부여합니다. `deploy`의 `DDL`은 CREATE와 DROP을 묶은 권한입니다.
이미 있는 객체를 변경하려면 별도의 `ALTER` 권한이 필요한지 확인하세요.
