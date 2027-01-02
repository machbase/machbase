---
type: dbms
title: "서버 시작·종료와 라이선스 확인"
weight: 10
toc: true
description: "서비스를 잠시 중지할 때는 서버 프로세스만 제어합니다. 물리 DB를 생성하거나 삭제하는 작업은 데이터의 보존 여부까지 바꿉니다."
aliases:
  - /dbms/operations-configuration-recovery/server-database/
  - /dbms-9.0/operations-configuration-recovery/server-database/
---

[백업 실습](/kr/dbms/backup/first/) · [범위 선택](/kr/dbms/backup/scope/) · [자동 정책](/kr/dbms/backup/policy/)

{{< dbms_since >}}

| 하려는 일 | 사용할 기능 | 주의할 점 |
|---|---|---|
| 현재 서버 응답 확인 | `machadmin -e` | 상태와 실제 클라이언트 접속을 각각 확인 |
| 서비스 시작 또는 중지 | `machadmin -u`, `machadmin -s` | 기존 DB의 시작·종료에 사용 |
| 새 물리 DB 생성 | `machadmin -c` | 빈 설치에서 처음 만드는 경우 |
| 논리 DB 분리 | [CREATE DATABASE](/kr/dbms/operations/admin/multi-database/) | 8.7.0 이상 Standard에서 현재 인스턴스 안에 생성 |
| 물리 복원 | [machadmin -r](/kr/dbms/operations/admin/backup-restore-mount/#offline-restore) | 서버가 중지되고 물리 DB가 없는 별도 복원 홈에서 실행 |

<a id="주요-option-확인"></a>

## 주요 옵션 확인

```bash
"$MACHBASE_HOME/bin/machadmin" -h
```

설치된 릴리스의 도움말을 기준으로 옵션과 영향을 확인합니다.

<a id="start-server"></a>

<a id="server-시작과-종료"></a>

## 서버 시작과 종료

상태 확인은 안전하게 실행할 수 있습니다.

```bash
"$MACHBASE_HOME/bin/machadmin" -e
```

상태 출력에서 PID를 확인합니다. 연결에 실패하면 다시 기동하기 전에
[서버 기동과 연결 실패](/kr/dbms/troubleshooting/server-connection/)부터 확인합니다.
서비스 관리자와 명령줄에서 중복으로 프로세스를 제어하지 마세요.

| 시점 | 수행 작업 | 정상 판단 |
|---|---|---|
| 시작 전 | 대상 홈, DB 경로, 사용 중인 포트와 현재 상태 대조 | 다른 인스턴스와 경로가 겹치지 않음 |
| 시작 후 | 설치 계정과 앱에서 같은 인스턴스에 접속 | 대상 DB와 기본 조회 결과가 예상과 일치 |
| 종료 전 | 새 입력을 중지하고 세션, 버퍼, 트랜잭션 상태 확인 | 처리 중인 변경의 확정·취소 여부와 마지막 성공 순번 확보 |
| 종료 후 | 관리 도구 상태와 종료 로그 대조 | 정상 종료 기록 확인, 대상 프로세스 종료 |

다음 사항도 함께 확인합니다.

- 시작 전 설정, 라이선스, 데이터 경로, 여유 공간을 확인합니다.
- 기본 포트는 5656입니다. 포트를 바꿨다면 앱과 관리 도구 모두 실제 설정값으로 확인합니다.
- 정상 종료 전 새 연결, 입력을 차단하고 진행 중 트랜잭션, 백업, Appender를
  확인합니다.
- 강제 종료는 정상 종료가 반복 실패하고 복구 영향을 판단한 경우에만 사용합니다.
- 복구 모드를 임의로 강제하지 말고 오류와 공식 복구 절차를 확인합니다.

명령 출력 예시는 릴리스마다 달라질 수 있으므로 성공 문구 전체를 자동화 조건으로
사용하지 않습니다. 프로세스 종료 코드와 실제 연결을 함께 확인합니다.

<a id="create-delete-database"></a>

<a id="physical-instance-database"></a>

## 물리 인스턴스 데이터베이스

`machadmin -c`와 `machadmin -d`는 `DBS_PATH`의 물리 인스턴스 데이터를 생성하거나 삭제합니다.
논리 데이터베이스 작업은 [다중 데이터베이스](/kr/dbms/operations/admin/multi-database/)의 SQL을 사용합니다.

물리 데이터베이스 삭제와 초기화는 인스턴스 전체 데이터를 잃을 수 있는 파괴적 작업입니다.
서버 시작 오류를 해결하려고 데이터베이스를 삭제한 뒤 다시 만드는 절차를 사용하지 마십시오.
먼저 오류를 진단하고 기존 데이터를 보존한 상태에서 복구 방법을 선택합니다.

실행 전에 다음을 점검합니다.

1. 대상 `MACHBASE_HOME`과 `DBS_PATH`의 절대 경로
2. 서비스와 프로세스가 완전히 종료됐는지
3. 최신 백업과 격리 복원 검증
4. 보존해야 할 설정, 라이선스, 로그
5. 롤백 가능 여부와 예상 복구 시간
6. 인스턴스와 경로를 변경 기록과 다시 대조했는지. 운영 환경에서는 다른 담당자와 교차 확인하는 것을 권장합니다.

데이터 디렉터리 내부 파일과 메타데이터를 수동으로 만들거나 옮기거나 삭제하지 마십시오.

<a id="license"></a>

<a id="license-설치와-확인"></a>

## 라이선스 설치와 확인

라이선스 파일은 비밀정보로 취급하고 내용이나 실제 키를 문서, 지원 요청, 로그에 복사하지
않습니다.

| 상태 | 방법 |
|------|------|
| 서버 종료 상태의 설치 | 설치본의 [machadmin 라이선스 옵션](/kr/dbms/reference/command-line-tools/machadmin/#라이선스-관리) |
| 서버 실행 중 설치 | `ALTER SYSTEM INSTALL LICENSE` |
| 적용 확인 | `machadmin` 라이선스 정보와 `V$LICENSE_INFO` |

[Express 저장소 초과](/kr/dbms/troubleshooting/express-3038/)로 새 SELECT가 차단되면 `V$LICENSE_INFO`도 읽을 수 없습니다.
해당 오류가 발생했다면 서비스 재시작에 앞서 서버 로그를 확인합니다.

```sql
SELECT *
FROM V$LICENSE_INFO;
```

설치 전 대상 인스턴스, 에디션, 유효 기간, 파일 권한을 확인합니다. 온라인 설치
경로는 서버 프로세스가 읽을 수 있어야 합니다. 갱신 후 새 연결과 필요한 에디션
기능을 검증하고 원본 라이선스 파일의 보관 정책을 적용합니다.
[라이선스 관리](/kr/dbms/operations/license/)에서 에디션 변경 시 적용되는 자원 설정도 확인합니다.

## 장애 원인 파악에 필요한 자료

- `machadmin -e` 결과와 종료 코드
- 릴리스, 에디션과 `MACHBASE_HOME`
- 실제 설정과 데이터 경로
- 서버 시작과 종료 시각
- 최초 오류 전후 서버 로그
- 파일 시스템 여유 공간과 권한
- 직전 설정, 라이선스, 스토리지 변경

서버가 시작되지 않는다는 이유로 물리 데이터베이스를 삭제하거나 초기화 복구를 먼저
실행하지 않습니다. 백업을 보존한 채 원인을 진단합니다.
