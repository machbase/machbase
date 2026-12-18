---
type: dbms-v2
title: TRANSACTION テーブル
weight: 40
toc: true
original: /ja/dbms/rdb-table-usage/
description: Standard Edition で業務キー、状態変更、トランザクション、競合時の再試行、復旧を実習します。
nextstep: tables/transaction/overview-use-criteria
---

{{< dbms_since "v8.7.0" >}}

保守作業に部品を 3 個使います。在庫だけが減って作業記録が残らないと数量が合いません。**Standard Edition** では在庫と作業記録を TRANSACTION テーブルに置き、同じ接続で 2 つの変更を確認してから、まとめて確定または取り消せます。

{{< v2-path "在庫変更の実習" "[在庫を 3 個減らす](/ja/dbms-v2/tables/transaction/overview-use-criteria/)" "[変更件数を確認](/ja/dbms-v2/tables/transaction/data-input-mutation/)" "[確定または取消し](/ja/dbms-v2/tables/transaction/transaction/)" "[2 接続で確認](/ja/dbms-v2/tables/transaction/locking-conflict-timeout/)" >}}

{{< callout type="warning" >}}
Machbase 9.0 では対象の DDL を実行する前に、それ以前の変更をコミットします。`TRUNCATE TABLE` の後で `ROLLBACK` しても行は復元されません。
[取り消せる操作](/ja/dbms-v2/tables/transaction/transaction/#ddl90)を確認し、業務データの変更とスキーマ変更を分けてください。
{{< /callout >}}

<a id="design-and-operations-ref"></a>
<a id="design-and-operations-ref-2"></a>

## 設計と運用で必要な作業 {#design-and-operations}

{{< v2-cards >}}
tables/transaction/table-structure-schema|業務データの重複を防ぐ|設備の自動採番、外部コード、主キー、UNIQUE
tables/transaction/insert-on-duplicate-key-update|キー重複時の更新|最新状態の保存とカウンター加算で再送の影響を比較
tables/transaction/join-relational-query|結合後の行数を確認|注文、商品、決済、アラームと測定値の関係
tables/transaction/backup-restore-mount|バックアップ値の確認|運用データとマウント済みのバックアップを区別し復元結果を確認
{{< /v2-cards >}}

| 目的 | 実習 |
|---|---|
| データのあるテーブルを変更 | [キーと列の追加と削除](/ja/dbms-v2/tables/transaction/create-alter-drop/)、[自動採番](/ja/dbms-v2/sql/syntax/auto-increment-syntax/) |
| 状態や期間で注文を検索 | [絞り込み、並べ替え、集計と JSON](/ja/dbms-v2/tables/transaction/query-analysis/) |
| 一意性の制約と検索用インデックスを区別 | [PRIMARY KEY、UNIQUE、複合インデックス](/ja/dbms-v2/tables/transaction/index-performance/) |
| 先月キャンセルされた注文だけを削除 | [削除範囲とバッチの再開](/ja/dbms-v2/tables/transaction/operations-lifecycle/) |
| ロックや制約のエラー後に再実行するか判断 | [症状別のエラー診断](/ja/dbms-v2/tables/transaction/constraints-errors-troubleshooting/) |

<a id="practice-environment-and-execution-scope-ref"></a>

## 実習環境と実行単位 {#practice-environment-and-execution-scope}

SQL の実習は DBMS 9.0 Standard Edition の検証環境を前提とします。トピックごとに別の実習用オブジェクトを作成します。テーブルとインデックスの作成権限が必要です。
バックアップの実習には別途権限とサーバー上のパスが必要です。

BEGIN から COMMIT または ROLLBACK までは同じ接続で実行してください。2 セッションの実習は A と B の指定した順序を守ります。
意図的に失敗させる SQL は正常な手順と分けてあります。実習をやり直す前に整理用 SQL まで実行したか確認してください。

TAG や LOG への入力と TRANSACTION テーブルの変更を 1 つのトランザクションにまとめることはできません。先に[読み取りと書き込みの範囲](/ja/dbms-v2/tables/transaction/transaction/#transaction-scope-by-table-type-ref)を確認してください。
