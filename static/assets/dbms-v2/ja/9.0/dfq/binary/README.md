# Machbase 9.0 Standard Edition · READ BINARY

## 画像を取り出して検証する

1. DB サーバーの空の `/srv/dfq/binary` に ZIP を展開します。別の場所を使う場合は、
   各 SQL のパスを変更し、Python では `--root` でサーバー側の場所を指定します。
   サーバープロセスのファイル読み取り権限と DB ユーザーのディレクトリ READ 権限が必要です。
2. `01-mcap-binary.sql` から `04-formats.sql` までを machsql で実行します。
   `frame.mcap` の最初のメッセージフィールドは 4 バイトのテスト値です。`robot.mcap` には
   320 × 240 の JPEG 添付と JPEG、PNG のカメラメッセージがあります。大きな BINARY は
   16 進数で表示されます。原本は `samples/front.jpg` と `samples/rear.png` です。
3. Python 3.10 以上と Machbase 9.0 用 Python SDK を使用します。クライアントが別の機器なら、
   そちらにも ZIP を展開します。展開先で次のコマンドを実行します。

```bash
python3 -m pip install -r requirements.txt
python3 extract_images.py attachment --name front.jpg
python3 extract_images.py topic --limit 0
python3 verify_binary.py --images images
```

既定値は `--host 127.0.0.1 --port 5656 --user SYS` です。必要なオプションを各コマンドに追加します。
パスワードはプロンプトで入力します。別の MCAP では `--file` にサーバーの絶対パス、
`--topic` に CompressedImage トピックを指定します。添付名が重複するときは `--log-time` に
記録時刻をナノ秒で指定します。既定では 1 枚、`--limit 0` ではすべてを抽出します。既存ファイルは
保護されるので、再実行時は `--out` に新しいディレクトリを指定し、検証の `--images` にも同じ場所を渡します。

`images/attachment-0001.jpg` と `images/topic-0001.jpg` は各 10,016 バイト、
`images/topic-0002.png` は 2,672 バイトです。検証スクリプトはファイルと DB 結果をバイト単位で比較します。
`--images` を省略すると DB 結果とサンプルだけを比較します。LeRobot の例には steps だけが含まれます。

## 追加の確認

4. 任意の `05-insert.sql` は、テーブルを作成・削除できる実習用 DB で実行します。
   `DOC_CAMERA` が存在しないことを確認し、作成に失敗したら中断します。保存結果は 2 行で、
   最小 2,672 バイト、最大 10,016 バイトです。
5. `06-errors.sql` は Parquet LIST 全体の変換と数値配列の上限超過のエラーを確認します。
   正常な実習とは分けて 1 文ずつ実行します。
