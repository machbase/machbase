---
type: dbms
title: HTTPS PUT으로 파일 저장
weight: 70
toc: true
description: SELECT 결과를 HTTPS 업로드 주소로 전송하고 조건부 생성과 재시도 기준을 확인합니다.
nextstep: files/export/troubleshooting
aliases:
  - /dbms/dfe/https/
  - /dbms-9.0/dfe/https/
---

{{< dbms_since "v9.0.0" >}}

보고 시스템이 파일 내용을 HTTPS PUT으로 받는 경우에 사용합니다.
주소는 예시이므로 실제로 PUT 요청의 본문을 저장하는 **최종 URL**로 바꾸세요.
조회 대상은 [기기별 반출 실습](/kr/dbms/files/export/table-export/)의 `dfe_events`입니다.

{{< dbms-path "HTTPS 반출 과정" "SELECT 결과" "DBS_PATH에 파일 완성" "HTTPS PUT" "응답·저장 결과 확인" >}}

`PROFILE`이나 `USING ENVIRONMENT` 없이 실제 접속 주소에 대한 COPY 권한을 부여합니다.
수신 서버가 지원하는 요청 방식, 인증서, 기존 파일이 있을 때의 정책도 확인합니다.

[테이블 데이터 추출과 분석 결과 저장](/kr/dbms/files/export/table-export/) · [권한과 운영](/kr/dbms/files/export/operations/) · [07-https.sql](/assets/dbms-9.0/dfe/sql/07-https.sql)

## 시간순 세 행을 JSONL로 보내기

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 'https://upload.example/archive/events.jsonl'
FORMAT JSONL MODE CREATE;
```

실습에서는 기기 A의 두 관측과 기기 B의 한 관측이 시간순으로 전달됩니다.
수신한 파일에서 JSON 객체가 있는 세 줄과 마지막 측정값 0을 확인합니다.

## 업로드 응답과 재시도

CREATE는 `If-None-Match: *`를 보냅니다. 수신 서버가 이 조건을 지켜야 기존 파일이 보호됩니다. REPLACE는 조건 없이 PUT을 보냅니다. 사전 서명
URL의 PUT 메서드, 만료 시간, 서명에 포함된 헤더가 모드와 일치하는지 확인합니다.

`DBS_PATH`에서 파일을 완성한 뒤 Content-Length를 포함해 전송합니다. 인증서와 호스트명을 검증하며 리다이렉트를 따라가지 않습니다. HTTP 200, 201,
204가 성공입니다. 사설 CA는 서버 PEM 번들 경로를 `READ_REMOTE_CA_FILE`에 지정합니다.

응답을 받기 전에 연결이 끊기면 [대상 저장 여부](/kr/dbms/files/export/troubleshooting/#remote-completion)를 먼저 확인합니다.
일반 HTTP, FTP 계열 주소는 `COPY TO FILE`의 원격 출력 대상이 아닙니다.
