---
type: dbms-v2
title: "バージョン・エディション・SDK の対応確認"
weight: 40
toc: true
original: /ja/dbms/reference/ai-agent-reference/support-matrix/
description: "サーバーが受け付ける構文と、アプリケーションが読み取れる結果の形式を個別に確認します。"
nextstep: reference/ai-agent-reference/constraints-index
---

{{< dbms_since >}}

「サーバーはナノ秒まで保存するのに、なぜアプリには小数部が 7 桁しか表示されないのですか」という場合は、サーバーの列型、ドライバーが返す型、画面の出力形式を順に確認します。同じ値が各段階でどう見えるかを比較すると、精度が落ちる箇所がわかります。

## 確認する順序 {#what-to-check-first}

1. [サーバーとエディションの確認](/ja/dbms-v2/operations/install/validation-checklist/#version)で、実際の接続先を確認します。
2. [エディション別対応表](/ja/dbms-v2/reference/support-scope-constraints/edition/)で Standard と Cluster の対応範囲を確認します。
3. [テーブルの種類別の対応表](/ja/dbms-v2/reference/support-scope-constraints/table-types-type/)で対象テーブルの SQL と API の対応範囲を確認します。
4. [SDK 対応表](/ja/dbms-v2/connect/sdk-support-scope/)で必要な呼び出しとインストール済みのバージョンを照合します。[サーバーとドライバーの互換範囲](/ja/dbms-v2/reference/support-scope-constraints/compatibility-xma-protocol/)も確認してください。

表の `O`、`△`、`X` を読むときは **どの操作をどの条件で実行できるか** まで確認します。

| 機能群 | 最初に尋ねること | 回答に含める条件 |
|---|---|---|
| [TAG データの UPDATE](/ja/dbms-v2/reference/support-scope-constraints/tag-data-update/) | 温度を訂正しますか、それとも測定時刻を変更しますか。 | エディション、タグと時刻の条件、変更できる列 |
| [ROLLUP](/ja/dbms-v2/reference/support-scope-constraints/rollup/) | 新しい入力を集計しますか、それとも集計済みの期間を再計算しますか。 | 集計の種類、再構築する範囲、元データの保持状況 |
| [TRANSACTION](/ja/dbms-v2/reference/support-scope-constraints/rdb/) | 2 行の変更をまとめて取り消す必要がありますか。 | Standard で使うテーブルの種類とトランザクションの境界 |
| [バックアップと MOUNT](/ja/dbms-v2/reference/support-scope-constraints/backup-mount/) | バックアップの内容を照会しますか、それとも別のサーバーに復元しますか。 | バックアップの種類、保存形式、許可される操作、エディション |
| [権限](/ja/dbms-v2/reference/support-scope-constraints/privileges/) | テーブルを読むだけですか。サーバー上のファイルを開いたり書き込んだりしますか。 | データベース接続、オブジェクト権限、ファイルとエンドポイントの権限 |

## 新しい列型 {#new-column-types}

{{< dbms_since "v9.0.0" >}}

TAG、LOG、LOOKUP、VOLATILE、TRANSACTION の通常列には `BOOLEAN`、`DATE`、`TIME`、`TIMESTAMP WITHOUT TIME ZONE` を宣言できます。TAG の `BASETIME` は引き続き `DATETIME` を使います。TRANSACTION は Standard で使います。[型別の範囲と制約](/ja/dbms-v2/sql/types/)を参照してください。

### ナノ秒の桁が切り捨てられたように見える場合 {#when-nanosecond-digits-appear-truncated}

.NET アプリで秒の小数部 `123456789` が 7 桁しか表示されない場合は、次のように質問してみてください。

> Machbase 9.0 Standard の TIME 列を、アプリから .NET 8 の TimeOnly で読み取っています。
> DB に保存された値を確認する方法と、ナノ秒をすべて受け取れる API を分けて教えてください。

[SDK 別の精度](/ja/dbms-v2/connect/sdk-support-scope/#type-compatibility-and-precision)によると、`TimeOnly` と `DateTime` は秒の小数部を 7 桁まで表現できます。インストールしたプロバイダーが対応していれば、同じ行の `GetTimeNanoseconds` または `GetString` の結果と照合してください。タイムゾーンのない `TIMESTAMP WITHOUT TIME ZONE` は、タイムゾーン変換の有無も別に確認します。精度の違いとタイムゾーンの違いでは対処方法が異なります。
