# Machbase 9.0 Standard Edition · SPLICE JOIN

共通実習とは別のテーブルを使います。新しい実習用 DB で次の 6 つの名前が未使用か確認します。
作成に失敗したら中断し、既存テーブルに INSERT や DROP を実行しないでください。

- 01 → 02 → 05 の順に実行します。01 は `splice4719_a` と `splice4719_b` を作成します。
  02 は 2 つのセンサーの状態を取得し、05 はその 2 表だけを削除します。
- 03 は `T4373_SPI_L` と `T4373_SPI_R` で元の ID と時刻を比較します。
  04 は `T4373_SPP_L` と `T4373_SPP_R` で同時刻の測定を組み合わせます。
  03 と 04 はそれぞれ準備と後片付けを含むため単独で実行できます。
- 02 の入力は 10、13、20、23 ミリ秒、出力はナノ秒です。03 と 04 の入力もナノ秒です。
  `expected.json` で `ordered` が false の場合、順序だけを無視し、重複を含む全行を照合します。

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-single-key.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 05-cleanup.sql
```
