---
type: dbms
title: 외부 저장소 등록 · EXTERNAL STAGE
weight: 20
toc: true
description: "관리할 계정을 정하고 서버 디렉터리를 등록합니다. 위치 교체, 이름 변경과 등록 해제의 차이를 확인합니다."
nextstep: stage/storage
aliases:
  - /dbms/files/stage/manage/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

**누가 파일을 관리합니까?** 파일만 사용하게 하려면 SYS가 소유하고 필요한 권한을 부여하세요. 팀에서 직접 이름과 이용자를 관리하려면 SYS가 팀 계정을 소유자로 지정합니다.

## 소유자를 지정해 등록 {#owner}

다음은 [센서 실습](/kr/dbms/stage/quick-start/)과 독립된 예입니다. 서버에 `/srv/analyst/inbox`를 만들고
`upload.csv`를 둡니다. SYS가 기존 계정 ANALYST를 소유자로 지정합니다.

```sql
CREATE STAGE ANALYST.INBOX
    LOCATION '/srv/analyst/inbox'
    READ WRITE
    COMMENT 'Daily CSV';
DESC STAGE ANALYST.INBOX;
```

ANALYST로 접속하면 별도 `GRANT` 없이 다음 두 문장을 실행할 수 있습니다. 소유한 STAGE는 이름 앞의 `ANALYST.`를 생략할 수 있습니다.

```sql
SELECT * FROM '@INBOX/' ORDER BY RELATIVE_PATH;
SELECT * FROM READ('@INBOX/upload.csv', 'header=true') LIMIT 5;
```

- 이름은 인스턴스 전체에서 소유자별로 유일합니다. 소유자와 STAGE 이름에는 따옴표를 쓰지 않습니다.
- `LOCATION`은 서버에서 접근 가능한 기존 절대 디렉터리, 로컬 `file://` 주소 또는 [원격 기준 주소](/kr/dbms/stage/storage/)입니다.
- `IF NOT EXISTS`는 동명 STAGE의 기존 위치와 권한을 유지합니다. 배포 후 `DESC STAGE`로 실제 위치를 확인하세요.

## 이름만 변경할 때 {#rename}

SYS 또는 소유자가 실행합니다. 권한과 STAGE ID는 유지됩니다. 이름을 참조하는 애플리케이션의 SQL도 바꾸세요.

```sql
ALTER STAGE ANALYST.INBOX RENAME TO DAILY_INPUT;
DESC STAGE ANALYST.DAILY_INPUT;
```

## 위치를 옮길 때 {#move}

1. SYS가 새 위치와 프로필을 별도 이름으로 등록합니다.
2. 필요한 [접근 권한](/kr/dbms/stage/privileges/)을 부여하고 실제 사용자로 목록과 표본을 확인합니다.
3. 뷰와 애플리케이션을 새 경로로 바꾸고 열린 커서를 닫습니다. 사용 중인 STAGE나 뷰가 의존하는 STAGE는 이름 변경과 등록 해제가 거부됩니다.
4. 더 이상 사용하지 않는 등록만 해제합니다.

```sql
DROP STAGE IF EXISTS ANALYST.DAILY_INPUT;
```

`upload.csv`는 남습니다. 같은 이름을 다시 만들면 새 ID가 할당되며 예전 권한은 복원되지 않습니다. 계정을 삭제하기 전에 소유한 STAGE도 정리하세요.

[CREATE · ALTER · DROP 문법](/kr/dbms/sql/syntax/stage-syntax/#create)
