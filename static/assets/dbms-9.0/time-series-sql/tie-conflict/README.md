# Machbase 9.0 Standard Edition · ERR-02391 / SQLSTATE 21000

## 한국어

전용 연결에서 한 문장씩 실행합니다. 실습 DB에서 T4724_EVENT와 T4724_TIES가 미사용 상태인지
확인하세요. CREATE 오류가 발생하면 중단하고 기존 테이블에 INSERT나 DROP을 실행하지 마세요.

- 01로 두 테이블을 준비한 뒤 03, 04, 05로 선택값과 누적합을 비교합니다.
- 02의 세 SELECT는 의도적으로 실패합니다. 각 오류 직후 진단을 확인하고 다음 문장을 실행합니다.
- 선택 실습 06은 DETAILED_ERRORS가 OFF인 전용 연결에서 실행합니다. 실패 직후 진단을 확인한 뒤
  같은 연결에서 마지막 OFF 문장을 반드시 실행합니다. POSITION은 위치를 확인할 수 있을 때만 표시됩니다.
- 07은 01에서 만든 두 테이블을 삭제합니다. expected.json은 각 조회의 기대 결과입니다.

## English

Use one dedicated connection and run one statement at a time. Check that T4724_EVENT and
T4724_TIES are unused. Stop on CREATE errors and never insert into or drop existing tables.
Run 01, then 03–05. Each SELECT in 02 intentionally fails. Read diagnostics before the next request.
Run optional script 06 in a session starting with DETAILED_ERRORS OFF. After the expected error,
read diagnostics and execute the final OFF statement in that session. POSITION is optional.
Script 07 drops the two lab tables. See expected.json for results.

## 日本語

専用の接続で1文ずつ実行します。T4724_EVENT と T4724_TIES が未使用か確認し、CREATE が
失敗した場合は中断します。既存テーブルに挿入したり削除したりしないでください。
01 の後に 03〜05 を実行します。02 の3文はエラー確認用です。次の要求の前に診断を確認します。
任意の 06 は DETAILED_ERRORS が OFF の接続で実行します。エラーの診断後に同じ接続で
最後の OFF 文を実行します。POSITION は位置が分かる場合だけ表示されます。
07 は実習テーブルを削除します。期待結果は expected.json にあります。

| SQL | FIRST | LAST |
|---|---:|---:|
| LATEST ON | 301 | 302 |
| NEAREST JOIN | 324 | 325 |
| INTERPOLATE JOIN | 444 | 444.25 |

| ID | ROWS | RANGE |
|---:|---:|---:|
| 301 | 324 | 649 |
| 302 | 649 | 649 |
| 303 | 1133 | 1133 |
