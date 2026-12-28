---
type: dbms
title: "所有者とアクセス権"
weight: 50
toc: true
description: "ステージのモード、アカウントごとの権限、保存先のアクセス権を区別します。"
nextstep: stage/file-actions
aliases:
  - /dbms/files/stage/privileges/
---

{{< dbms_since "v9.0.0" >}} Standard Edition

レポートを作成できても開けないときは、`DESC STAGE SYS.REPORTS` を実行します。`CAN_WRITE=1` かつ `CAN_READ=0` なら新規作成はできますが、読み取りと一覧取得はできません。

## 管理できるのは誰か {#roles}

| 操作 | SYS | 所有者 | 権限を付与された利用者 |
|---|:---:|:---:|:---:|
| 作成、モード変更 | 可 | — | — |
| 名前の変更、登録解除 | 可 | 可 | — |
| 権限の付与・取り消し、場所とプロファイルの確認 | 可 | 可 | — |
| ファイルの利用 | モードの範囲内 | モードの範囲内 | 付与された権限とモードの範囲内 |

**モード**は全員に適用されます。既定の `READ ONLY` では SYS と所有者も書き込めません。**権限**はそのモードの範囲で各利用者に許可する操作を決めます。

## 操作ごとに必要な権限 {#actions}

| 操作 | ステージ権限 | 追加条件 |
|---|---|---|
| `LIST STAGE` · [SELECT](/ja/dbms/stage/listing/#browse) | READ | 保存先が一覧取得を許可 |
| `READ()`、スキーマ確認 | READ | 元データを読み取れること |
| `VALIDATE COPY`、`COPY … FROM FILE` | READ | 取り込み先の INSERT |
| `COPY … TO FILE` | WRITE | READ WRITE モード、入力の照会権限、保存先の書き込み権限 |

パスや URI を直接指定するときは [DIRECTORY・ENDPOINT 権限](/ja/dbms/reference/support-scope-constraints/privileges/#file-actions)を使います。`READ ON STAGE` だけでは物理パスを直接読めません。逆に `COPY ON DIRECTORY` だけでは `@SYS.REPORTS/…` に書き込めません。

## 変更に必要な権限 {#changes}

> **削除に注意**　`WRITE` だけでもパスが分かればファイルを削除できます。ファイルの変更は `ROLLBACK` で元に戻せません。

| 操作 | 元または作業場所 | 宛先 |
|---|---|---|
| COPY FILE / DIRECTORY | READ | WRITE |
| `file://` → STAGE | DIRECTORY READ | WRITE |
| STAGE → `file://` | READ | DIRECTORY COPY |
| RENAME FILE / DIRECTORY | READ + WRITE | WRITE |
| DROP FILE | WRITE | — |
| ADD DIRECTORY / DROP DIRECTORY RESTRICT | WRITE | — |
| DROP DIRECTORY CASCADE | READ + WRITE | — |

同じステージ内のコピーには両列の権限が必要です。WRITE だけの B は最初の文を実行できますが、次の文には READ も必要です。独立した例なので、削除可能なテスト用ファイルを指定してください。

```sql
ALTER STAGE SYS.DATA DROP FILE 'scratch.csv';
ALTER STAGE SYS.DATA RENAME FILE 'draft.csv' TO 'final.csv';
```

READ ONLY では SYS や所有者も変更できません。保存先自体の権限も必要です。

## 書き込みの一時停止と個別の権限取り消し {#pause}

[最初の実習](/ja/dbms/stage/quick-start/)で登録した REPORTS を変更します。出力後、登録を解除する前に SYS で 1 つずつ実行します。

```sql
ALTER STAGE REPORTS SET READ ONLY;
REVOKE WRITE ON STAGE REPORTS FROM ANALYST;
ALTER STAGE REPORTS SET READ WRITE;
```

| 実行直後 | ANALYST への WRITE 付与記録 | ANALYST の CAN_WRITE |
|---|---|---:|
| 初期状態 | あり | 1 |
| `SET READ ONLY` | あり | 0 |
| `REVOKE WRITE` | なし | 0 |
| `SET READ WRITE` | なし | 0 |

WRITE の付与記録が残る利用者は書き込みを再開できます。ANALYST の権限も元に戻す場合は、SYS で次を実行します。

```sql
GRANT WRITE ON STAGE REPORTS TO ANALYST;
```

- `READ ONLY` で `GRANT READ, WRITE` を実行すると文全体が失敗し、READ も追加されません。
- 変更は次の実行や次のファイルを開く時点から適用されます。開始済みの転送は完了することがあります。
- 共有ビューや準備済み SQL でも実行者の現在の権限を確認します。実効権限は `M$SYS_STAGES`、[明示的な付与記録](/ja/dbms/reference/system-catalog/meta/#stage-grants)は `M$SYS_STAGE_GRANTS` で確認します。
