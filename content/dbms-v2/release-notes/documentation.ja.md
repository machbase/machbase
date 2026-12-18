---
type: dbms-v2
toc: true
title: マニュアルの変更履歴
weight: 20
description: 追加された実習と説明の訂正をまとめます。製品のリリース日とは別に管理しています。
---

## 統合 v2 の初回改訂 {#first-revision-of-the-unified-v2-guide}

| トピック | 新たに読める内容 |
|---|---|
| 製品紹介 | [現場のモーター 1 台](/ja/dbms-v2/getting-started/edge-platform/)の測定値と整備記録を関連付ける手順 |
| クイックスタート | [最初のセンサー](/ja/dbms-v2/getting-started/first-sensor/)から [2 台のモーター](/ja/dbms-v2/getting-started/first-query/)に拡張し、最新値と直前からの変化量を確認して Python で集計 |
| SQL | [構文図](/ja/dbms-v2/sql/grammar/)と[関数ごとの使用例](/ja/dbms-v2/sql/functions/) |
| 分析 | [時間軸での結合比較](/ja/dbms-v2/query/joins/)と [6 種類の標本選択方法](/ja/dbms-v2/query/subsample/) |
| 運用 | [Express の警告と照会制限](/ja/dbms-v2/operations/license/)、[エラー 3038](/ja/dbms-v2/troubleshooting/express-3038/) |
| 分野別の活用例 | [スマートファクトリー、エネルギー、ロボット、AI の実習](/ja/dbms-v2/cookbook/) |

## 使用時に注意する修正点 {#corrections-to-watch-for}

- [CSV](/ja/dbms-v2/files/read/formats/csv/#example-9) と [TSV](/ja/dbms-v2/files/read/formats/tsv/#example-9) の小数点カンマの指定に含まれていた不要な改行を取り除きました。2 件の合計は 3,234.75 です。
- [バックアップイメージのマウント](/ja/dbms-v2/operations/admin/backup-restore-mount/)と論理 DB の切替を区別しました。
- [インストールの検証](/ja/dbms-v2/operations/install/validation-checklist/)でデータの確認と削除を分け、自分の作成したテーブルだけを削除するようにしました。
- [関数リファレンス](/ja/dbms-v2/sql/functions/)には実行例と構文の詳細を掲載しています。`Mach>` があるブロックは入力と出力を示すコンソールの記録です。
