---
title: "リアルタイムデータの保存と SQL 照会"
linkTitle: "保存と SQL"
weight: 50
toc: true
---

銘柄、サーバー、車両など、時間とともに値が変わる対象を識別子で区別します。各演習には表作成と検証の SQL があります。

{{< sector-links "load" >}}

## 操作例 · ポンプ振動 {#pump}

[最初のダッシュボード](/ja/neo/getting-started/first-dashboard/)の固定値を内蔵 DBMS に保存します。
`PUMP_07` は測定対象、`TIME` は測定時刻、`VALUE` は振動速度（mm/s）です。

## 入力経路を 1 つ選ぶ {#setup}

- **HTTP で入力済みの場合**は下の確認クエリに進みます。
- **初めての場合**は [pump.sql](/assets/industrial/pump.sql) を [SQL エディター](/ja/neo/getting-started/sql-editor/)で開き、
  空の演習用 DB で全体を選択して 1 回だけ実行します。テーブルが作成され 8 件が入ります。
- **単体 DBMS の場合**は[同じデータを使う SQL 演習](/ja/dbms/getting-started/pump/)を使います。
  別サーバーに入力した行は Neo に自動転送されません。

`EDGE_PUMP` がある場合は削除や再実行を避け、[テーブル定義](/assets/industrial/pump-create.sql)とタグを確認します。
別のテーブルが同名を使っている場合は演習用 DB を切り替えます。

## 結果を確認する {#check}

```sql
SELECT COUNT(*) AS N, MIN(VALUE) AS LOW_V, MAX(VALUE) AS PEAK,
       AVG(VALUE) AS MEAN_V
FROM EDGE_PUMP WHERE NAME = 'PUMP_07';
```

```sql
SELECT TIME, VALUE FROM EDGE_PUMP
WHERE NAME = 'PUMP_07' ORDER BY TIME;
```

`N=8`、`LOW_V=2.1`、`PEAK=7.8`、`MEAN_V=3.25` です。次のクエリの 4 行目が最大値です。
条件で `PUMP_08` を除外します。16 件の場合はファイルを 2 回送っていないか確認します。

## 次の作業 {#next}

- [名前付き引数](/ja/neo/getting-started/sql-editor/#named-args)で検索するタグを切り替えます。
- [Tag Analyzer](/ja/neo/analysis/) で区間を絞り、[Dashboard](/ja/neo/visualization/) にパネルを作ります。
- 構文と関数は [SQL リファレンス](/ja/dbms/sql/)、設計は [TAG ガイド](/ja/dbms/tables/tag/)を参照してください。
