---
type: dbms-v2
title: 파일 반출 · HTTPS PUT
weight: 70
toc: true
original: /kr/dbms/dfe/https/
---

{{< dbms_since "v9.0.0" >}}

PUT 본문을 저장하는 서버의 최종 HTTPS URL을 사용합니다. 예제 주소를 업로드 URL로 바꾸고 `dfe_events`를 준비합니다. PROFILE이나 USING
ENVIRONMENT 없이 접속 주소에 COPY 권한을 부여합니다.

[테이블 데이터 추출과 분석 결과 저장](/kr/dbms-v2/files/export/table-export/) · [권한과 운영](/kr/dbms-v2/files/export/operations/) · [07-https.sql](/assets/dbms-9.0/dfe/sql/07-https.sql)

```sql
COPY (
    SELECT ts, device_id, reading FROM dfe_events ORDER BY ts
)
TO FILE 'https://upload.example/archive/events.jsonl'
FORMAT JSONL MODE CREATE;
```

CREATE는 `If-None-Match: *`를 보냅니다. 수신 서버가 이 조건을 지켜야 기존 파일이 보호됩니다. REPLACE는 조건 없이 PUT을 보냅니다. 사전 서명
URL의 PUT 메서드, 만료 시간, 서명에 포함된 헤더가 모드와 일치하는지 확인합니다.

`DBS_PATH`에서 파일을 완성한 뒤 Content-Length를 포함해 전송합니다. 인증서와 호스트명을 검증하며 리다이렉트를 따라가지 않습니다. HTTP 200, 201,
204가 성공입니다. 사설 CA는 서버 PEM 번들 경로를 `READ_REMOTE_CA_FILE`에 지정합니다.

[문제 해결과 지원 범위](/kr/dbms-v2/files/export/troubleshooting/)
