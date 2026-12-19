---
type: dbms
toc: true
title: マニュアルの変更履歴
weight: 20
description: 追加された実習と説明の訂正をまとめます。製品のリリース日とは別に管理しています。
---

## 統合マニュアルの改訂 {#manual-updates}

| トピック | 新たに読める内容 |
|---|---|
| 製品紹介 | [現場のモーター 1 台](/ja/dbms/getting-started/edge-platform/)の測定値と整備記録を関連付ける手順 |
| クイックスタート | [最初のセンサー](/ja/dbms/getting-started/first-sensor/)から [2 台のモーター](/ja/dbms/getting-started/first-query/)に拡張し、最新値と直前からの変化量を確認して Python で集計 |
| SQL | [構文図](/ja/dbms/sql/grammar/)と[関数ごとの使用例](/ja/dbms/sql/functions/) |
| 分析 | [時間軸での結合比較](/ja/dbms/query/joins/)と [6 種類の標本選択方法](/ja/dbms/query/subsample/) |
| 運用 | [Express の警告と照会制限](/ja/dbms/operations/license/)、[エラー 3038](/ja/dbms/troubleshooting/express-3038/) |
| 分野別の活用例 | [製造、金融、IT、エネルギー、自動車・物流、ロボットの演習](/ja/dbms/cookbook/) |

## 使用時に注意する修正点 {#corrections-to-watch-for}

- [CSV](/ja/dbms/files/read/formats/csv/#example-9) と [TSV](/ja/dbms/files/read/formats/tsv/#example-9) の小数点カンマの指定に含まれていた不要な改行を取り除きました。2 件の合計は 3,234.75 です。
- [バックアップイメージのマウント](/ja/dbms/operations/admin/backup-restore-mount/)と論理 DB の切替を区別しました。
- [インストールの検証](/ja/dbms/operations/install/validation-checklist/)でデータの確認と削除を分け、自分の作成したテーブルだけを削除するようにしました。
- [関数リファレンス](/ja/dbms/sql/functions/)には実行例と構文の詳細を掲載しています。`Mach>` があるブロックは入力と出力を示すコンソールの記録です。
