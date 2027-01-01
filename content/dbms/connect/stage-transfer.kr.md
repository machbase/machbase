---
type: dbms
title: "STAGE 파일과 스트림 전송"
weight: 35
toc: true
description: "Native SDK별 전송 함수와 실행 환경을 선택하고 파일 및 메모리 왕복을 검증합니다."
nextstep: connect/cli-odbc
---

{{< dbms_since "v9.0.0" >}} Standard Edition

애플리케이션에서는 `execute("PUT ...")`처럼 SQL을 보내면 구문 오류가 발생합니다. [machsql](/kr/dbms/stage/transfer/)에서 실행하거나 아래 SDK의 연결과 전송 함수를 사용합니다.

| SDK | 파일 | 스트림·청크 |
|---|---|---|
| [C SQLCLI / ODBC](/kr/dbms/connect/cli-odbc/#stage-transfer) | SQLStagePutFile / SQLStageGetFile | Open → Data → Close |
| [JDBC](/kr/dbms/connect/jdbc/#stage-transfer) | putFile / getFile | putStream / getStream |
| [Python DB-API](/kr/dbms/connect/python/#stage-transfer) | put_file / get_file | put_stream / get_stream |
| [Python machbase](/kr/dbms/connect/python/#stage-transfer) | putFile / getFile | putStream / getStream |
| [Node.js / TypeScript](/kr/dbms/connect/node-js-typescript/#stage-transfer) | putFile / getFile | putStream / getStream |
| [.NET / Universal](/kr/dbms/connect/net-connector/#stage-transfer) | PutFile / GetFile | PutStream / GetStream |
| [Go](/kr/dbms/connect/go/#stage-transfer) | client.PutFile / GetFile | client.PutStream / GetStream |

## 파일과 스트림을 함께 검증하기 {#run}

[stage-transfer-examples.zip](/assets/dbms/stage/transfer/stage-transfer-examples.zip) · [sensor.csv](/assets/dbms/stage/transfer/sensor.csv)

1. ZIP을 빈 폴더에 풀고 `sensor.csv`와 같은 위치에서 실행합니다. SDK는 포함하지 않습니다. [전송을 지원하는 빌드](/kr/dbms/stage/transfer-errors/#support)를 준비하세요.
2. [공통 접속 정보](/kr/dbms/connect/#sdk)에 맞춰 아래 환경 변수를 설정합니다. 그 뒤 표에서 언어를 선택하고 해당 페이지의 실행 명령을 사용합니다.

```bash
export MACH_HOST=127.0.0.1 MACH_PORT=5656 MACH_USER=USER1
read -rs -p "Password " MACHBASE_PASSWORD
export MACHBASE_PASSWORD
```

3. 제공한 CSV와 NUL을 포함한 7바이트를 각각 왕복하고 **OK 38 7**을 확인합니다. 예제는 언어별로 다른 이름을 사용합니다. 재실행 전에는 기존 파일을 보존하고 새 이름을 지정하세요.

각 언어의 짧은 예제는 연결이 열린 상태를 가정합니다. `input`과 `output`은 호출자가 준비한 바이너리 스트림입니다. 짧은 코드와 다운로드 프로그램은 같은 이름을 쓰므로 한 방법을 선택하세요. [연결 사용 규칙](/kr/dbms/stage/sdk/#connection) · [취소와 복구](/kr/dbms/stage/transfer-errors/)

## 실행 전 확인 {#setup}

- C와 Java는 설치한 SDK의 루트를 MACHBASE_HOME으로 설정합니다. C 연결 문자열은 예제에서만 한 명령에 적용합니다. `MACHBASE_CONNECTION_STRING`을 셸 전체에 내보내면 이후 machsql의 접속 설정에도 영향을 줍니다.
- Python에는 전송 API가 있는 machbaseAPI, Node.js에는 @machbase/ts-client가 필요합니다. TypeScript는 typescript와 @types/node도 준비하세요. .NET은 .NET 8용 UniMachNetConnector DLL을 원래 이름으로 사용합니다. Go는 [neo-client/v2](https://github.com/machbase/neo-client) 모듈을 준비합니다.
- 테스트가 끝나면 `unset MACHBASE_PASSWORD`로 셸에서 암호를 지웁니다. 각 프로그램은 개인 공간에 CSV와 바이너리 사본을 남깁니다. [목록](/kr/dbms/stage/listing/)으로 확인하고 이번에 만든 항목만 삭제하세요.
