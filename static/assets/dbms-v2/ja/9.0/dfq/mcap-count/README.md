# Machbase 9.0 Standard Edition · MCAP COUNT(*)

DB サーバー上の空のディレクトリ `/srv/dfq/mcap-count` に ZIP を展開します。
別の場所に展開した場合は SQL 内の絶対パスも変更します。サーバープロセスのファイル読み取り権限と
DB ユーザーのディレクトリ READ 権限を確認します。この実習の SQL はファイルを読むだけです。

- `frame.mcap` は `frame.zip` と同じ 811,715 バイトの原本です。
- `nullable.mcap` は reading が 10、NULL、30 の JSON メッセージを含みます。
- `topics.mcap` は左右のモーターのメッセージをそれぞれ 2 件含みます。
- `invalid-length.mcap` はエラー確認専用です。コンテナと CRC は有効ですが、CDR 配列の宣言長と
  データの長さが異なります。通常のデータとは分けてください。

01～05 を順に実行し、06 は 1 文ずつ実行します。06 の最初の文はエラーになるのが正常です。
最後の文で正常なファイルをもう一度読みます。

| ファイル | 文の順に確認する結果 |
|---|---|
| 01-count.sql | 201, 201, (3, 2) |
| 02-decode.sql | 201, 201, 201 |
| 03-filter.sql | 0, 200, 200, 201 |
| 04-explain.sql | クエリごとに READ_INPUT.source_bytes と decoded_bytes を確認 |
| 05-topic.sql | /motor/left = 2, /motor/right = 2 |
| 06-errors.sql | CORRUPT_DATA, 1, 1, 201 |

```bash
cd /srv/dfq/mcap-count
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-count.sql
```

SHA-256 (`frame.mcap`) `33185303cf80587836b003ac993d7ceecdacfc84e794f45a96fe9b62e1ad3eb7`
