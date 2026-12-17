# Machbase 9.0 Standard Edition · COUNT / SUM / OVER

## 한국어

14.6의 기존 실습과 별개입니다. 비어 있는 실습 DB에서 DOC_WIN4718, measurements, WIN4718이
미사용 상태인지 먼저 확인하세요. 같은 이름의 테이블이 있으면 관련 파일에서 이름을 모두 바꿉니다.
CREATE 실패 시 실행을 중단하고 기존 테이블을 삭제하지 마세요.

- 01을 한 번 실행한 뒤 02~04를 비교합니다. 마지막에 07로 DOC_WIN4718을 삭제합니다.
- 05는 독립적으로 실행합니다. measurements를 생성하고 필터 위치에 따른 차이를 확인한 뒤 삭제합니다.
- 선택 실습 06은 DB 서버의 빈 `/srv/dfq/window-aggregate`에 압축을 풀고 실행합니다.
  경로가 다르면 06의 CSV 경로를 바꾸세요. 서버의 파일 접근 권한과 사용자의 READ 권한이 필요합니다.
  WIN4718에 10,000행을 입력하고 5,011행으로 제한한 쿼리 세 개를 실행한 뒤 테이블을 삭제합니다.
  EXPLAIN FULL은 실제로 쿼리를 실행합니다.

## English

Use a fresh lab database, separate from the 14.6 samples. Check that DOC_WIN4718, measurements
and WIN4718 are unused. If necessary, rename them throughout the scripts. Stop on CREATE errors
and never drop existing tables. Run 01 once, compare 02–04 and run 07 for cleanup.
Scripts 05 and 06 each create and drop their own table. For optional script 06, extract the archive
to an empty `/srv/dfq/window-aggregate` on the DB server or adjust the CSV path. Grant file access
and directory READ privileges. The script loads 10,000 rows and runs each query on 5,011 rows.
EXPLAIN FULL executes the query.

## 日本語

14.6 の既存実習とは別に、空の実習用 DB で DOC_WIN4718、measurements、WIN4718 が
未使用か確認します。必要なら関連する全ファイルで名前を変更します。CREATE 失敗時は中断し、
既存テーブルを削除しないでください。01 を一度実行して 02〜04 を比較し、最後に 07 で削除します。
05 と 06 は独立して各自のテーブルを作成・削除します。任意の 06 は DB サーバーの空の
`/srv/dfq/window-aggregate` に展開するか、CSV パスを変更します。ファイルへのアクセス権と
ディレクトリの READ 権限を確認します。10,000 行を格納し、5,011 行を対象に各文を実行します。
EXPLAIN FULL は実際に照会を実行します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-count.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 03-running-sum.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-rows-range.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 07-cleanup.sql
```

| Script | Expected result in ID order |
|---|---|
| 02-count.sql | total_rows = 6, n_rows = 4/2, n_values = 3/1 (A/B), running_count = 1, 2, 3, 4, 1, 2 |
| 03-running-sum.sql | 5, 12, 15, 15, NULL, 9 |
| 04-rows-range.sql | by_row = 5, 12, 15, 15, NULL, 9. by_tick = 5, 15, 15, 15, NULL, 9 |
| 05-filter.sql | sample_id 100 → 5 (filter first), 15 (filter after aggregation) |
| 06-explain.sql | Compare CURSOR_FETCH_WINDOW_SORT / ACCUM(ms) for LAG, SUM and COUNT separately |
