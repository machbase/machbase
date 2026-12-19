---
title: "HTTP・MQTT・Bridge でデータを受け取る"
linkTitle: "収集と接続"
weight: 30
toc: true
---

列順と時刻の単位を最初に確認します。分野を選び、同じデータを HTTP CSV、HTTP JSON、MQTT のいずれかで投入できます。

{{< sector-links "load" >}}

## 操作例 · ポンプ振動 {#pump}

ファイルと装置からのメッセージを同じテーブルに入れます。Web UI だけで試す場合は[保存と SQL](/ja/neo/storage/)の準備用 SQL を使います。

| データの所在 | 方法 | 最初の確認項目 |
|---|---|---|
| ゲートウェイの CSV | [HTTP 書き込み](/ja/neo/api-http/write/) | 成否と入力件数 |
| 装置からのメッセージ | [MQTT](/ja/neo/api-mqtt/write/) | トピック、タグ、最終測定時刻 |
| 既存の DB やブローカー | [ブリッジ](/ja/neo/bridges/) | 接続先と購読トピックまたはクエリ |

## 空のテーブルを準備する {#prepare}

[Web UI](/ja/neo/getting-started/webui/) の SQL タブで次の文を 1 回だけ実行します。同名のテーブルがある場合は別の演習用 DB を使います。
[API セキュリティ](/ja/neo/security/)で演習用トークンを発行し、端末の環境変数 `NEO_TOKEN` に設定します。
以下の例は同じマシンのローカルサーバーと Bash を使用します。

[テーブル作成 SQL をダウンロード](/assets/industrial/pump-create.sql)

```sql
CREATE TAG TABLE EDGE_PUMP (
    NAME VARCHAR(40) PRIMARY KEY,
    TIME DATETIME BASETIME,
    VALUE DOUBLE SUMMARIZED
);
```

## HTTP で 8 行入力する {#http}

[CSV ファイル](/assets/industrial/pump.csv)を `pump.csv` として保存したディレクトリで実行します。
先頭行はヘッダー、`1767225600000` はミリ秒なので、`header=skip` と `timeformat=ms` を指定します。

```bash
curl -fsS -H "Authorization: Bearer $NEO_TOKEN" \
  -H "Content-Type: text/csv" --data-binary @pump.csv \
  "http://127.0.0.1:5654/db/write/EDGE_PUMP?timeformat=ms&header=skip"
```

応答の `success` が true で、入力が 8 件であることを確認します。エラーでも一部の行が保存されている場合があります。
再送する前に次の SQL で確認します。

## MQTT でもう 1 台の値を送る {#mqtt}

`mosquitto_pub` を用意します。標準のトークン認証ではユーザー名にトークンを指定します。
この CSV トピックはヘッダーなしの**ナノ秒**を使います。HTTP の 13 桁の値は変換してから送ります。

```bash
mosquitto_pub -h 127.0.0.1 -p 5653 -u "$NEO_TOKEN" \
  -t db/write/EDGE_PUMP:csv -m 'PUMP_08,1767225600000000000,2.1'
```

```sql
EXEC TABLE_FLUSH(EDGE_PUMP);
SELECT NAME, COUNT(*) AS N, MAX(VALUE) AS PEAK
FROM EDGE_PUMP GROUP BY NAME ORDER BY NAME;
```

`PUMP_07` は 8 件で最大値 7.8、`PUMP_08` は 1 件で 2.1 です。MQTT を省略すると最初のタグだけが表示されます。
既存のブローカーは [MQTT ブリッジ](/ja/neo/bridges/mqtt/)で接続し、[サブスクライバー](/ja/neo/bridges/grance/)でトピックと保存先を決めます。
同じトピックの二重収集を避けてください。

[測定値の抽出](/ja/neo/processing/) · [一括入力](/ja/neo/import-export/) · [タイムゾーン](/ja/neo/options/tz/)
