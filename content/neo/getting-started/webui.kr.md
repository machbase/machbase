---
title: 웹 UI
type: docs
weight: 15
toc: true
---

## 로그인

웹 브라우저를 열고 [http://127.0.0.1:5654/](http://127.0.0.1:5654/)로 이동해 주십시오. 기본 계정인 **ID** `sys`, **비밀번호** `manager`로 로그인할 수 있습니다.

> machbase-neo가 원격 머신에서 실행 중이라면 [시작과 종료](../start-stop) 문서를 참고하여 원격 접속을 허용해 주십시오.

{{< figure src="/images/web-login.png" width="600" >}}

로그인한 뒤에는 [SQL 에디터](/kr/neo/getting-started/sql-editor/)에서 쿼리를 실행하고 결과를 확인할 수 있습니다.

## 비밀번호 변경

보안을 위해 원격 접속을 활성화하기 전에 기본 비밀번호를 변경하시기를 권장드립니다.

1. 왼쪽 아래 메뉴에서 "Change password"를 선택해 주십시오. {{< neo_since ver="8.0.20" />}}

{{< figure src="/neo/getting-started/img/change_passwd_ui.jpg" width="203px" >}}

2. 대화 상자에서 새 비밀번호를 입력한 뒤 한 번 더 입력하여 확인해 주십시오.

{{< figure src="/neo/getting-started/img/change_passwd_ui2.jpg" width="342px" >}}

### SQL

{{< figure src="/neo/getting-started/img/change_passwd.jpg" width="800px" >}}

```sql
ALTER USER sys IDENTIFIED BY new_password;
```

### 명령줄

```sh
machbase-neo shell "ALTER USER SYS IDENTIFIED BY new_password"
```

{{< callout type="info" emoji="❗️">}}
**Escape from OS shell**<br/>
명령줄에서 비대화형 모드로 SQL 구문을 실행할 때는 운영체제 셸의 특수 문자를 반드시 이스케이프해야 합니다.
예를 들어 `machbase-neo shell select * from table`과 같이 따옴표 없이 실행하면
`*`가 bash(또는 zsh)에서 "모든 파일"을 의미하도록 해석됩니다.
같은 이유로 `\`, `!`, `$`, 따옴표도 주의해서 사용해야 합니다.
<br/>
또는 neo-shell 대화형 모드를 사용할 수 있습니다.
`machbase-neo shell`을 실행하면 `machbase-neo >>` 프롬프트가 표시되며,
이 대화형 모드에서는 추가로 셸 이스케이프를 할 필요가 없습니다.
{{< /callout >}}

## 새 탭에서 작업 고르기 {#new-tab}

로그인 후 **+**로 새 탭을 엽니다. **Create New**에서 결과를 볼 도구를 선택하세요.
이전 UI에서는 같은 도구가 큰 아이콘으로 표시됩니다.

![새 탭에서 대시보드, SQL 또는 TQL 시작하기](/images/neo/create-new.png)

- [Dashboard](/kr/neo/getting-started/first-dashboard/)는 여러 차트를 한 화면에 배치합니다.
- [SQL](/kr/neo/getting-started/sql-editor/)은 테이블을 조회합니다. [TQL](/kr/neo/processing/)은 데이터를 읽어 가공하고 출력합니다.
- [Tag Analyzer](/kr/neo/analysis/)는 특정 시간 구간을 비교합니다. Worksheet에서는 설명과 실행 코드를 함께 기록합니다.
- **Server Pulse**가 보이는 버전에서는 **Open as dashboard**로 [서버 메트릭](/kr/neo/operations/metrics/)을 확인할 수 있습니다.
