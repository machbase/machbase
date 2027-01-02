---
type: dbms
toc: true
title: 製品バージョン別の変更点と互換性
weight: 10
description: 使用中のバージョン系列から読み、機能ごとに必要なパッチレベルとエディションを確認します。
---

## Machbase 9.0 {#machbase-90}

{{< dbms_since "v9.0.0" >}}

- 作業に合わせて[時系列分析](/ja/dbms/query/)、[ファイル照会・出力](/ja/dbms/files/)、[ベクトル検索と知識検索](/ja/dbms/ai-search/)を確認します。
- 一般アカウントで[個人領域 `@~`](/ja/dbms/stage/first/)と [Internal](/ja/dbms/stage/internal/) を使えます。ステージと権限はインスタンス全体で共通です。[一覧と復元の変更点](/ja/dbms/reference/support-scope-constraints/compatibility-version/#stage-global)
- [ALTER STAGE](/ja/dbms/sql/syntax/stage-syntax/#file-actions) でファイルやフォルダーのコピー・移動・削除とフォルダー作成ができます。[バックアップ実習](/ja/dbms/stage/backup/)で確認します。
- [PC で PUT・GET を実習](/ja/dbms/stage/transfer/) · [Native SDK の転送 API](/ja/dbms/connect/stage-transfer/)
- [第 16 章 バックアップと復元](/ja/dbms/backup/) · DB が 1 個でも名前省略はインスタンス全体です。マウントやオンライン復元には `BACKUP DATABASE MACHBASEDB` のように名前を明記します。 [旧形式からの移行](/ja/dbms/backup/migration/)
- [ファイル一覧の操作](/ja/dbms/stage/listing/)では SELECT でステージのフォルダーを開き、ファイル名検索やサイズ集計ができます。
- [SQL の実行単位](/ja/dbms/sql/syntax/#one-statement)、[エラーの分類](/ja/dbms/reference/sqlstate/)、[日付・時刻型](/ja/dbms/sql/types/)、[読み書きの境界](/ja/dbms/architecture/visibility/)を再度テストします。
- TCP 接続終了時の送信待ち時間を [`TCP_LINGER_TIMEOUT`](/ja/dbms/reference/configuration/configuration/#tcp-linger-timeout) で指定できます。省略すると従来どおり直ちに閉じます。
- [9.0 移行チェックリスト](/ja/dbms/whats-new/upgrade/)に従い、アプリとデータを分けて移行します。

## Machbase 8.7 {#machbase-87}

{{< dbms_since "v8.7.0" >}}

- 8.7.4 では [`TCP_LINGER_TIMEOUT`](/ja/dbms/reference/configuration/configuration/#tcp-linger-timeout) は使えません。以降のパッチでは設定を追加する前に `V$PROPERTY` を確認してください。対応ビルドでは [`TCP_NODELAY`](/ja/dbms/connect/concepts-common/#tcp-transfer) が自動適用されます。
- [TRANSACTION](/ja/dbms/tables/transaction/) では関連する業務上の変更をまとめて処理できます。リリースとエディションを確認してください。
- [CAST](/ja/dbms/sql/functions/cast/)、[数値配列](/ja/dbms/sql/types/array/)、列を選択した Append の対応状況を確認します。
- [従来機能のサポート終了](/ja/dbms/reference/support-scope-constraints/compatibility-version/#removed-features-870)で HTTP、WebAdmin、STREAM、Result Cache、MachCLI の利用箇所と移行方法を確認します。

## Machbase 8.5 系 {#machbase-8-5-series}

{{< dbms_since >}}

8.5.15 では [`TCP_LINGER_TIMEOUT`](/ja/dbms/reference/configuration/configuration/#tcp-linger-timeout) は使えません。以降のパッチでは設定を追加する前に `V$PROPERTY` を確認してください。対応ビルドでは [`TCP_NODELAY`](/ja/dbms/connect/concepts-common/#tcp-transfer) が自動適用されます。

既存サーバーの保守には [8.5 マニュアル](/ja/dbms-8.5/)も参照してください。パッチごとの認証方式と SDK の対応範囲は[アカウントと認証](/ja/dbms/operations/security/)、[互換性](/ja/dbms/reference/support-scope-constraints/compatibility-version/)で照合します。

パッケージごとの修正内容は、導入した配布版のリリースノートを確認してください。このページでは移行に影響する機能別の変更点をまとめています。
