# Machbase 9.0 Standard Edition · SELECT / OVER

## 한국어

전용 실습 DB에서 DOC_LAG_SENSOR와 DOC_MQTT가 없는지 확인합니다. CREATE 실패 시 중단하고
기존 테이블을 삭제하지 마세요. 한 문장씩 실행하고 결과는 expected.json과 비교합니다.

- 01로 준비한 뒤 02~07을 실행합니다. 02와 07은 직접 계산과 하위 쿼리 결과를 비교합니다.
  이전 서버에서는 01 → 07 → 10을 사용합니다.
- 08은 독립 실습입니다. DOC_MQTT를 만들고 마지막에 삭제합니다.
- 09는 의도적으로 실패합니다. 문장을 따로 실행하고, 진단을 확인한 뒤 10으로 01의 테이블을 삭제합니다.
- 11은 테이블 없이 파일을 조회합니다. 별도의 TEXT 파티션 실습 ZIP을 DB 서버의
  `/srv/dfq/text-partition`에 풉니다. 파일과 디렉터리 READ 권한을 확인하세요.

## English

Use a lab database with unused names DOC_LAG_SENSOR and DOC_MQTT. Stop on CREATE errors and never
drop existing tables. Run 01 and then 02–07. Compare 02 with 07. Use 01 → 07 → 10 on earlier servers.
Script 08 creates and drops DOC_MQTT independently. Run each statement in 09 separately for
expected errors. Use 10 to drop the table from 01. Script 11 reads the separate TEXT partition
samples. Extract them to `/srv/dfq/text-partition` on the DB server and check read privileges.

## 日本語

DOC_LAG_SENSOR と DOC_MQTT が未使用の実習 DB で実行します。CREATE が失敗したら中断し、
既存テーブルを削除しないでください。01 の後に 02〜07 を実行して 02 と 07 を比較します。
旧サーバーでは 01 → 07 → 10 を実行します。08 は単独で DOC_MQTT を作成・削除します。
09 はエラー確認用です。1文ずつ実行し、最後に 10 で 01 のテーブルを削除します。
11 は別の TEXT パーティション実習用 ZIP を DB サーバーの `/srv/dfq/text-partition` に展開し、
読み取り権限を確認してから実行します。

[TEXT partition samples](https://docs.machbase.com/assets/dbms-9.0/time-series-sql/text-partition/samples.zip)

```bash
machsql -s 127.0.0.1 -P 5656 -u SYS -f 01-setup.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 02-delta.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 07-compatible.sql
machsql -s 127.0.0.1 -P 5656 -u SYS -f 10-cleanup.sql
```
