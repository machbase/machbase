# Machbase Neo 매뉴얼 화면 검수

[한국어](http://localhost:12345/kr/neo/) · [English](http://localhost:12345/neo/) · [日本語](http://localhost:12345/ja/neo/)

로컬 미리보기의 첫 화면과 기능별 본문을 확인하는 순서입니다.
[빌드와 검사 방법](../../tools/neo/README.md)에서 확인 명령을 볼 수 있습니다.

## 화면별 확인 순서

| 동작 | 확인할 내용 | 화면 |
|---|---|---|
| 시작하기와 다운로드 | 산업용 로봇 사진, 최신 버전, 설치와 연결, 처리와 시각화로 연결되는 작업 카드 여섯 개 | [한국어](../../static/images/neo/review/home-kr.png) · [영어](../../static/images/neo/review/home-en.png) · [일본어](../../static/images/neo/review/home-ja.png) |
| [HTTP 쿼리](http://localhost:12345/kr/neo/api-http/query/) | Python 탭 선택 후 다른 언어별 예제 그룹의 선택 상태, 코드 복사, 표의 가로 스크롤 | [데스크톱](../../static/images/neo/review/query-kr.png) · [모바일](../../static/images/neo/review/query-mobile.png) |
| [TQL](http://localhost:12345/kr/neo/tql/) | 왼쪽 아래의 언어 선택기와 현재 페이지, 밝은 모드와 어두운 모드 전환 | [일본어 메뉴](../../static/images/neo/review/menu-ja.png) · [다크 모드](../../static/images/neo/review/tql-dark.png) |
| [차트](http://localhost:12345/kr/neo/tql/chart/) | 차트 카드를 선택해 예제로 이동하고 줄 번호 없이 코드를 복사 | [갤러리](../../static/images/neo/review/charts.png) |
| 검색 | `Ctrl+K` 또는 `⌘+K`로 `MQTT` 검색. 이어서 `V$INSERT_ERRORS`를 입력하고 전체 매뉴얼로 바꿔 같은 검색어로 DBMS 참조 확인 | [검색 창](../../static/images/neo/review/search-en.png) |

## SQL 안내 통합

- 첫 화면과 왼쪽의 **SQL DBMS(통합) ↗** 링크는 [통합 SQL 레퍼런스](http://localhost:12345/kr/dbms/sql/)로 이동합니다.
  다른 언어에서도 같은 언어의 레퍼런스가 열립니다.
- **시작하기 → SQL 에디터**에서는 [실행과 결과 확인](http://localhost:12345/kr/neo/getting-started/sql-editor/),
  Named Args, 차트, CSV 다운로드와 에디터 단축 명령을 확인할 수 있습니다.
- 검색 창에서 `SQL`을 입력하면 Neo에서는 에디터 안내가, 전체 매뉴얼에서는 통합 SQL 레퍼런스가 먼저 표시됩니다.
- [이전 Named Args 링크](http://localhost:12345/kr/neo/sql/#named-args-사용)와
  [이전 TAG 통계 링크](http://localhost:12345/kr/neo/sql/tag-stat/)로 각각 새 페이지의 해당 절을 확인합니다.
  이전 HTML 8개와 절 136개씩 총 432개 주소를 대상으로 검사했습니다.

## 확인 범위

- 기존 Neo 230쪽에서 SQL 문서 8쪽을 통합하고 에디터 사용법 1쪽을 추가했습니다.
  언어별 223쪽, 총 669쪽의 HTML 경로와 Markdown을 대조합니다.
  초안은 공개 검사에서 제외합니다.
- 세 언어의 코드 블록 6,420개, 탭 그룹 285개, 탭 942개, 수식 60개와 Mermaid 도식 24개를 점검합니다.
  같은 문서의 절을 다른 두 언어로 바꾸는 연결은 9,954건입니다.
- 기존에 누락된 타이머 아이콘 4개와 액체 차트 GIF 2개를 저장소 이력에서 복원했습니다.
  세 언어에서 해당 파일을 참조하는 곳은 총 21곳입니다.
- 쇼케이스는 기존 YouTube 링크를 유지합니다. 외부 썸네일을 가져올 수 없을 때에도 카드 제목과
  영상 링크를 사용할 수 있습니다. 자동 검사는 외부 동영상의 실제 재생까지 보장하지 않습니다.
- 첫 화면 사진은 [KUKA Roboter GmbH, Bachmann의 주조 공정 로봇](https://commons.wikimedia.org/wiki/File:Automation_of_foundry_with_robot.jpg)입니다.
  저자와 사용 조건은 [사진 정보](../../data/dbms/photos.yaml)에서 확인할 수 있습니다.

![Machbase Neo 한국어 첫 화면](../../static/images/neo/review/home-kr.png)
