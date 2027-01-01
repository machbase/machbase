---
type: dbms
title: "파일 복사·이동·삭제"
weight: 60
toc: true
description: "원본을 그대로 복사하고, 경로를 바꾸고, 확인한 파일 하나를 삭제합니다."
nextstep: stage/directory-actions
---

{{< dbms_since "v9.0.0" >}} Standard Edition

`file://`는 [machsql PUT·GET](/kr/dbms/reference/command-line-tools/machsql/#transfer-paths)에서 **클라이언트** 경로이고, [ALTER STAGE … COPY FILE](/kr/dbms/stage/file-actions/#paths)에서는 **DB 서버** 경로입니다.

매일 들어오는 CSV의 원본은 보관하고 사본으로 작업해 보겠습니다. [백업 실습](/kr/dbms/stage/backup/#prepare) 3단계의 B로 실행합니다. 아래에서는 사본만 변경합니다.

## 1. 사본 만들기 {#copy}

```sql
ALTER STAGE SYS.DATA COPY FILE '2026/sensor.csv' TO '2026/check.csv';
SELECT RELATIVE_PATH, SIZE_BYTES FROM '@SYS.DATA/2026/' ORDER BY RELATIVE_PATH;
```

두 파일의 크기가 같습니다. 확장자만 바꿔도 바이트, 압축, 문자 인코딩은 그대로입니다. 실제 형식 변환에는 [DFE](/kr/dbms/files/export/conversion/)를 사용하세요.

## 2. 같은 폴더에서 이름을 바꾼 뒤 루트로 이동 {#rename}

```sql
ALTER STAGE SYS.DATA RENAME FILE '2026/check.csv' TO '2026/review.csv';
ALTER STAGE SYS.DATA RENAME FILE '2026/review.csv' TO 'review.csv';
SELECT RELATIVE_PATH FROM '@SYS.DATA/' WHERE ENTRY_TYPE = 'FILE';
```

```text
@SYS.DATA/
  2026/check.csv  →  2026/review.csv  →  review.csv
  2026/sensor.csv
```

**두 경로 모두 SYS.DATA 루트에서 시작합니다.** 다른 STAGE로 옮길 때는 대상에 소유자와 최종 파일명까지 씁니다.

```sql
ALTER STAGE SYS.DATA RENAME FILE 'review.csv' TO '@SYS.LAB_BACKUP/review.csv';
SELECT RELATIVE_PATH FROM '@SYS.LAB_BACKUP/' WHERE RELATIVE_PATH = 'review.csv';
```

## 3. 사본 한 개만 삭제 {#drop}

> **삭제 주의** — `WRITE`만 있어도 경로를 아는 파일을 삭제할 수 있습니다. 파일 변경은 `ROLLBACK`으로 되돌릴 수 없습니다.

앞 문장이 모두 성공하고 이번에 옮긴 파일임을 확인한 경우에만 실행하세요. `IF EXISTS`는 파일이 없을 때만 오류를 생략합니다. 권한 오류나 디렉터리 지정 오류는 남습니다.

```sql
ALTER STAGE SYS.LAB_BACKUP DROP FILE IF EXISTS 'review.csv';
```

## 경로 선택 {#paths}

| SQL | 원본 | 대상 |
|---|---|---|
| COPY FILE / RENAME FILE | `'2026/a.csv'` | `'b.csv'`, `'@SYS.LAB_BACKUP/b.csv'` |
| COPY FILE | `'file:///data/lab/import/part-01.csv'` | `'2026/a.csv'` |
| COPY FILE | `'2026/a.csv'` | `'file:///data/lab/export/a.csv'` |

이 SQL의 `file://`는 DB 서버 경로입니다. 공백은 URI에서 `%20`으로 씁니다. 직접 URI는 COPY FILE의 한쪽에만 허용됩니다. 원격 URI는 STAGE에 등록하세요.

로컬과 NAS는 대상 부모 폴더가 필요합니다. 기존 대상, 빈 경로, 루트 자체, 상위 경로 이탈, 와일드카드, 같은 실제 파일을 가리키는 경로는 거부됩니다.

[작업별 권한](/kr/dbms/stage/privileges/#changes) · [부분 성공 복구](/kr/dbms/stage/operations/#partial)

## STAGE 간 경로 {#qualified}

대상뿐 아니라 원본도 명시할 수 있습니다. [Internal 공유 실습](/kr/dbms/stage/internal/)에서 `ALTER STAGE REPORTS COPY FILE '@~/archive/part-01.csv' TO 'part-01.csv';`는 개인 공간에서 REPORTS로 복사합니다. 상대 경로만 쓰면 양쪽 모두 REPORTS 기준입니다. 실제 파일명이 `@`로 시작하면 `./@name/file.csv`처럼 씁니다.
