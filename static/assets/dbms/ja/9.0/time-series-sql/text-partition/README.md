# Machbase 9.0 Standard Edition · TEXT のパーティションキー

実習専用の DB でファイルごとに独立して実行します。01～06 と 08 はテーブルを作成し、最後に削除します。
`DOC_TOPIC`、`DOC_MQTT`、`DOC_DEVICE`、`DOC_RANK`、`DOC_BAD_KEY` がすでにある場合は、
対象ファイル内で未使用の名前に変更してください。CREATE に失敗したら中断します。
07 はファイルのみを読み取ります。

| ファイル | 確認する結果 |
|---|---|
| 01-basic.sql | ID 順の直前 ID は NULL、NULL、1、2。最終ソートだけを変えると ID は 1、3、2、4。|
| 02-cast-comparison.sql | VARCHAR(4) は NULL、1、2、3。VARCHAR(5) と TEXT は NULL、NULL、1、2。|
| 03-mqtt.sql | ライン別の温度変化量は NULL、NULL、2、5。|
| 04-composite.sql | キーの順序を変えても結果は同じ。TRIM 後、3 行目は 1 行目を参照。|
| 05-window-functions.sql | 5 行目の行番号は 3、RANK は 3、DENSE_RANK は 2。|
| 06-rows.sql | 移動平均は 25、80、26、82.5。|
| 07-dfq.sql | CSV と JSON の直前値は NULL、NULL、25、80。ファイル別の行番号は 1、1、2、2。左右の間隔は 5 ms、8 ms。|
| 08-errors.sql | 1 文ずつ実行します。4 つの SELECT で ERR-02353 を確認してから最後の DROP を実行します。|

07 は DB サーバー上の空の `/srv/dfq/text-partition` に ZIP を展開します。
場所を変えた場合は SQL のパスも変更します。サーバーのファイルアクセス権と DB ユーザーの READ 権限が必要です。
そのほかのファイルはクライアント側で読みます。展開先のディレクトリで次のように実行します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-basic.sql
```
