---
type: dbms
title: "배포 전·정기 감사 체크리스트"
weight: 60
toc: true
description: "권한 목록과 실제 접속 결과를 함께 남겨 승인된 계정이 필요한 작업만 수행하는지 확인합니다."
aliases:
  - /dbms/security-access-control/checklist-configuration/
  - /dbms-9.0/security-access-control/checklist-configuration/
---

{{< dbms_since >}}

새 수집 서버를 투입하거나 기존 장비를 교체할 때는 누가 어느 DB의 어느 테이블과 파일을
사용해야 하는지 기록합니다. 이전 장비의 계정·세션·디렉터리 권한도 함께 정리합니다.

| 검증할 역할 | 허용되어야 하는 작업 | 별도로 확인할 제한 |
|---|---|---|
| 대시보드 | 승인된 센서의 이력 조회 | 불필요한 쓰기·DDL 권한 |
| 파일 수집기 | 허용한 경로 읽기와 대상에 입력 | 허용 범위 밖 파일 및 내보내기 권한 |
| 운영 담당자 | 배정된 백업 및 점검 작업 | 다른 논리 DB에 대한 권한 |

검증은 실제로 데이터를 변경해도 되는 별도 시험 환경에서 진행합니다. 실제 운영 점검에서는
변경이 필요한 작업과 읽기 전용 확인 단계를 먼저 구분하세요.

## 계정과 인증

- 설치 직후 `SYS`의 초기 비밀번호를 조직의 비밀 관리 절차에 따라 변경합니다.
- 애플리케이션별 전용 계정을 만들고 `SYS`를 일반 접속에 사용하지 않습니다.
- 비밀번호를 소스 코드, 문서, 명령 이력에 저장하지 않습니다.
- 사용하지 않는 계정과 만료 예정 계정을 검토합니다.
- AUTH KEY를 사용하면 개인키의 보관 위치, 교체, 폐기 담당자를 지정합니다.

```sql
SELECT USER_ID, NAME, PWD_POLICY_LEVEL, VALID_BEFORE
  FROM M$SYS_USERS
 ORDER BY USER_ID;

SELECT USER_NAME, KEY_ID, KEY_ALGO, KEY_PARAM, ACTIVATED, VALID_BEFORE
  FROM V$USER_AUTH_KEYS
 ORDER BY USER_NAME, KEY_ID;
```

## 권한

- 각 논리 데이터베이스에 필요한 `CONNECT` 권한만 부여합니다.
- 읽기 계정의 쓰기, DDL, 백업 권한을 점검합니다. 신규 계정의 `MACHBASEDB` 기본
  `CREATE`, `DROP`은 필요에 따라 `REVOKE DDL`로 회수합니다.
- DFQ는 전용 디렉터리 또는 필요한 원격 주소와 실제 인증 출처만 허용합니다.
  VIEW는 소유자가 아닌 실행 계정으로 읽기와 회수를 확인합니다.
- 임시 권한의 만료와 회수 책임자를 기록합니다.
- [파일 적재와 반출](/kr/dbms/operations/security/privileges/#load-permissions)의 READ·INSERT·COPY를 구분합니다.
- 사용자나 테이블을 다시 만든 뒤 권한을 재검증합니다.

```sql
SELECT DB_NAME, USER_NAME, OWNER_NAME, TABLE_NAME, PRIV
  FROM M$SYS_USER_ACCESS
 ORDER BY USER_NAME, DB_NAME, OWNER_NAME, TABLE_NAME;
```

`PRIV`는 비트 마스크입니다. 숫자를 권한명처럼 표시하는 자체 도구는 사용 중인 배포 버전의
정의와 대조해 검증하십시오. 파일 권한의 유효 여부는 대상 계정에서 실제로 확인합니다. 권한 부여와 회수 절차는 [권한 관리](/kr/dbms/operations/security/privileges/)를 참고하십시오.

## 네트워크 접속

- 원격 접속이 필요한지 먼저 결정합니다.
- `BIND_IP_ADDRESS`를 필요한 IPv4 인터페이스로 제한합니다.
- 방화벽 또는 보안 그룹의 소스 주소 허용 목록을 검토합니다.
- 설정 변경은 재시작과 접속 검증을 포함한 유지보수 절차로 수행합니다.

```sql
SELECT NAME, VALUE
  FROM V$PROPERTY
 WHERE NAME IN ('GRANT_REMOTE_ACCESS', 'BIND_IP_ADDRESS');
```

## 변경 후 증거

보안 변경 후에는 다음 결과를 변경 기록에 남깁니다.

1. 사용자와 만료일 조회 결과
2. 대상 사용자와 데이터베이스 및 테이블 권한 조회 결과
3. 허용한 주소에서의 정상 접속과 허용하지 않은 주소에서의 차단 결과
4. AUTH KEY를 변경했다면 새 키 접속 성공과 이전 키 차단 결과
5. DFQ를 사용한다면 허용할 READ와 회수 후 차단을 실행 계정으로 확인한 결과
6. 기존 연결 풀에서 남아 있던 진단과 민감한 입력값의 [초기화](/kr/dbms/sql/syntax/system-session-alter-syntax/#insert-preview) 여부

운영 중인 공유 서버에서 `SYS` 비밀번호, 리스너, 방화벽을 시험 목적으로 변경하지 마십시오.
별도 검증 환경에서 복구 경로까지 확인한 뒤 운영 변경을 승인합니다.
