---
type: dbms-v2
title: Standard Edition 설치
description: Linux 패키지, Docker, Windows 중 한 경로를 선택해 새 인스턴스를 기동한 뒤 실제 SQL로 확인합니다.
nextstep: operations/install/validation-checklist
weight: 20
toc: true
original: /kr/dbms/installation-deployment-upgrade/standard-edition/
---

{{< dbms_since >}}

Standard Edition은 하나의 서버에서 SQL 처리와 데이터 저장을 담당합니다. 이 페이지의 절차는 **새 설치용**입니다.
같은 서버에서 처음 설치하는 사람과 이미 설치된 DB에 연결하려는 개발자는 시작 위치가 다릅니다.

- 서버가 이미 실행 중이면 [접속과 첫 SQL](/kr/dbms-v2/getting-started/quick-start/#connect)로 이동합니다.
- 기존 설치를 새 버전으로 옮긴다면 [업그레이드 경로](/kr/dbms-v2/operations/install/upgrade/)부터 확인합니다.
- 새 설치라면 전용 홈과 데이터 경로를 준비하고 아래 경로 하나만 따라 합니다.

{{< v2-path "신규 설치 과정" "패키지 확인" "홈과 설정 지정" "DB 생성" "서버 기동" "테스트 데이터 조회" >}}

## 설치 경로

패키지 설치와 시작 방법이 다릅니다. 담당자에게 받은 배포본에 맞는 경로를 선택하세요.

| OS | 설치 방식 | 링크 |
|----|-----------|------|
| Linux | Tarball (.tgz) | [Tarball 설치](/kr/dbms-v2/operations/install/standard-edition/#linux-tarball) |
| Linux | Docker 컨테이너 | [Docker 설치](/kr/dbms-v2/operations/install/standard-edition/#linux-docker) |
| Windows | ZIP 또는 설치 실행 파일 | [Windows 패키지 설치](/kr/dbms-v2/operations/install/standard-edition/#windows-package) |

설치 전에 [Linux 환경 준비](/kr/dbms-v2/operations/install/standard-edition/#linux-preparation-environment-linux) 또는 [Windows 환경 준비](/kr/dbms-v2/operations/install/standard-edition/#windows-preparation-environment-windows)를 먼저 확인하십시오.

---

<a id="linux"></a>

## Linux 설치

Linux에서 Standard Edition을 설치하는 방법은 두 가지입니다.

| 방식 | 적합한 상황 |
|------|------------|
| [Tarball 설치](/kr/dbms-v2/operations/install/standard-edition/#linux-tarball) | 실제 서버 환경, 데이터 디렉터리를 직접 관리해야 하는 경우 |
| [Docker 설치](/kr/dbms-v2/operations/install/standard-edition/#linux-docker) | 개발과 테스트 환경, 빠른 구동이 필요한 경우 |

Tarball 설치는 [설치 전 준비](/kr/dbms-v2/operations/install/pre-install-preparation/)를 먼저 완료해야 합니다. Docker
설치는 Docker Engine과 볼륨 및 포트 권한을 준비하십시오.

---

<a id="linux-preparation-environment-linux"></a>

### Linux 환경 준비

파일 디스크립터 한도, 시간 동기화, 포트 예약과 방화벽 설정은 Edition 공통 작업입니다.
[설치 전 준비](/kr/dbms-v2/operations/install/pre-install-preparation/)에서 서버를 실행할 계정과 운영 환경에 맞게
설정한 뒤 다음 설치 절차를 진행합니다.

---

<a id="linux-tarball"></a>

### Tarball 설치

설치 패키지의 `.tgz` 압축을 풀어 서버 실행 계정의 홈 아래에 설치합니다.
여기서는 설명을 위해 8.7.0 파일명을 사용합니다. **9.0 실습에는 실제로 받은 9.0 패키지 파일명**을 지정하세요.
[패키지 이름 확인](/kr/dbms-v2/operations/install/pre-install-preparation/#package)에서 운영체제와 CPU 표기를 대조할 수 있습니다.

#### 1. 사용자 생성

서버를 실행할 운영체제 계정이 없다면 관리자 권한으로 만듭니다. 이미 준비된 계정이라면 이 단계를 건너뜁니다.

```bash
sudo useradd -m -d /home/machbase machbase
sudo passwd machbase
```

이후에는 서버 실행 계정인 `machbase`로 로그인합니다. 2~6단계는 같은 터미널에서 실행하세요.

#### 2. 패키지 다운로드 및 압축 해제

예제에서는 패키지를 `/home/machbase/packages/`에 다운로드한 것으로 가정합니다.
아래 패키지 이름을 실제 배포본으로 바꾸고, 아직 인스턴스가 없는 새 설치 디렉터리에
압축을 해제합니다. 기존 설치의 갱신은 [업그레이드](/kr/dbms-v2/operations/install/upgrade/) 절차를 사용합니다.

```bash
machbase_package=/home/machbase/packages/machbase-SDK-8.7.0.official-LINUX-X86-64-release.tgz
test -r "$machbase_package" &&
mkdir /home/machbase/machbase_home &&
tar zxf "$machbase_package" -C /home/machbase/machbase_home &&
cd /home/machbase/machbase_home
```

위 명령에서 오류가 발생하면 다음 단계로 넘어가지 마세요. `test -r`이 실패하면 다운로드한 경로와 권한을,
`mkdir`이 실패하면 기존 설치 유무와 새 홈의 위치를 확인합니다. 압축이 정상적으로 풀렸으면
아래 명령에서 설치 홈 바로 아래에 `bin`과 `conf`가 보여야 합니다.

```bash
ls -l
# bin/  conf/  dbs/  doc/  include/  lib/  trc/  ...
```

#### 3. 환경 변수 설정

먼저 현재 Bash 셸에 설치 홈, 실행 파일 검색 경로와 라이브러리 경로를 설정합니다.

```bash
export MACHBASE_HOME=/home/machbase/machbase_home
export PATH="$MACHBASE_HOME/bin:$PATH"
export LD_LIBRARY_PATH="$MACHBASE_HOME/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
```

새 셸에서도 유지하려면 위 세 줄을 `~/.bashrc`에 한 번만 추가한 뒤 다시 읽습니다.

```bash
source ~/.bashrc
```

#### 4. 설치 홈 확인 후 DB 생성

먼저 실행 파일과 설정의 위치를 확인합니다.

```bash
printf 'MACHBASE_HOME=%s\nMACHBASE_PORT_NO=%s\n' "$MACHBASE_HOME" "$MACHBASE_PORT_NO"
command -v machadmin
command -v machsql
machbased -v
grep -E '^[[:space:]]*(PORT_NO|DBS_PATH)[[:space:]]*=' "$MACHBASE_HOME/conf/machbase.conf"
```

| 확인 대상 | 이 예제의 값 | 다른 값이 보인다면 |
|---|---|---|
| 실행 파일 | `/home/machbase/machbase_home/bin/` 아래 | 다른 버전의 `PATH`가 우선하는지 확인 |
| 설정 파일 | `$MACHBASE_HOME/conf/machbase.conf` | 파일이 없으면 [Standard 샘플 설정](/kr/dbms-v2/operations/install/pre-install-preparation/#설정-파일)을 확인 |
| 데이터 경로 | `?/dbs`는 `$MACHBASE_HOME/dbs` | 지정한 경로에 기존 DB 파일이 없는지 확인 |
| SQL 포트 | `5656` | 유효한 `MACHBASE_PORT_NO` 환경 변수와 포트 충돌 여부 확인 |

별도 라이선스를 사용할 때는 [설치 방법](/kr/dbms-v2/operations/install/pre-install-preparation/#license)에 따라
시작 전에 파일을 준비합니다. 9.0 Standard는 `conf/license.dat`가 없으면 기본 Express로 기동합니다.

`machadmin -c`는 새 인스턴스의 물리 DB 파일을 만듭니다. SQL로 논리 DB를 추가하는
[CREATE DATABASE](/kr/dbms-v2/sql/syntax/database-syntax/)와 구분하세요.
**새 인스턴스에만 한 번** 실행합니다. DB가 이미 있다는 메시지가 나오면 삭제나 재생성을 시도하지 말고
설치 홈과 데이터 경로를 다시 확인합니다.

```bash
machadmin -c
# Database created successfully.
```

#### 서버 시작 전 설정과 라이선스 확인

위의 성공 메시지가 표시되면 데이터베이스가 생성된 상태입니다. `PORT_NO`와 실제 `DBS_PATH`를
기록해 두세요. 별도 라이선스를 쓰는 경우 `machadmin -t` 설치 또는 파일 복사를 완료하고
`machadmin -f`로 종류를 확인합니다. 서버에 접속하려면 이어서 기동해야 합니다.

#### 5. 서버 시작

```bash
machadmin -u
# Machbase server started successfully.
```

서버가 기동되면 이번에 선택한 설치 홈에서 상태를 확인합니다.

```bash
machadmin -e
```

실행 중인 서버의 PID가 표시되면 다음 단계로 이동합니다. 기동이 실패하면
`$MACHBASE_HOME/trc/machbase.trc`의 첫 오류와 [서버 진단](/kr/dbms-v2/troubleshooting/server-connection/)을 확인하세요.

#### 6. 접속 테스트

`machsql`로 접속합니다. 같은 서버의 초기 실습 환경이라면 주소와 사용자 이름에서 Enter로 기본값을
선택하고 비밀번호를 입력합니다. 초기 관리자 계정은 `SYS`, 초기 비밀번호는 `MANAGER`입니다.
다른 포트나 원격 주소라면 [접속 옵션](/kr/dbms-v2/getting-started/command-cheatsheet/)을 명시합니다.

```bash
machsql
# Machbase server address (Default:127.0.0.1) :
# Machbase user ID  (Default:SYS)
# Machbase User Password :
# MACHBASE_CONNECT_MODE=INET, PORT=5656 EDITION=STANDARD
# Mach>
```

`Mach>`가 나타나면 먼저 서버의 빌드와 에디션을 확인합니다. 에디션은 `STANDARD`로 표시됩니다.

```sql
SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;
```

**데이터를 써 볼 경우**에는 `SHOW TABLES;`로 `install_check`가 없는지 확인합니다.
이미 있으면 아래 세 단계의 모든 명령에서 새 이름으로 바꾸세요.
생성이 실패하면 입력과 삭제를 진행하지 않습니다.

```sql
CREATE LOG TABLE install_check (id INTEGER, val DOUBLE);
```

```sql
INSERT INTO install_check (id, val) VALUES (1, 3.14);
SELECT id, val FROM install_check;
```

| id | val |
|---:|---:|
| 1 | 3.14 |

한 행을 확인하고 **직접 만든 실습 테이블만** 삭제합니다.

```sql
DROP TABLE install_check;
```

`EXIT;`로 SQL 접속을 종료하고 [설치 검증](/kr/dbms-v2/operations/install/validation-checklist/) 또는
[10분 SQL 실습](/kr/dbms-v2/getting-started/quick-start/)으로 이동하세요. 이어서 실습할 때는 서버를 실행해 둡니다.

#### 서버 종료

점검이나 설정 변경을 위해 서버를 중지해야 할 때만 아래 명령을 **서버 터미널**에서 실행합니다.

```bash
machadmin -s
# Machbase server shut down successfully.
```

#### 포트 변경

기본 포트 5656 대신 7878을 쓰는 예입니다. `conf/machbase.conf`의 `PORT_NO`를 수정하거나 환경 변수를 설정합니다.
환경 변수에 유효한 값이 있으면 그 포트가 우선합니다.

```bash
export MACHBASE_PORT_NO=7878
```

서버를 종료한 상태에서 설정을 적용하고 다시 시작합니다. 이 환경 변수는 현재 셸에만
적용되므로 서비스로 시작한다면 서비스의 환경에도 반영합니다. 접속에는
`machsql -s 127.0.0.1 -P 7878 -u SYS`처럼 바뀐 포트를 지정합니다.

---

<a id="linux-docker"></a>

### Docker 설치

컨테이너를 만들기 전에 호스트 경로, DB 서버의 내부 경로, 두 포트의 연결 관계를 확인하세요.

{{< v2-path "Docker SQL 접속 경로" "호스트의 machsql" "호스트 포트 5656" "컨테이너 포트 5656" "DBMS" >}}

Docker 이미지를 사용하면 서버와 실행 환경을 컨테이너로 배포할 수 있습니다. 개발과 테스트
환경에서도 호스트의 Docker Engine, 저장 볼륨, 포트와 파일 디스크립터 한도를 준비해야 합니다.

Docker가 사전에 설치되어 있어야 합니다. 배포 튜토리얼은 `machbase/machbase` 이미지를 사용합니다. 소스에서 Docker 이미지를 직접 빌드한 경우에는 로컬 이미지 이름(`machbase:latest` 등)으로 바꾸십시오.

#### 이미지 확인

```bash
docker pull machbase/machbase
docker image ls machbase/machbase
```

#### 컨테이너 만들기

호스트 `/data/machbase`에는 실습 전용 빈 디렉터리를 사용합니다. 이미지 내부의
`MACHBASE_HOME`과 데이터 경로가 아래 배포 예제와 같은지 먼저 확인하세요.
기존 데이터가 있다면 버전과 백업을 확인하기 전까지 그 디렉터리를 연결하지 마세요.
여기서는 로컬 접속만 허용하도록 호스트 주소를 지정합니다.

```bash
docker create \
  --name machbase \
  --ulimit nofile=65535 \
  -p 127.0.0.1:5656:5656 \
  -v /data/machbase:/home/machbase/machbase/dbs \
  machbase/machbase
```

| 옵션 | 설명 |
|------|------|
| `-p 127.0.0.1:5656:5656` | 호스트 주소와 포트 5656을 컨테이너의 포트 5656으로 연결합니다. 호스트의 5656을 이미 쓰면 `127.0.0.1:7878:5656`처럼 앞쪽 포트만 바꿉니다. |
| `--ulimit nofile=65535` | 컨테이너 안에서 서버가 사용할 파일 디스크립터 한도 |
| `-v /data/machbase:...` | 데이터 디렉터리를 호스트에 보존하는 볼륨 마운트 |

데이터가 컨테이너의 쓰기 계층에만 있으면 컨테이너 삭제 시 함께 제거됩니다. 실제 데이터
경로가 볼륨에 연결되었는지 확인하고, 볼륨 자체의 삭제나 디스크 장애에 대비한 백업도 준비합니다.

`docker create`는 아직 서버를 시작하지 않습니다. `/data/machbase`는 컨테이너의 서버
실행 계정이 쓸 수 있어야 하며, 기존 DB 파일이 있으면 버전과 인스턴스가 맞는지 확인합니다.
이미지의 실제 버전과 `MACHBASE_HOME` 경로를 확인한 뒤 운영에서는 검증한 이미지 태그나
digest를 고정합니다. 태그 없는 공개 이미지의 버전은 설치 후 `V$VERSION`에서 직접 확인하세요.

별도 라이선스를 사용하는 경우 시작 전에 다음처럼 준비한 파일을 복사합니다.

```bash
docker cp /path/to/license.dat machbase:/home/machbase/machbase/conf/license.dat
```

준비가 끝나면 컨테이너를 시작합니다.

```bash
docker start machbase
```

#### 컨테이너 상태 확인

```bash
docker ps
docker logs machbase
```

#### 접속 테스트

`docker ps`의 실행 상태와 `docker logs`의 기동 메시지를 확인한 다음, 아래 두 경로 중 하나로 접속합니다.

##### machsql (컨테이너 내부)

```bash
docker exec -it machbase machsql
# Mach>
```

##### 호스트에서 접속

호스트에 `machsql`이 설치되어 있으면 호스트 포트를 지정합니다. 앞에서 호스트 포트를 7878로 바꿨다면 `-P 7878`을 씁니다.

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS
```

비밀번호 입력 후 `Mach>`가 보이면 `SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;`으로
빌드와 에디션을 확인하고 [검증 체크리스트](/kr/dbms-v2/operations/install/validation-checklist/)로 이동합니다.

#### 컨테이너 종료 및 재시작

```bash
docker stop machbase
docker start machbase
```

#### 라이선스 설치

실행 중 라이선스를 갱신할 때는 컨테이너에 파일을 복사한 뒤 라이선스 설치 명령을
실행합니다. 컨테이너의 설정 파일과 라이선스는 데이터 볼륨과 별개이므로 컨테이너를
재생성할 때도 다시 적용할 수 있도록 원본을 보관합니다.

```bash
docker cp /path/to/license.dat machbase:/tmp/license.dat
docker exec machbase machadmin -t /tmp/license.dat
docker exec machbase machadmin -f
```

---

<a id="windows"></a>

## Windows 설치

### 설치 전 확인

- **지원 OS**: 제공받은 Windows 패키지의 릴리스 정보에서 지원 버전을 확인합니다.
- **아키텍처**: 배포 패키지의 비트 수와 운영체제 아키텍처가 일치해야 합니다.

설치 전에 [Windows 환경 준비](/kr/dbms-v2/operations/install/standard-edition/#windows-preparation-environment-windows)를 먼저 완료하십시오.

### 설치 방식

| 받은 파일 | 사용할 절차 | 설치 홈 |
|---|---|---|
| ZIP | [압축 해제 및 초기화](#zip-패키지-초기화) | `bin`과 `conf`를 포함하는 압축 해제 경로 |
| 설치 실행 파일 | [설치 마법사](#windows-package) | 선택한 경로 아래 `machbase_home` |

두 방법 중 하나만 실행합니다. 다음 예시에서 패키지 이름은 8.7.0 기준입니다. 9.0 실습이라면 받은 9.0 파일명으로 바꿉니다.

---

<a id="windows-preparation-environment-windows"></a>

### Windows 환경 준비

Windows에 설치하기 전에 방화벽 설정을 확인합니다.

#### 방화벽 포트 열기

다른 컴퓨터에서 접속할 경우에만 수신 규칙을 확인하세요. 같은 컴퓨터에서만 실습하면 이 단계를 건너뜁니다.

| 포트 | 프로토콜 | 용도 |
|------|---------|------|
| 5656 | TCP | SQL 클라이언트 접속 |

##### 설정 방법

1. **제어판 → Windows Defender 방화벽 → 고급 설정**을 엽니다.

2. 왼쪽 패널에서 **인바운드 규칙**을 선택하고, 오른쪽 패널에서 **새 규칙**을 클릭합니다.

3. 규칙 유형으로 **포트**를 선택하고 **다음**을 클릭합니다.

4. **TCP**를 선택하고, **특정 로컬 포트** 필드에 `5656`을 입력한 후 **다음**을 클릭합니다.

5. **연결 허용**을 선택하고 **다음**을 클릭합니다.

6. 접속을 허용할 네트워크의 프로필(**도메인**, **개인**, **공용**)만 선택하고 **다음**을 클릭합니다.

7. 규칙 이름(예: `Machbase`)을 입력하고 **마침**을 클릭합니다.

규칙을 만든 뒤 속성의 원격 주소 범위도 실제 클라이언트 주소로 제한합니다.
원격 접속을 사용하지 않는 환경에서는 인바운드 허용 규칙을 만들 필요가 없습니다.

##### PowerShell로 설정 (관리자 권한)

PowerShell을 사용하는 경우 예제의 원격 주소를 접속할 클라이언트의 실제 주소로 바꿉니다. 다음은 개인 네트워크 프로필에 적용하는 예입니다.

```powershell
New-NetFirewallRule -DisplayName "Machbase SQL" -Direction Inbound -Protocol TCP -LocalPort 5656 -RemoteAddress 192.168.1.25 -Profile Private -Action Allow
```

#### Visual C++ 재배포 패키지

실행에 Visual C++ Redistributable이 필요합니다. 설치 실행 파일을 사용하는 경우 자동으로 처리될 수 있지만, 문제가 발생하면 Microsoft 공식 사이트에서 최신 버전을 수동으로 설치하십시오.

---

<a id="windows-package"></a>

### Windows 패키지 설치

Windows 버전은 ZIP 패키지 또는 설치 실행 파일로 제공됩니다. ZIP 패키지는 압축 파일 루트에 `bin\`, `conf\`, `dbs\`, `trc\` 등을 포함하며, 설치 실행 파일은 설치 경로 아래에 `machbase_home\`을 만들고 환경 변수와 실행 바로가기를 생성합니다.

#### 설치 절차

**ZIP**을 받았다면 Windows 명령 프롬프트에서 압축을 해제합니다.
실제 배포 파일이 있는 폴더에서 시작하고 `C:\machbase`가 비어 있는 새 설치 경로인지 확인합니다.

```cmd
mkdir C:\machbase
tar -xf machbase-SDK-8.7.0.official-WINDOWS-X86-64-release.zip -C C:\machbase
```

아래의 ZIP 초기화 단계로 이어갑니다.

**설치 실행 파일**을 받았다면 마법사의 **Next**를 누르고 설치 경로를 지정합니다.
기본값은 `C:\machbase-<short_version>\` 형식입니다. 설치가 끝나면 **Next**와 **Close**를 선택합니다.
마법사가 DB를 만들었다면 [서버 시작과 종료](#서버-시작과-종료)로 이동하세요.

#### ZIP 패키지 초기화

ZIP을 해제했다면 명령 프롬프트에서 해당 디렉터리를 설치 홈으로 지정합니다. 다음은
`C:\machbase`에 새로 설치한 예제입니다. 실제 설정 파일과 라이선스를 먼저 확인하고,
기존 DB가 없는 새 인스턴스에서만 `-c`를 실행합니다.

```cmd
set "MACHBASE_HOME=C:\machbase"
set "PATH=%MACHBASE_HOME%\bin;%PATH%"
where machadmin.exe
machbased.exe -v
```

실행 위치가 실제 설치 홈 아래인지 확인합니다. 지정된 `DBS_PATH`에 기존 DB가 없다면 한 번만 생성합니다.

```cmd
machadmin.exe -c
```

성공하면 라이선스를 확인하고 기동합니다. 상태 확인에서 서버 PID가 출력되어야 합니다.

```cmd
machadmin.exe -f
machadmin.exe -u
machadmin.exe -e
```

위 `set` 명령은 현재 창에 적용됩니다. 이후 다른 창이나 서비스에서 실행할 때도 같은
설치 홈과 실행 파일 경로를 사용해야 합니다. 설치 실행 파일이 이미 데이터베이스를
만들었다면 ZIP용 생성 명령을 반복하지 마십시오.

#### 서버 시작과 종료

설치 실행 파일을 사용한 경우 바탕화면과 시작 메뉴에 바로가기가 생성됩니다.

- **start Machbase**: `machadmin.exe -u`를 실행해 서버를 시작합니다.
- **stop Machbase**: `machadmin.exe -s`를 실행해 서버를 종료합니다.
- **machsql**: SQL 콘솔을 실행합니다.

#### 명령줄 접속

설치 후 명령 프롬프트에서 `machsql`을 실행하여 서버에 접속합니다. 설치 실행 파일을 사용한 경우 `<설치 경로>\machbase_home\bin`이 시스템 `PATH`에 추가됩니다. ZIP 패키지를 사용한 경우 압축을 해제한 디렉터리의 `bin\`을 `PATH`에 추가하거나 전체 경로로 실행합니다.

```cmd
machsql -s 127.0.0.1 -P 5656 -u SYS
```

실습용 초기 관리자 계정은 `SYS`, 초기 비밀번호는 `MANAGER`입니다.
`Mach>`에서 `SELECT BINARY_SIGNATURE, EDITION FROM V$VERSION;`을 실행해 버전과 에디션을
확인한 뒤 [첫 번째 입력](/kr/dbms-v2/getting-started/quick-start/#대표-실행-예제)으로 이동합니다.

#### 설치 경로 구조

ZIP 패키지는 압축 해제 경로 바로 아래에 `bin\`, `conf\`, `dbs\`, `trc\` 등을 배치합니다.
설치 실행 파일은 설치 경로 아래의 `machbase_home\`에 같은 구성을 생성합니다.
[패키지 구성](/kr/dbms-v2/operations/install/pre-install-preparation/#package) 참고.
