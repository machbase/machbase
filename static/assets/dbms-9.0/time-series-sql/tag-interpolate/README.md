# Machbase 9.0 Standard Edition · TAG INTERPOLATE JOIN

## 한국어

14.1.4의 예제 1~8과 독립된 실습입니다. 빈 실습 DB에서 실행하세요. DOC_GAP_CLOCK, DOC_GAP_SENSOR,
DOC_GAP_CASE, DOC_GAP_NULL, DOC_GAP_POINT, DOC_GAP_HISTORY 중 기존 테이블이 있으면 다른 이름을
사용합니다. CREATE가 실패하면 즉시 중단하고 정리 SQL도 실행하지 마세요.

1. 01로 준비하고 02~07을 순서대로 한 번씩 실행합니다. 06은 경계값을 검사하고 임시 LOG 테이블을
   삭제합니다. 07은 태그 C에 중복 관측을 추가하므로 재실행하려면 09로 정리한 뒤 01부터 시작합니다.
2. 선택 실습 08은 독립 실행합니다. DB 서버의 빈 `/srv/dfq/tag-interpolate`에 ZIP을 풀고
   서버 프로세스의 파일 읽기 권한과 사용자 계정의 READ 권한을 확인합니다. 다른 경로를 쓰면
   08의 CSV 경로를 바꿉니다. 20,000행을 생성하고 계획과 값을 확인한 뒤 자체 테이블을 삭제합니다.
3. 09는 01에서 만든 테이블만 삭제합니다. 중간에 멈췄다면 이 실습에서 생성한 객체를 확인한 뒤
   정리합니다. 한 번에 한 문장씩 실행하세요.

## English

Use a fresh lab database. This lab is separate from examples 1–8. Check the six DOC_GAP_ names
above. Stop on any CREATE error and do not run cleanup against existing objects. Run 01 followed
by 02–07 once, then 09. Script 07 adds duplicate readings for tag C. Script 06 cleans up its own
LOG tables. Optional script 08 runs independently. Extract to an empty `/srv/dfq/tag-interpolate`
on the DB server or change the CSV path. Grant file and directory READ access. Script 08 creates
and drops its own tables. Run one statement at a time.

## 日本語

例 1〜8 とは独立した実習です。空の実習用 DB で上記6つの DOC_GAP_ 名が未使用か確認します。
CREATE に失敗した場合は中断し、既存テーブルを削除しないでください。01、02〜07 を各1回実行し、
09 で片付けます。06 は一時 LOG テーブルを削除し、07 はタグ C に重複観測を追加します。
任意の 08 は単独で実行します。DB サーバーの空の `/srv/dfq/tag-interpolate` に展開するか CSV の
パスを変更し、ファイルとディレクトリの読み取り権限を確認します。08 は実習用テーブルを作成・削除します。
1文ずつ実行してください。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS --timezone +0900 -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS --timezone +0900 -f 02-basic.sql
```

| Script | Expected values |
|---|---|
| 01-setup.sql | 2 reference times, 4 observations |
| 02-basic.sql | 2s → 12, 23. 1s → NULL, NULL |
| 03-explain.sql | PROBES=6 RHS_ROWS=4 with endpoint range access |
| 04-prefilter.sql | Wide bounds → 12, 23. Narrow bounds → NULL, NULL. The last two queries compare provenance |
| 05-nearest.sql | NEAREST → 10, 20. INTERPOLATE → 12, 23 (2s) or NULL, NULL (1s) |
| 06-boundaries.sql | Exact match → 10. Other cases → NULL |
| 07-tie.sql | FIRST → 12. LAST → 13 |
| 08-performance.sql | 20,000 rows. NEAREST → 9999. Both interpolations → 10000 |
| 09-cleanup.sql | Drop DOC_GAP_SENSOR and DOC_GAP_CLOCK |
