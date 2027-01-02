---
type: dbms
toc: true
title: 復元後のセンサー履歴と JSON 列の SQL NULL を確認する
weight: 250
description: 復元コマンドの成功後に、対象期間の測定値と SQL NULL がそのまま残っているかも確認します。
nextstep: cookbook
---

[最初の実習](/ja/dbms/backup/first/) · [対象の選択](/ja/dbms/backup/scope/) · [自動実行](/ja/dbms/backup/policy/)

{{< dbms_since "v9.0.0" >}} Standard

{{< dbms-figure "backup" >}}

## 入力データと実行条件 {#inputs-and-prerequisites}

[独立したバックアップ実習](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)で記録した件数と合計を用意します。別ホームでフルバックアップを親とする増分バックアップの復元に成功したら、その環境に接続して以下を実行します。

## SQL の実行 {#run-the-sql}

[この例の SQL](/assets/dbms/cookbook/check-restore.sql)

```sql
SELECT COUNT(*), SUM(value) FROM sensor_tag;
SELECT COUNT(*) FROM ZZ_J WHERE id = 1 AND j IS NULL;
SELECT COUNT(*), COUNT(j) FROM ZZ_J;
```

## 結果の解釈 {#reading-the-result}

| 確認項目 | フルと増分の復元後の期待値 |
|---|---|
| センサー記録 | 4 行、合計 46 |
| ID 1 で JSON 列が SQL NULL の行 | 1 件 |
| 全行数と JSON 値がある行数 | 3 件と 2 件 |

SQL NULL と JSON の値 null は異なります。COUNT(j) が除外するのは SQL NULL の 1 件だけです。1 月だけの期間バックアップを別途復元した場合、sensor_tag は 2 行、合計 21 です。このイメージには後で作った ZZ_J が含まれないことがあります。

## 自分のデータに適用するには {#apply-this-to-your-data}

復元が失敗した場合、または対象 DB やパスが不確かな場合は、起動を中止してログを確認します。TAG の期間バックアップから増分バックアップを続けることはできません。

[元データと 2 種類の復元結果を比較](/ja/dbms/operations/admin/backup-restore-mount/#backup-practice)
