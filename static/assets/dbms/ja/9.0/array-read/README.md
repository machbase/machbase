# DBMS 9.0 · 数値配列と READ の結合

Standard Edition の実習専用 DB を使います。

1. `anchors.csv`、`payload.jsonl`、`bad-payload.jsonl`、`ticks.csv` を DB サーバーの
   `/srv/dfq/array-read/` に置きます。別の場所なら SQL ファイルのパスを変更します。
   DB ユーザーには対象ディレクトリの READ 権限が必要です。
2. 次の練習用テーブルが存在しないことを確認します。各例は作成したテーブルを最後に削除します。
   `M89_ARRAY_LAB`, `M89_READ_HISTORY`, `M89_READ_TAG`, `M89_READ_TICKS`, `M89_ARRAY_PY`
3. `machsql -f array.sql` と `machsql -f read-join.sql` を実行します。接続先、アカウント、
   ポートはそれぞれ `-s`、`-u`、`-P` で指定します。

`array.sql` の（ID、長さ、マスク）は (1, 3, 05)、(2, 0, 空の BINARY)、
(3, NULL, NULL)、(4, 1, 00) です。CAST の長さは 2 です。疎配列は長さが 65,536、
最後の値が −3 です。stride 2 のスライスの 2 番目の値は 30 です。

`read-join.sql` の 2 つの JOIN の結果は（観測 ID、保存 ID、長さ）の順に
(1, 1, 3)、(2, 2, 0)、(3, NULL, NULL) です。ASOF には出所の JSON 列もあります。
JSONL の長さは 3、0、NULL です。

`relative-join.sql` は VIEW で整数の tick をナノ秒に変換して TAG の時刻と結合します。
両結果の TARGET_NS は 1700000000000000001 で、保存 ID は 101 と NULL です。

`array-errors.sql` は意図的なエラーだけを集めたファイルです。1 文ずつ実行し、宣言の上限、
添字、stride、READ リスト長、READ 要素の変換の診断を確認します。

配列拡張のネゴシエーションに対応する Machbase Python SDK があれば、次のコマンドで
長さ 0、1、1,024、1,025、65,536 の配列と NULL 配列のバインドと取得を確認できます。

```bash
export M89_HOST=127.0.0.1 M89_PORT=5656 M89_USER=SYS
read -rsp '実習用 DB のパスワード  ' M89_PASSWORD
export M89_PASSWORD
python3 python-array.py
unset M89_PASSWORD
```
