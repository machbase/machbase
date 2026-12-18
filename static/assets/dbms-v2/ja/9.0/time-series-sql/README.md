# 時系列分析 SQL 実習ファイル

Machbase DBMS 9.0 Standard Edition 向けの実習です。正常に終了する SQL 163 件と、
意図的にエラーを発生させる SQL 51 件が含まれます。同名の `TS13_` テーブルがない
実習専用の DB を用意し、最初に `setup.sql` のテーブル名を確認してください。

## SQL を個別に実行する

```bash
machsql -s 127.0.0.1 -u SYS -p MANAGER --timezone +0900 -f setup.sql
machsql -s 127.0.0.1 -u SYS -p MANAGER --timezone +0900 -f joins/asof/01.sql
machsql -s 127.0.0.1 -u SYS -p MANAGER --timezone +0900 -f cleanup.sql
```

ポートには `-P`、実習用アカウントには `-u` と `-p` を環境に合わせて指定します。
`setup.sql` は 1 回だけ実行します。作成に失敗したら既存オブジェクトを確認し、別の空の DB でやり直します。
`cleanup.sql` は実習テーブルを削除するため、作業を終えてから実行します。
保存すべきデータがある DB では実行しないでください。

新しい実習用 DB では、`all-normal.sql` だけで準備、正常なクエリの実行、後片付けまで行えます。
`setup.sql` をすでに実行した DB では実行しないでください。意図的なエラー例は一括実行の対象外です。
該当する例には `examples.json` の `error` に値があります。

## ファイルの内容

- `setup.sql` で作成・入力し、`cleanup.sql` でテーブルを削除します。
- 各トピックの `NN.sql` にマニュアルのクエリ全文があります。
- 同じ場所の `NN.json` に列名と全結果、または想定したエラーの診断があります。
- `fixtures.json` には基準時刻、元のデータ、テーブル別の件数を収録しています。
- `examples.json` には結果とは別に期待値と検証条件を定義しています。
- `plots/` には元の信号と選択点を比較する SVG があります。

基準時刻は 2027-01-01 00:00:00 +09:00、絶対時刻では 1798729200000000000 ns です。
S、EVENT_S、MOTOR_S は基準からの経過秒数です。クライアントによって DATETIME の
表示地域が異なる場合は TIME_NS を比較します。出所の例では観測値の NULL と未一致を JSON で区別します。

## 自動検証

Python 3 と、対象製品に対応する Machbase Python API 2.4 以上を使います。

```bash
python3 -m pip install 'machbaseapi>=2.4'
read -rsp '実習用 DB のパスワード  ' TS_SQL_PASSWORD
export TS_SQL_PASSWORD
python3 verify_samples.py --host 127.0.0.1 --port 5656 --user SYS --output verification-results.json
unset TS_SQL_PASSWORD
```

ポートとアカウントは実習サーバーに合わせてください。スクリプトは準備から実行するため、
手動でテーブルを作成していない空の DB を使います。作成に成功したテーブルだけを追跡して終了時に削除します。
結果、元の ID、絶対時刻、補間の両端、エラー診断を照合します。
準備済みステートメントで許容差、SAMPLE 範囲、ROWS 幅の再バインドと動的 PIVOT の列構成を確認します。
数値は許容誤差の範囲で比べ、エラー例は期待する診断と一致した場合だけ合格になります。

## 同順位の診断とサーバーのバージョン

Machbase 9.0 Standard と更新済み SDK の既定の検証では、ERR-02391、SQLSTATE 21000、
E_TIE_CONFLICT をまとめて確認します。以前の診断を返すサーバーを検証する場合にだけ
`verify_samples.py` に `--legacy-tie` を追加します。このモードでは E_TIE_CONFLICT とともに
LATEST で 2010、ASOF、LT、NEAREST、ROWS で 2037 がある場合だけ許容します。
