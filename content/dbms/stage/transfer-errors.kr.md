---
type: dbms
title: "파일 전송 오류와 복구"
weight: 92
toc: true
description: "전송 지원 여부를 확인하고 PUT 완료 응답을 받지 못했을 때 안전하게 대조합니다."
nextstep: stage/operations
---

{{< dbms_since "v9.0.0" >}} Standard Edition

## PUT 응답을 받지 못했을 때 {#unknown}

> **`COMPLETION_UNKNOWN`이면 PUT을 반복하지 마세요.** 서버가 이미 파일을 저장한 뒤 연결이 끊겼을 수 있습니다.

1. 다시 접속하고 READ 권한이 있는 계정으로 대상 폴더를 조회합니다. 쓰기 전용 사용자라면 소유자에게 확인을 요청하세요.

```sql
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@~/inbox/'
WHERE RELATIVE_PATH = 'inbox/sensor.csv';
```

2. 파일이 있으면 새 이름으로 내려받습니다. 크기가 같아도 내용은 다를 수 있습니다.

```text
GET @~/inbox/sensor.csv ./verify-copy.csv;
```

3. PC에서 `cmp sensor.csv verify-copy.csv`로 비교합니다. 일치하면 재전송할 필요가 없습니다. 다르면 기존 파일을 보존하고 새 이름을 씁니다. 대상이 없을 때도 경로와 접근 권한을 확인한 뒤 재시도하세요.

## 전송 지원 확인 {#support}

Standard 서버를 먼저 갱신하고 클라이언트도 갱신한 뒤 다시 접속합니다. CMI 4.0.5라도 로그인 시 **전송과 취소**를 모두 협상해야 합니다. 미지원 서버에서도 기존 SQL은 사용할 수 있습니다. Cluster, Neo HTTP API, 구형 .NET 2.1·2.2·3.0 공급자는 지원하지 않습니다. [카탈로그 전환 주의](/kr/dbms/stage/restore/#format)

| SDK | 미지원 신호 |
|---|---|
| machsql / C / ODBC | `STAGE_TRANSFER_NOT_SUPPORTED` · C SQLSTATE `HYC00` |
| JDBC | `SQLFeatureNotSupportedException` · `0A000` |
| Python | `NotSupportedError` · `0A000` |
| Node.js | `err.code === 'STAGE_TRANSFER_NOT_SUPPORTED'` |
| .NET | `NotSupportedException` |
| Go | `errors.Is(err, client.ErrStageNotSupported)` |

8.7.4 서버에서 JDBC 풀 반납 시 `ERR-02010`과 ON 오류가 나면 풀 초기화 호환 수정이 포함된 JAR로 바꾸고 물리 연결을 다시 여세요. 파일 전송에는 서버 갱신도 필요합니다.

## 오류별 조치 {#errors}

| 증상 | 조치 |
|---|---|
| 구문 오류 | machsql에서 `HELP PUT;`, `HELP GET;` 확인. 앱에서는 SDK API 사용 |
| STAGE_TRANSFER_BUSY | APPEND와 진행 중인 전송을 끝내거나 별도 연결 사용 |
| DESTINATION_EXISTS | PUT 대상이 이미 있습니다. STAGE에서 새 파일명을 선택합니다. |
| FILE_ALREADY_EXISTS | machsql GET 대상이 이미 있습니다. PC에서 새 파일명을 선택합니다. |
| FILE_NOT_FOUND | 원본과 대상의 상위 폴더를 확인합니다. `PUT`은 폴더를 만들지 않습니다. |
| STAGE_TRANSFER_CANCELLED | 취소된 작업의 대상과 [예약량](/kr/dbms/stage/usage/#quota)을 대조합니다. |
| ACCESS_DENIED | 소유자, READ·WRITE, 모드, 저장소 권한 확인 |
| STAGE_QUOTA | [소유자 사용량과 예약량 확인](/kr/dbms/stage/usage/) |

## 중단과 임시 파일 {#cancel}

machsql은 Ctrl+C, JDBC는 `cancelStageTransfer()`, Python DB-API와 Node.js는 `cancel()`, Go는 컨텍스트 취소를 사용합니다. 호출자 스트림 자체가 대기 중이면 해당 I/O도 중단해야 합니다.

파일 GET에는 대상 폴더의 임시 파일 쓰기와 SDK에 따라 하드 링크 지원이 필요합니다. 강제 종료 뒤에는 모든 전송이 끝난 것을 확인하고 해당 작업의 임시 파일만 정리합니다. 관리형 공간은 서버 재기동 시 미완료 임시 파일을 정리합니다. S3는 미완료 멀티파트 업로드 중단 정책을 설정하세요.
