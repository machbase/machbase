---
type: dbms-v2
title: 문제 해결
weight: 150
toc: true
original: /kr/dbms/troubleshooting/
---

{{< dbms_since >}}

Machbase 운영 중 발생하는 문제를 증상 확인, 원인 진단, 해결, 재발 방지 순서로 다룹니다.

{{< callout type="info" >}}
문제를 분류하기 전에 `machadmin -e`로 서버 상태를 확인하고,
`$MACHBASE_HOME/trc/machbase.trc`의 최근 오류와 클라이언트의 `ERR-XXXXX` 코드를 기록합니다.
{{< /callout >}}

## 이 장의 구성

| 순서 | 섹션 | 내용 |
|-----:|------|------|
| 19.1 | [문제 해결 접근법](/kr/dbms-v2/troubleshooting/troubleshooting/) | 증상 수집, 진단 명령, 로그와 오류 코드 분석 |
| 19.2 | [서버와 연결 문제](/kr/dbms-v2/troubleshooting/server-connection/) | 서버 시작, 원격 접속, 인증 오류 |
| 19.3 | [입력과 적재 문제](/kr/dbms-v2/troubleshooting/item/) | Append와 CSV 가져오기 오류 |
| 19.4 | [쿼리와 성능 문제](/kr/dbms-v2/troubleshooting/performance/) | 느린 쿼리, 빈 결과, 메모리, 트랜잭션 충돌 |
| 19.5 | [백업과 복구 문제](/kr/dbms-v2/troubleshooting/recovery-backup/) | BACKUP, RESTORE, MOUNT, UMOUNT 오류 |
| 19.6 | [Cluster 문제](/kr/dbms-v2/troubleshooting/cluster/) | 노드 상태와 Cluster Edition 오류 |
| 19.7 | [ROLLUP 문제](/kr/dbms-v2/troubleshooting/rollup/) | 집계 지연, 결과 불일치와 재구성 판단 |
| 19.8 | [시계열 SQL 동률 오류 해결](/kr/dbms-v2/troubleshooting/tie-conflict/) | `ERR-02391`, `TIE`, `ROWS`, SQLSTATE `21000` |

[ERR-02392 · 재귀 CTE 입력 제한](/kr/dbms-v2/reference/error-codes/#recursive-input)

TAG와 LOOKUP의 UPDATE, DELETE 조건 오류는 각 테이블 장의 제약, 문제 해결 페이지에서
확인하십시오.

문제를 해결한 뒤에는 원인, 조치, 확인 쿼리와 재발 방지 항목을 운영 기록에 남깁니다.

## DFE · COPY

{{< dbms_since "v9.0.0" >}}

COPY가 COMPLETION_UNKNOWN을 반환하면 재시도 전에 원격 객체를 확인합니다.

[문제 해결과 지원 범위](/kr/dbms-v2/files/export/troubleshooting/) · [COPY TO FILE](/kr/dbms-v2/sql/syntax/copy-syntax/)
