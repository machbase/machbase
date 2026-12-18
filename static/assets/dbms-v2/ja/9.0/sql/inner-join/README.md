# Machbase 9.0 Standard Edition · INNER JOIN

実習用 DB で `P169U_H`、`P169U_S`、`P169U_A` が未使用か確認します。
CREATE に失敗したら中断し、既存表に INSERT や DROP を実行しないでください。各文を順番に 1 回だけ実行します。

1. 01 はテーブルを 3 つ作成し、各テーブルに 1 行ずつ入力します。
2. 02 と 03 は先に結合したテーブルを参照します。04 は 02 と同じ条件で
   テーブルをコンマで列挙します。両者の結果を比較してください。
3. 05 は H に 2 行追加し、先の入力を変更するため、02～04 を終えてから実行します。
4. 06 は実習の 3 つのテーブルとデータを削除します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-multiple-join.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 03-composite.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-compatibility.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 05-self-join.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 06-cleanup.sql
```

| ファイル | 期待結果（expected.json） |
|---|---|
| 02 | ID = 1 |
| 03 | ID = 1, S_KEY = 10, A_KEY = 9 |
| 04 | ID = 1 |
| 05 | 各区間の両端を含む 7 行 |
