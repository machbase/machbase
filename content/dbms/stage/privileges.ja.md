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

## 管理権限 {#roles}

| 操作 | Internal | External |
|---|---|---|
| 作成 | 一般利用者が自分用に作成 | SYS のみ |
| SET READ ONLY / READ WRITE | SYS または所有者 | SYS |
| 改名、権限付与・取消、削除 | SYS または所有者 | SYS または所有者 |

個人領域は共有できません。名前付きステージの権限は全論理 DB に適用されます。アカウント削除前に所有ステージを削除し、個人領域を空にします。

## 操作ごとに必要な権限 {#actions}

| 操作 | ステージ権限 | 追加条件 |
|---|---|---|
| [SELECT](/ja/dbms/stage/listing/#browse) | READ | 保存先が一覧取得を許可 |
| PUT | WRITE | READ WRITE モード。上書き不可 |
| GET | READ | PC の宛先に書き込み権限が必要 |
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

[External 実習](/ja/dbms/stage/quick-start/)で登録した REPORTS を変更します。出力後、登録を解除する前に SYS で 1 つずつ実行します。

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
- 変更は次の実行や次のファイルを開く時点から適用されます。PUT・GET は転送中も権限を再確認します。取り消しや READ ONLY への変更で中断する場合があります。PUT は公開直前にも確認します。 サーバー側で既に開いたファイルの処理は完了する場合があります。
- 共有ビューや準備済み SQL でも実行者の現在の権限を確認します。実効権限は `M$SYS_STAGES`、[明示的な付与記録](/ja/dbms/reference/system-catalog/meta/#stage-grants)は `M$SYS_STAGE_GRANTS` で確認します。

[ALICE に転送権限を付与する実習](/ja/dbms/stage/transfer/#share)

## SYS と ALICE の共有実習 {#share}

SYS の `@~` は SYS 専用です。権限はステージ全体に適用されるため、共有用に未使用の MYSTAGE と既存の ALICE を使います。

### 1. SYS

```sql
CREATE STAGE MYSTAGE;
-- ALTER STAGE MYSTAGE COPY FILE '@~/data.csv' TO 'data.csv';
GRANT READ, WRITE ON STAGE SYS.MYSTAGE TO ALICE;
SELECT PRIVILEGE FROM M$SYS_STAGE_GRANTS
WHERE OWNER_NAME = 'SYS' AND STAGE_NAME = 'MYSTAGE' AND GRANTEE_NAME = 'ALICE'
ORDER BY PRIVILEGE;
```

共有する data.csv がある場合だけコメントを外します。結果は READ と WRITE の 2 行です。READ ONLY では WRITE を含む GRANT 全体が失敗します。

### 2. ALICE

```sql
COPY (SELECT CAST(7 AS LONG) AS ID) TO FILE '@SYS.MYSTAGE/alice.csv' FORMAT CSV;
SELECT RELATIVE_PATH, ENTRY_TYPE, SIZE_BYTES FROM '@SYS.MYSTAGE/' ORDER BY RELATIVE_PATH;
SELECT ID FROM READ('@SYS.MYSTAGE/alice.csv', 'header=true');
```

結果は 7 です。使用量は所有者 SYS に加算されます。

### 3. SYS · REVOKE

両権限がある状態から 1 行を選び、手順 1 の SELECT で確認します。

| SQL | 残る権限 |
|---|---|
| `REVOKE WRITE ON STAGE SYS.MYSTAGE FROM ALICE;` | 一覧と読み取り |
| `REVOKE READ ON STAGE SYS.MYSTAGE FROM ALICE;` | 作成と既知のパスの削除。一覧不可 |
| `REVOKE READ, WRITE ON STAGE SYS.MYSTAGE FROM ALICE;` | なし（0 行） |

REVOKE はファイルを残し、次回の実行とファイルオープンから適用されます。進行中の PUT・GET も中断される場合があります。SYS で実習ファイルだけを削除し、空になったら登録を解除します。

```sql
ALTER STAGE SYS.MYSTAGE DROP FILE 'alice.csv';
-- ALTER STAGE SYS.MYSTAGE DROP FILE 'data.csv';
DROP STAGE SYS.MYSTAGE;
```
