---
type: dbms
title: "STAGE · ファイルの場所と権限の管理"
weight: 234
toc: true
description: "ステージの登録、照会、変更、削除、ファイル一覧の取得、読み書き権限の管理に使う構文です。"
nextstep: sql/syntax/read-syntax
---

{{< dbms_since "v9.0.0" >}} Standard Edition

管理文では `SYS.PLC_DATA` のようにオブジェクト名を指定します。ファイルを開く場合は `'@SYS.PLC_DATA/part-01.csv'` のように `@` と相対パスを含む文字列を使います。実行順と結果は[センサー CSV の実習](/ja/dbms/files/stage/quick-start/)で確認できます。

| 操作 | 文 | 実行者 |
|---|---|---|
| 登録・モード変更 | [CREATE](#create)・[ALTER SET](#alter) | SYS |
| オブジェクト管理 | [ALTER RENAME](#alter)・[DROP](#drop)・[GRANT](#grant)・[REVOKE](#revoke) | SYS または所有者 |
| 登録情報の確認 | [SHOW](#show)・[DESC](#desc) | 利用者に表示される範囲 |
| ファイル一覧 | [LIST](#list) | READ が必要 |

このページの例は文ごとに選んで実行してください。REPORTS と ANALYST は実習の出力用ステージとユーザーです。`REVOKE`、`ALTER`、`DROP` は既存の設定を変更します。

## CREATE STAGE {#create}

{{< sql_syntax name="create-stage" >}}

```sql
CREATE STAGE IF NOT EXISTS PLC_DATA
    LOCATION '/data/factory/plc'
    READ ONLY COMMENT 'PLC input';
```

| 項目 | 意味と既定動作 |
|---|---|---|
| `IF NOT EXISTS` | 同じ所有者の同名ステージがあれば定義と権限を維持 |
| `[owner.]name` | 引用符なしの識別子。作成時の所有者の既定値は SYS |
| `LOCATION` | 必須。既存の絶対ディレクトリ、ローカル file URI、または末尾が `/` の基準 URL |
| `PROFILE` | S3 で必要なサーバープロファイル名。接続キーは SQL に記述しない |
| `READ ONLY`・`READ WRITE` | 既定は読み取り専用。書き込みの可否は[保存先](/ja/dbms/files/stage/storage/)に依存 |
| `COMMENT` | 任意の説明 |

## SHOW STAGES {#show}

{{< sql_syntax name="show-stages" >}}

```sql
SHOW STAGES;
```

`OWNER_NAME`、`NAME`、`PROVIDER`、`ACCESS_MODE`、`CAN_READ`、`CAN_WRITE`、`COMMENT` を返します。有効状態は [M$SYS_STAGES](/ja/dbms/reference/system-catalog/meta/#stages) で確認します。

## DESC STAGE {#desc}

{{< sql_syntax name="desc-stage" >}}

```sql
DESC STAGE SYS.PLC_DATA;
```

SHOW の列に `STAGE_ID`、`LOCATION`、`PROFILE`、`CREATED_TIME`、`MODIFIED_TIME` が加わります。所有者を省略すると現在の利用者が所有する名前だけを検索します。

## LIST STAGE {#list}

{{< sql_syntax name="list-stage" >}}

```sql
LIST STAGE SYS.PLC_DATA PREFIX 'part-' AFTER 'part-01.csv' LIMIT 100;
```

`PREFIX` で始まり `AFTER` の指定より後にある相対パスを順に最大 100 件返します。[対応する保存先](/ja/dbms/files/stage/storage/)と[ページ送り](/ja/dbms/files/stage/listing/#pages)を確認してください。

## GRANT ON STAGE {#grant}

{{< sql_syntax name="grant-stage" >}}

```sql
GRANT READ ON STAGE SYS.PLC_DATA TO ANALYST;
GRANT READ, WRITE ON STAGE SYS.REPORTS TO ANALYST;
```

REPORTS は `READ WRITE` モードにします。`READ ONLY` で WRITE を含めると付与文全体が失敗します。[モードと権限の違い](/ja/dbms/files/stage/privileges/#pause)

## REVOKE ON STAGE {#revoke}

{{< sql_syntax name="revoke-stage" >}}

```sql
REVOKE WRITE ON STAGE SYS.REPORTS FROM ANALYST;
```

ANALYST の READ 権限は維持されます。変更は次の実行またはファイルを開く時点から適用されます。

## ALTER STAGE {#alter}

{{< sql_syntax name="alter-stage" >}}

```sql
ALTER STAGE SYS.REPORTS SET READ ONLY;
ALTER STAGE SYS.REPORTS RENAME TO OLD_REPORTS;
```

`RENAME TO` には新しい名前だけを書きます。場所やプロファイルを変える場合は[別のステージに切り替えます](/ja/dbms/files/stage/manage/#move)。

## DROP STAGE {#drop}

{{< sql_syntax name="drop-stage" >}}

```sql
DROP STAGE IF EXISTS SYS.OLD_REPORTS;
```

使用中のカーソルや依存するビューがあると、名前の変更や登録解除はできません。[エラーごとの対処](/ja/dbms/files/stage/operations/#errors)
