# Machbase 9.0 Standard Edition · COUNT / SUM / OVER

共通の ROWS 実習とは別に、空の実習用 DB を使用します。
`DOC_WIN4718`、`measurements`、`WIN4718` の名前が未使用か確認します。既存のテーブルがある場合は
関連ファイル内で実習用の名前をすべて変更します。CREATE に失敗したら中断し、既存のテーブルは削除しないでください。

1. 01 を 1 回だけ実行し、02～04 を比較します。最後に 07 で `DOC_WIN4718` を削除します。
2. 05 は独立した実習です。`measurements` を作成し、絞り込みの位置による違いを確認してから削除します。
3. 任意の 06 は CSV を読み取ります。DB サーバー上の空の
   `/srv/dfq/window-aggregate` に ZIP を展開するか、06 のパスを変更します。ファイルの読み取り権限と
   ユーザーの READ 権限を確認します。`WIN4718` に 10,000 行を入力し、5,011 行に絞った
   クエリ 3 つを実行してから削除します。EXPLAIN FULL は実際にクエリを実行します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-count.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 03-running-sum.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-rows-range.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 07-cleanup.sql
```

| ファイル | 期待結果（ID 順） |
|---|---|
| 02-count.sql | total_rows = 6, n_rows = 4/2, n_values = 3/1 (A/B), running_count = 1, 2, 3, 4, 1, 2 |
| 03-running-sum.sql | 5, 12, 15, 15, NULL, 9 |
| 04-rows-range.sql | by_row = 5, 12, 15, 15, NULL, 9. by_tick = 5, 15, 15, 15, NULL, 9 |
| 05-filter.sql | sample_id 100 → 先に絞ると 5、集計後に絞ると 15 |
| 06-explain.sql | LAG、SUM、COUNT ごとに CURSOR_FETCH_WINDOW_SORT と ACCUM(ms) を比較 |
