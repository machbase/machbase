---
title: "Timer で定期点検の結果を記録する"
linkTitle: "自動化"
weight: 90
toc: true
---

VWAP、観測電力量、最大トルクなどの指標を選びます。手動で一度実行し、保存された結果を確認してから周期を設定します。

{{< sector-links "timer" >}}

## 操作例 · ポンプ振動 {#pump}

[元の測定値](/ja/neo/storage/)を残し、**点検時刻と結果**を別の LOG テーブルに記録します。

## まず 1 回実行する {#once}

1. 演習用 DB の SQL タブで次のテーブルを 1 回作成します。同名のテーブルがある場合は別の演習用 DB を使います。

```sql
CREATE LOG TABLE EDGE_CHECK (RUN_AT DATETIME, SAMPLES LONG, PEAK DOUBLE);
```

2. **TQL** タブで [pump-summary.tql](/assets/industrial/pump-summary.tql) を実行し、最上位フォルダーに保存します。

```js
SQL("SELECT COUNT(*), MAX(VALUE) FROM EDGE_PUMP WHERE NAME = 'PUMP_07'")
SQL("INSERT INTO EDGE_CHECK VALUES (NOW, ?, ?)", value(0), value(1))
```

3. SQL タブで `SAMPLES=8`、`PEAK=7.8` の 1 行を確認します。`RUN_AT` は点検時刻です。元のテーブルには測定時刻が残ります。

```sql
SELECT RUN_AT, SAMPLES, PEAK FROM EDGE_CHECK
ORDER BY RUN_AT DESC LIMIT 3;
```

## 定期実行と停止 {#timer}

- [Timer](/ja/neo/timer/) の **+** で ID を `pump_check`、間隔を `@every 1m`、ファイルを `pump-summary.tql` に設定します。
- 自動起動をオフにして登録し、必要なときに開始します。2 周期後に同じ SQL で実行時刻を比較します。
- 確認後にタイマーを**停止**します。不要になったら演習用のタイマーだけを削除します。停止しても履歴は残ります。

毎回 `PUMP_07` の全件を集計します。同じ 8 件を読む間は最大値が変わらなくても正常です。
本番では対象期間と保持期間を決め、[運用状況](/ja/neo/operations/)を確認します。
