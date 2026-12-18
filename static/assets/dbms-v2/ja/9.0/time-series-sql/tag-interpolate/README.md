# Machbase 9.0 Standard Edition · TAG INTERPOLATE JOIN

例 1～8 とは独立した実習です。空の実習用 DB で次のテーブル名が未使用か確認します。

- `DOC_GAP_CLOCK`, `DOC_GAP_SENSOR`, `DOC_GAP_CASE`
- `DOC_GAP_NULL`, `DOC_GAP_POINT`, `DOC_GAP_HISTORY`

既存の名前がある場合は、関連するすべての SQL で実習用の名前を変えます。1 文ずつ実行してください。
CREATE に失敗したら中断し、後片付け用 SQL も実行しないでください。

1. 01 の後、02～07 を順番に 1 回ずつ実行します。06 は境界値を確認して一時 LOG テーブルを
   削除します。07 はタグ C に重複する測定を追加します。繰り返すには 09 で後片付けしてから
   01 からやり直します。
2. 任意の 08 は単独で実行します。DB サーバー上の空のディレクトリ
   `/srv/dfq/tag-interpolate` に ZIP を展開するか、08 の CSV パスを変更します。サーバー側の
   ファイル読み取り権限とユーザーの READ 権限を確認してください。08 は 20,000 行を読み込み、
   計画と値を確認した後に専用テーブルを削除します。
3. 09 は 01 で作成したテーブルを削除します。途中で止めた場合は、今回の実習で作成した
   オブジェクトを確認してから削除します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS --timezone +0900 -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS --timezone +0900 -f 02-basic.sql
```

| ファイル | 期待値 |
|---|---|
| 01-setup.sql | 基準時刻 2 件、観測 4 件 |
| 02-basic.sql | 2s → 12, 23. 1s → NULL, NULL |
| 03-explain.sql | 端点の範囲探索で PROBES=6、RHS_ROWS=4 |
| 04-prefilter.sql | 広い範囲 → 12、23。狭い範囲 → NULL、NULL。最後の 2 つで出所を比較 |
| 05-nearest.sql | NEAREST → 10, 20. INTERPOLATE → 12, 23 (2s), NULL, NULL (1s) |
| 06-boundaries.sql | 完全一致 → 10。その他 → NULL |
| 07-tie.sql | FIRST → 12. LAST → 13 |
| 08-performance.sql | 20,000 行。NEAREST → 9999。2 つの補間クエリ → 10000 |
| 09-cleanup.sql | DOC_GAP_SENSOR と DOC_GAP_CLOCK を削除 |
