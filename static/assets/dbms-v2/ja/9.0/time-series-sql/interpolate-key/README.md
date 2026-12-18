# Machbase 9.0 Standard Edition · INTERPOLATE JOIN

共通の時系列実習とは別に実行できます。新しい実習用 DB で次のテーブル名が未使用か確認してください。
`REQUESTS4720`、`OBSERVATIONS4720`、`KEYS4720` の 3 つです。CREATE に失敗したら中断します。
既存のテーブルを削除しないでください。

## 工場と機器の組み合わせで照合

01 → 02 → 04 の順に実行します。01 で作成する 2 つの入力テーブルを使って、
02 で工場番号と機器番号の両方を比較します。ID 順に 20、30、NULL が返ります。04 で 01 の 2 表だけを削除します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-mixed-key.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 04-cleanup.sql
```

## 入力からキーを計算する

03 は単独で実行します。DB サーバー上の空のディレクトリ
`/srv/dfq/interpolate-key` に ZIP を展開します。別の場所なら 03 の CSV パスを変更します。
サーバーのファイル読み取り権限と DB ユーザーのディレクトリ READ 権限を確認してください。
03 は `KEYS4720` を作成し、CSV から入力して検索後に削除します。SEQ は 1 秒ごとに 1 増えます。
全 3,601 行で時刻が完全に一致するので V と SEQ は同じです。`expected.json` と照合してください。
