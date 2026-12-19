---
toc: true
title: "収集の点検と運用準備"
type: docs
weight: 500
linkTitle: "運用管理"
---

収集が止まったように見える場合は最終行と時刻の単位を確認します。サンプルの件数と比較し、投入漏れと表示設定の問題を切り分けます。

{{< sector-links "verify" >}}

## データが止まったとき {#triage}

サーバー全体と個別センサーの状態を分けて確認します。[ポンプのテーブル](/ja/neo/storage/)でタグごとの最初と最後の測定時刻、件数を照合します。

```sql
SELECT NAME, COUNT(*) AS N, MIN(TIME) AS FIRST_AT, MAX(TIME) AS LAST_AT
FROM EDGE_PUMP GROUP BY NAME ORDER BY NAME;
```

`PUMP_07` は 8 件で最初と最後の差は 7 秒です。演習用の固定値は更新されません。
本番では予定周期と最後の**測定時刻**を比べ、装置の時計のずれや過去データの再送も確認します。

| 症状 | 確認順序 |
|---|---|
| 接続できない | [起動状態](/ja/neo/getting-started/start-stop/) → [アドレスとポート](/ja/neo/operations/address-ports/) |
| 入力に失敗 | [トークンと証明書](/ja/neo/security/) → [JSON の項目順序](/ja/neo/api-http/write/#json) または [MQTT トピック](/ja/neo/api-mqtt/write/) |
| 行は増えてもグラフが空 | [時刻の単位](/ja/neo/options/timeformat/) → [タイムゾーン](/ja/neo/options/tz/) → パネルの時間範囲 |
| 点検記録だけが止まる | [タイマーの状態](/ja/neo/timer/) → TQL のパス → 保存先 LOG テーブル |
| サーバー全体の問題 | [メトリクス](/ja/neo/operations/metrics/) → [DBMS 診断](/ja/dbms/operations/admin/diagnosis-observability/) |

## 運用前の準備 {#prepare}

設定、TQL、JSH、ダッシュボードのファイルの保存場所を記録して別途保管します。
[DB のバックアップと復旧](/ja/dbms/operations/admin/backup-restore-mount/)を確認し、復旧演習では件数と最終測定時刻を照合します。
[Linux](/ja/neo/operations/service-linux/) と [Windows](/ja/neo/operations/service-windows/) のサービス実行アカウントとファイル権限も確認してください。

### この章の内容 {#이-장에서-안내하는-내용}

{{< children_toc />}}
