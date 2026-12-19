# Machbase 9.0 Standard Edition · SELECT / OVER

実習用 DB に `DOC_LAG_SENSOR` と `DOC_MQTT` がないことを確認します。CREATE に失敗したら中断します。
既存のテーブルは削除しないでください。1 文ずつ実行し、`expected.json` と照合します。

- 01 で準備し、02～07 を実行します。02 の直接計算と 07 のサブクエリの結果を比較します。
  旧サーバーでは 01 → 07 → 10 の順で実行します。
- 08 は独立した実習で、`DOC_MQTT` を作成し最後に削除します。
- 09 は意図的にエラーを起こす例です。各文を個別に実行して診断を確認します。
  確認後に 10 で 01 のテーブルを削除します。
- 11 はテーブルを使わずにファイルを読みます。別の TEXT パーティション実習 ZIP を DB サーバーの
  `/srv/dfq/text-partition` に展開し、ファイルとディレクトリの読み取り権限を確認します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-delta.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 07-compatible.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 10-cleanup.sql
```
