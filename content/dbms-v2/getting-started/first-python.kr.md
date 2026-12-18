---
type: dbms-v2
toc: true
title: Python으로 센서별 통계 읽기
weight: 33
description: SQL에서 센서별로 요약한 두 행만 Python으로 받아 출력합니다.
nextstep: connect/python
---

[두 모터의 변화량 실습](/kr/dbms-v2/getting-started/first-query/)까지 마친 후 같은 DB에 접속하세요.
실습 파일은 Python 3과 `connect` 인터페이스를 제공하는 [Machbase Python API](/kr/dbms-v2/connect/python/)를 사용합니다.

## 환경 준비

Linux와 macOS에서는 다음과 같이 실습 디렉터리에 가상 환경을 만듭니다.

```bash
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install machbaseapi
```

Windows 명령 프롬프트에서는 아래와 같이 준비합니다.

```bat
py -m venv .venv
.venv\Scripts\activate.bat
python -m pip install machbaseapi
```

제품 배포본의 SDK를 사용한다면 [SDK 설치 안내](/kr/dbms-v2/connect/python/)에서 서버와의 호환성을 확인하세요.
실습용 사용자에게 `V2_TEMPS` 조회 권한이 필요합니다.

## 프로그램 실행

[temperatures.py](/assets/dbms-v2/start/temperatures.py)를 저장합니다. 비밀번호는 실행할 때 입력합니다.
아래 코드는 기본 DB에서 테이블을 만든 계정으로 조회하는 예제입니다.
기본값은 로컬 주소 `127.0.0.1`, 포트 `5656`, 계정 `SYS`입니다.
실습에 사용한 값과 다른 항목을 각각 `MB_HOST`, `MB_PORT`, `MB_USER`로 지정하세요.

앞서 `USE`로 다른 논리 DB를 선택했어도 이 프로그램은 새 연결을 만듭니다.
[논리 DB 선택](/kr/dbms-v2/operations/admin/multi-database/)에서 접속한 DB를 확인하고
실습에 쓴 DB를 선택한 뒤 조회하세요. 테이블 이름을 바꿨다면 프로그램과 정리 파일도 수정합니다.

```python
from contextlib import closing
from getpass import getpass
import os
from machbaseAPI import connect

with closing(connect(
    host=os.getenv("MB_HOST", "127.0.0.1"),
    port=int(os.getenv("MB_PORT", "5656")),
    user=os.getenv("MB_USER", "SYS"),
    password=getpass("Machbase password: "),
)) as con:
    with closing(con.cursor(dictionary=False)) as cur:
        cur.execute("""
            SELECT name, COUNT(*), MIN(value), MAX(value)
            FROM V2_TEMPS
            GROUP BY name ORDER BY name
        """)
        for name, count, low, high in cur.fetchall():
            print(name, count, low, high)
```

Linux와 macOS에서는 `python3 temperatures.py`, Windows에서는 가상 환경을 활성화한
명령 프롬프트에서 `python temperatures.py`로 실행합니다. 다섯 건을 모두 입력했다면 다음 두 행을 출력합니다.

```text
motor-A 3 31.0 35.0
motor-B 2 22.0 28.0
```

출력은 차례로 태그 이름, 측정 건수, 최저 온도, 최고 온도입니다.
A만 보인다면 두 번째 실습의 INSERT를 실행했는지, 다른 서버에 연결했는지 먼저 확인하세요.
`fetchall()`은 이처럼 결과가 작은 경우에 사용합니다. 원본 이력이 크면 [분할 읽기](/kr/dbms-v2/files/read/clients/)를 사용하세요.

## 실습 정리

커서와 연결은 `closing` 블록을 벗어날 때 닫힙니다.
확인이 끝나면 [정리 SQL](/assets/dbms-v2/start/finish-sensor.sql)을 검토해 이 실습에서 만든 테이블만 삭제합니다.
