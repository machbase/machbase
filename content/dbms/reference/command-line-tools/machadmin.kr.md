---
type: dbms
title: machadmin
weight: 10
toc: true
description: 서버의 실행 상태를 확인하고 기동·중지·초기 생성·복원과 라이선스 작업을 구분합니다.
nextstep: operations/install/validation-checklist
aliases:
  - /dbms-9.0/reference/command-line-tools/machadmin/
---

{{< dbms_since >}}

`machadmin`은 서버에서 실행합니다. 먼저 **대상 설치 홈과 데이터 경로**가 맞는지 확인하세요.
여러 인스턴스가 있는 장비에서 다른 홈을 선택하면 실행 상태를 잘못 해석하거나 다른 DB를 중지할 수 있습니다.

## 서버 실행 상태 확인

Linux에서 현재 터미널의 설치 홈과 실행 파일을 대조합니다.

```bash
printf 'MACHBASE_HOME=%s\n' "$MACHBASE_HOME"
command -v machadmin
machadmin -e
```

| 확인 결과 | 의미와 다음 작업 |
|---|---|
| `Machbase server is running with PID(14098).` | PID가 표시됩니다. 실제 번호는 실행마다 다릅니다. [SQL 접속 점검](/kr/dbms/operations/install/validation-checklist/#connect)을 계속합니다. |
| `Machbase server is not running.` | 대상 홈과 기동 로그를 확인합니다. 기존 DB가 있다면 상태 확인을 위해 `-c`를 실행하지 않습니다. |
| 다른 오류 | 서버를 시작한 계정, 홈 설정과 권한을 확인하고 최초 메시지를 기록합니다. |

## 옵션 목록

```bash
machadmin --help
```

| 옵션 | 동작 |
|---|---|
| `-e`, `--check` | 서버 프로세스 실행 여부 확인 |
| `-u`, `--startup` | 서버 시작 |
| `--recovery[=simple,complex,reset]` | 기동 시 복구 모드 지정. 기본값 `simple` |
| `-s`, `--shutdown` | 서버 정상 종료 |
| `-k`, `--kill` | 서버 강제 종료 |
| `-c`, `--createdb` | 새 물리 DB 생성 |
| `-d`, `--destroydb` | 물리 DB 삭제 |
| `-i`, `--silent` | 배너 등 출력 축소 |
| `-r`, `--restore` | 백업에서 DB 복원 |
| `-x`, `--extract` | 백업 파일을 백업 디렉터리로 변환 |
| `-w`, `--viewimage` | 백업 이미지 파일 정보 확인 |
| `-t`, `--licinstall` | 라이선스 파일 설치 |
| `-f`, `--licinfo` | 설치된 라이선스 정보 확인 |
| `--home-path=path` | 관리할 설치 홈 지정 |

## 서버 시작

설치가 끝나 DB가 이미 생성된 상태라면 다음 명령을 실행합니다.

```bash
machadmin -u
```

`Machbase server started successfully.`가 표시되면 `machadmin -e`로 다시 확인합니다.
실패하면 [서버 시작 문제](/kr/dbms/troubleshooting/server-connection/)에서 로그와 경로를 점검하세요.

### 복구 모드 지정

기동 중의 복구 모드와 백업에서 DB를 복원하는 `-r`은 목적이 다릅니다.
아래 명령은 각각의 선택지입니다. 복구 작업 전에는 원본 데이터와 서버 로그를 보존하세요.

| 모드 | 기동 명령 | 용도 |
|---|---|---|
| `simple` | `machadmin -u --recovery=simple` | 정상 종료 후의 기본 복구 |
| `complex` | `machadmin -u --recovery=complex` | 전원 손실 등 비정상 종료 후의 복구. 기본 모드보다 시간이 길어질 수 있음 |
| `reset` | `machadmin -u --recovery=reset` | 전체 검사. **일부 데이터 손실 가능** |

기본 복구에 실패했을 때는 오류와 백업 상태를 먼저 확인합니다.
기동 실패만으로 `reset`을 반복 실행하지 마세요.

## 서버 종료

작업 중인 클라이언트의 쓰기를 마치고 정상 종료를 요청합니다.

```bash
machadmin -s
```

`Machbase server shut down successfully.` 메시지와 실제 프로세스 종료를 확인합니다.
`machadmin -k`는 프로세스를 강제로 종료합니다. 다음 기동에 복구가 필요할 수 있으므로
정상 종료가 불가능하고 영향을 확인한 경우에만 사용합니다.

## 데이터베이스 생성 및 삭제

**신규 설치**에서 `DBS_PATH`가 새 DB 전용인지 확인한 후 한 번만 실행합니다.

```bash
machadmin -c
```

`Database created successfully.`는 생성이 끝났다는 뜻입니다. 접속하기 전에 서버를 시작해야 합니다.
논리 DB만 추가하려면 [CREATE DATABASE](/kr/dbms/sql/syntax/database-syntax/)를 확인하세요.

**`machadmin -d`는 해당 인스턴스의 물리 DB를 삭제합니다.**
재기동, 접속 해제, 실습 테이블 한 개의 정리와 구분하세요.
기존 데이터와 백업을 확인하고 인스턴스를 폐기할 때만 대상 경로와 삭제 확인 메시지를 대조합니다.

## 데이터베이스 복구

[오프라인 복원](/kr/dbms/operations/admin/backup-restore-mount/#오프라인-복원)에서는 대상 서버를 중지합니다.
별도의 빈 복원 홈과 실제 `DBS_PATH`가 원본과 겹치지 않아야 합니다.
복원 전에는 새 DB 생성 명령을 실행하지 않습니다.

```bash
machadmin -r /path/to/backup
```

[16장 백업·마운트·복원](/kr/dbms/backup/) · DB가 하나여도 이름을 생략하면 전체 인스턴스입니다. 마운트와 온라인 복원에는 `BACKUP DATABASE MACHBASEDB`처럼 이름을 명시합니다.

9.0 Standard의 S3 인스턴스 복원은 `machadmin -r s3://my-bucket/archives/server/inc1`처럼 실제 URI를 지정합니다. 오프라인에서는 @STAGE를 사용할 수 없습니다. [대상 홈과 인증 확인](/kr/dbms/backup/offline/)

예를 들어 백업 위치가 `/home/mach/backup/machbase_backup_20240101`이라면 그 절대 경로를 사용합니다.
명령이 실패하면 기동하지 말고 종료 코드와 로그를 확인하세요. 성공 후에도 필수 테이블의 건수와
업무상 중요한 키, 시각 범위가 원본과 일치하는지 확인합니다.

## 라이선스 관리

현재 설치된 정보를 확인합니다.

```bash
machadmin -f
```

새 파일 적용이 필요할 때만 발급받은 파일의 실제 경로를 지정합니다.

```bash
machadmin -t /path/to/license.dat
```

다시 `machadmin -f`로 적용 여부를 확인하세요. 에디션을 변경해 자원 설정을 새로 적용해야 한다면
정상 재시작 계획을 세웁니다. [라이선스 설치](/kr/dbms/operations/install/pre-install-preparation/#license)에서
SQL을 통한 설치와 검증 방법을 확인할 수 있습니다.

## 무음 모드

자동화에서는 `-i`로 출력을 줄일 수 있습니다. `machadmin -i -e`는 상태 점검,
`machadmin -i -u`는 기동, `machadmin -i -s`는 정상 종료입니다.
시작과 종료를 연달아 호출하지 마세요. 출력량과 관계없이 각 명령의 종료 코드와 서버 상태를 확인합니다.

## 사용 예시

| 목적 | 진행 순서 |
|---|---|
| 새 서버 설치 | `-c` 성공 확인 → `-u` → `-e` → SQL 접속 |
| 계획한 정지 | `-e` → 입력 종료 → `-s` → 프로세스 종료 확인 |
| 중지 후 라이선스 교체 | `-s` 성공 확인 → `-t new_license.dat` → `-f` → `-u` → `-e` |
| DB 복원 | 대상 경로 분리 → `-r` 성공 확인 → `-u` → 테이블과 데이터 검증 |
