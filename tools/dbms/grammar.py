"""Extract documented Machbase SQL paths and generate SVG and text together.

Run this against a reviewed, clean nfx source checkout. No source code
or development checkout is needed by the website. Without --write the check is read-only.
"""
from __future__ import annotations
import argparse
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from railroad import diagram

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'data/dbms'
LABELS = Path(__file__).with_name('grammar_labels.json')
LOCK = Path(__file__).with_name('grammar.lock.json')
BASES = {'kr': '/kr/dbms/', 'en': '/dbms/', 'ja': '/ja/dbms/'}
LINKS = {
    '조회문':'sql/syntax/select-syntax/', '시간 조인':'sql/syntax/time-series-join-syntax/',
    'WITH 절':'sql/syntax/cte-syntax/', '테이블':'tables/', '대상':'sql/syntax/dml-syntax/',
    '입력':'sql/syntax/select-syntax/', '시각 지정':'sql/syntax/source-provenance-syntax/',
    '시간 조건':'sql/syntax/select-syntax/', '시간 키':'sql/syntax/source-provenance-syntax/',
    'LATEST 절':'sql/syntax/latest-on-syntax/', 'SAMPLE 절':'sql/syntax/sample-fill-syntax/',
    'SUBSAMPLE 절':'sql/syntax/subsample-syntax/', 'PIVOT 절':'sql/syntax/pivot-syntax/',
    '출처 절':'sql/syntax/source-provenance-syntax/', 'SERIES 절':'sql/syntax/series-syntax/',
    '힌트':'sql/syntax/select-hint-syntax/', '타입':'sql/types/', '함수':'sql/functions/',
    '윈도 범위':'query/rows/', '읽기 옵션':'files/read/read-options/', '형식':'files/read/formats/',
    '저장 형식':'files/export/formats/', '동률 정책':'troubleshooting/tie-conflict/',
    '설정명':'reference/configuration/', '열 정의':'sql/syntax/ddl-syntax/',
    '권한':'operations/security/privileges/', '파일 경로':'files/read/multiple-files/',
    '집계 주기':'tables/rollup/','출력 경로':'files/export/', '정렬 기준':'sql/syntax/select-syntax/',
    '표본 함수':'query/subsample/', '페이지 범위':'sql/syntax/select-syntax/',
    'STAGE 이름':'stage/', '기준 위치':'stage/storage/',
}
LEX = {'UMOUNT':'UMOUNT','LP':'(', 'RP':')','EQ':'=','COMMA':',','T_LPAREN':'(','T_RPAREN':')','T_COMMA':',',
       'T_HINT_BEGIN':'/*+','T_HINT_END':'*/','T_READ_INFER':'READ_INFER',
       'PROVENANCE_WITH':'WITH','WJ_RANGE':'RANGE','TS_TYPED':'TIMESTAMP',
       'PAGE_SKIP':'OFFSET', 'PAGE_ONLY':'ONLY', 'PAGE_FETCH':'FETCH', 'WJ_CURRENT':'CURRENT',
       'ON_ERROR':'ON','SOURCE_WITH':'WITH','SUBSAMPLE_NULLS':'NULLS',
       'HZN_RANGE':'RANGE','EXECUTE':'EXEC','FIELDS':'COLUMNS','T_ID':'<이름>',
       'T_FLOAT':'<비율>','T_INTEGER':'<정수>'}
NAMES = {
    'LP':'(', 'RP':')','STRING':"<문자열>",'ID':'<이름>','INTEGER':'<정수>',
    'hint_opt':'[<힌트>]', 'distinct':'[{ DISTINCT | ALL }]','selcollist':'<선택 목록>',
    'from_opt':'[FROM <입력>]','where_opt':'[WHERE <조건>]','duration_opt':'[<시간 조건>]',
    'time_latest_opt':'[<LATEST 절>]','time_sample_opt':'[<SAMPLE 절>]',
    'groupby_opt':'[GROUP BY <그룹 키>+]', 'having_opt':'[HAVING <조건>]',
    'time_subsample_opt':'[<SUBSAMPLE 절>]','time_provenance_opt':'[<출처 절>]',
    'result_order':'[ORDER BY <정렬 기준>+]', 'seriesby_opt':'[<SERIES 절>]','limit_opt':'[<페이지 범위>]',
    'with_clause':'<WITH 절>', 'table_obj':'<테이블>', 'nm':'<이름>','expr':'<식>', 'id_expr':'<열>',
    'select':'<조회문>','select_no_with':'<SELECT 본문>', 'insert_target':'<대상>',
    'copy_target':'[VALIDATE] COPY <테이블> [METADATA] [( <열>+ )]',
    'copy_strings':'<파일 경로>+', 'copy_format_opt':'[FORMAT <형식>]',
    'copy_options_opt':'[WITH ( <읽기 옵션>+ )]', 'by_name_opt':'[BY NAME]',
    'insert_error':'[ON ERROR { STOP | IGNORE }]',
    'insert_select_target':'[VALIDATE] INSERT INTO <테이블> [METADATA]',
    'itemlist':'<값>+', 'opt_dupkey_update':'[<중복 키 처리>]','update_exprlist':'<열 대입>+',
    'copy_file_mode':'[MODE { CREATE | REPLACE }]','copy_file_profile':'[WITH ( <S3 프로필 옵션> )]',
    'ts_precision':'[( <정밀도> )]','viewcollist_opt':'[( <열>+ )]',
    'time_latest_keys':'<그룹 키>+', 'time_tie_opt':'[<동률 정책>]','time_tie_keys':'<순서 키>',
    'sample_interval':'<시간 간격>', 'sample_bounds':'[FROM <시작> TO <끝>]',
    'sample_fill':'[FILL ( <채움 규칙>+ )]','sample_align':'[<정렬 기준 시각>]','sample_expected':'[<예상 키>]',
    'subsample_nulls_opt':'[NULLS { KEEP | IGNORE }]','time_interpolate_gap':'<허용 간격>',
    'window_join_bound':'<경계>','window_prevailing_opt':'[<직전값 포함>]',
    'horizon_offsets':'<오프셋>+', 'time_tie_columns':'<열>+', 'func_expr':'<함수> ( <인자 목록> )',
    'over_partition_opt':'[PARTITION BY <식>+]','over_order_opt':'[ORDER BY <정렬 기준>+]',
    'rows_frame_opt':'[<윈도 범위>]','rows_frame_bound':'<경계>', 'exprlist':'<식>+',
    'if_exists_opt':'[IF EXISTS]', 'if_not_exists_opt':'[IF NOT EXISTS]',
    'optional_savepoint':'[SAVEPOINT]', 'username':'<사용자>', 'password':'<암호>',
    'priv_list':'<권한>+', 'grant_target':'<대상 객체>', 'insert_meta':'[METADATA]',
    'session_value':'<설정값>', 'sysnum':'<숫자>', 'index_obj':'<인덱스>',
    'backup_time_range':'[FROM <시작> TO <끝>]', 'restore_owner_remap_list':'[<소유자 매핑>]',
    'restore_replace_opt':'[<교체 옵션>]', 'cte_list':'<CTE 정의>+', 'cte_columns_opt':'[( <열>+ )]',
    'pivot_in':'<피벗 키와 값>', 'search_table':'TABLE <테이블> [<별칭>]', 'search_options':'<검색 옵션>+',
    'unsigned64':'<정수>','ID_list':'<이름>+', 'rollup_column_opt':'[<집계 열>]',
    'rollup_wakeup_opt':'[WAKEUP INTERVAL <정수> <단위>]', 'opt_extension':'[EXTENSION]',
    'table_prop_list':'[<테이블 속성>]','orderby_opt':'[ORDER BY <정렬 기준>+]','rollup_where_opt':'[WHERE <조건>]',
    'create_table':'CREATE [<테이블 유형>] TABLE [IF NOT EXISTS] <테이블>',
    'create_table_args':'( <열 정의>+ [ , <기본 키> ] )','opt_table_metadata_args':'[METADATA ( <메타 열>+ )]',
    'with_rollup_opt':'[<ROLLUP 설정>]', 'tablespace_name':'[TABLESPACE <공간 이름>]',
    'index_column_list':'( <인덱스 열>+ )','index_type':'<인덱스 유형>',
    'opt_index_tablespace_name':'[<저장 공간>]', 'proplist':'[<인덱스 속성>]',
    'policy_level_opt':'[<암호 정책>]','header_info':'[<헤더 설정>]','field_info':'[<필드 설정>]',
    'encoding_info':'[<인코딩>]','line_info':'[<행 구분>]','tbs_info':'[<저장 공간>]',
    'auto_info':'[<자동 인식>]','ignore_info':'[<건너뛸 행>]','size_info':'[<최대 행 길이>]',
    'trim_info':'[<공백 처리>]','error_action':'[ON ERROR { STOP | IGNORE }]',
}
def productions(path):
    # A production ends at the Lemon dot before its C action; skip C strings
    # and comments without splitting multi-line rules or inferring C behavior.
    text = path.read_text()
    text = re.sub(r'/\*.*?\*/',' ',text,flags=re.S)
    text = re.sub(r'//[^\n]*',' ',text)
    rules = defaultdict(list)
    for lhs, rhs in re.findall(r'(?m)^\s*([a-z]\w*)(?:\(\w+\))?\s*::=\s*([\w\s()|]*)\s*\.', text):
        rules[lhs].append(re.sub(r'\(\w+\)', '', rhs).split())
    marked = len(re.findall(r'(?m)^\s*[a-z]\w*(?:\(\w+\))?\s*::=',text))
    if marked != sum(map(len,rules.values())):
        raise ValueError(f"{path.name}: unexpected Lemon syntax, review new rules")
    return rules


def lexer(path):
    words = defaultdict(list)
    for text,token in re.findall(r'(?m)^\s*"([^"\n]+)"\s*\{\s*return\s+(\w+)\s*;',path.read_text()):
        words[token.removeprefix('TK_')].append(text)
    return words


def digest(data):
    return sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()[:16]


def build(engine, lang='kr'):
    labels = json.loads(LABELS.read_text(encoding='utf-8'))

    def translate(label):
        if lang == 'kr' or not re.search('[가-힣]', label):
            return label
        return labels[label][lang]

    qpp = Path(engine)/'qp/src/qpp'
    files = ['parse.ly','parse1.ly','qppHintParse.ly','qppLexer.re','qppHintLexer.re','qppStage.c','qppBackupS3.c']
    sql,alt,hints = (productions(qpp/f) for f in files[:3])
    lex = {**lexer(qpp/files[3]), **lexer(qpp/files[4])}
    # Contextual IDs (FILE, FORMAT, NAME, RECURSIVE…) are verified using
    # the grammar actions/lexer and the public SQL tests, not generic ID names.
    keywords = {k:a[0] for k,a in lex.items() if len(a)==1}
    named = {**keywords,**LEX,**NAMES}
    paths = {}
    def production(symbol, pattern):
        rows=[x for x in (hints if symbol=='hint' else sql)[symbol]
              if re.fullmatch(pattern,' '.join(x))]
        if len(rows)!=1:
            raise ValueError(f"{symbol} / {pattern}: expected one rule, found {len(rows)}")
        return rows[0]
    def render(row, **rename):
        lookup={**named,**rename}
        if any(w not in lookup for w in row):
            raise ValueError('Add a reviewed display name for '+str([w for w in row if w not in lookup]))
        return ' '.join(lookup[w] for w in row if lookup[w])
    def add(slug,title,expr,note):
        assert slug not in paths
        # Translate display names only. SQL tokens, grammar operations and paths stay intact.
        targets = {translate(k): BASES[lang] + LINKS[k]
                   for k in re.findall(r'<([^<>]+)>', expr) if k in LINKS}
        expr = re.sub(r'<([^<>]+)>', lambda m: '<' + translate(m[1]) + '>', expr)
        title, note = translate(title), translate(note)
        svg, ebnf = diagram(expr, title, targets, lang=lang)
        narrow, short = diagram(expr, title, targets, lane_width=270, lang=lang)
        if short.split() != ebnf.split():
            raise ValueError(f'{slug}: wrapping changed the SQL syntax')
        entry = {'title':title,'text':ebnf,'svg':svg,'note':note}
        if svg != narrow:
            entry['narrow'] = narrow
        paths[slug] = entry
    def show(slug,title,lhs,pattern,note,**rename):
        add(slug,title,render(production(lhs,pattern),**rename),note)
    def alternatives(lhs):
        return '{ '+' | '.join(render(row) for row in sql[lhs])+' }'

    body = production('oneselect','SELECT .*')
    production('select','with_clause select_no_with')
    add('select','SELECT','[<WITH 절>] '+render(body),
        '절이 등장하는 순서입니다. 생략 가능한 절도 함께 쓸 수 있는 조합은 테이블과 질의 종류에 따라 달라집니다.')
    production('with_clause','WITH ID cte_list')
    add('with','WITH / WITH RECURSIVE','WITH [RECURSIVE] <CTE 정의>+ <SELECT 본문>',
        '자기 참조가 있는 정의의 초기항과 재귀항은 Standard의 TRANSACTION 입력만 허용합니다.')
    show('cte','CTE 정의','cte_definition','nm .*','선택한 컬럼 이름의 수와 하위 SELECT의 결과 열 수를 맞춥니다.',nm='<CTE 이름>')
    show('view','CREATE VIEW','cmd','CREATE VIEW .*','뷰 이름 뒤에 결과 컬럼 목록을 지정할 수 있습니다.',table_obj='<뷰 이름>')
    show('create-table','CREATE TABLE','cmd','create_table .*','METADATA와 ROLLUP 등은 대상 유형에서 지원하는 옵션만 선택합니다.')
    for action in ('add','drop'):
        production('cmd',f'ALTER TABLE table_obj {action}_col_type .*')
        add('alter-'+action,'ALTER TABLE · '+action.upper()+' COLUMN',
            'ALTER TABLE <테이블> '+render(production(action+'_col_type', action.upper()+' COLUMN'))+' ( '+('<열 정의>' if action=='add' else '<열>')+' )',
            '단일 일반 컬럼을 대상으로 한 기본형입니다. 메타데이터와 필수 열의 변경 제약은 본문을 확인하세요.')
    show('rename','ALTER TABLE · RENAME','cmd','ALTER TABLE table_obj RENAME TO nm','기존 테이블의 새 이름을 지정합니다.',nm='<새 이름>')
    show('drop-table','DROP TABLE','cmd','DROP TABLE if_exists_opt table_obj','종속 객체를 함께 삭제하는 CASCADE는 별도 옵션입니다.')
    show('truncate','TRUNCATE TABLE','cmd','TRUNCATE TABLE table_obj','실행 전 대상과 커밋 범위를 확인하세요.')
    show('create-index','CREATE INDEX','create_index_header','CREATE INDEX if_not_exists_opt index_obj ON table_obj',
         '일반 인덱스의 이름과 대상입니다. 열 목록을 적고 유형 생략이 허용되는 대상에서는 기본 인덱스를 사용합니다.',table_obj='<테이블> ( <인덱스 열>+ ) [INDEX_TYPE <인덱스 유형>] [<저장 공간>] [<인덱스 속성>]')
    production('cmd','create_index_header index_column_list INDEX_TYPE .*')
    production('cmd','create_index_header index_column_list opt_index_tablespace_name proplist')
    show('drop-index','DROP INDEX','cmd','DROP INDEX index_obj','일반 인덱스의 기본형입니다.')
    show('insert','INSERT INTO … VALUES','cmd','INSERT INTO insert_target VALUES .*',
         '값 목록은 대상 컬럼의 순서를 따릅니다. ON ERROR IGNORE는 단일 VALUES에 적용되지 않습니다.',
         insert_target='<테이블> [METADATA] [( <열>+ )]')
    show('update','UPDATE','cmd','UPDATE table_obj SET update_exprlist WHERE expr',
         '필터가 있는 형태입니다. WHERE 생략 가능 여부는 테이블 유형에 따라 확인합니다.',expr='<조건>')
    show('delete','DELETE','cmd','DELETE FROM table_obj WHERE expr',
         '조건식 기반 삭제의 기본형입니다. 저장 유형별 삭제 단위를 확인합니다.',expr='<조건>')
    for clause in ['SELECT','COPY']:
        if clause=='COPY':
            production('copy_target','VALIDATE COPY insert_target')
            row=production('cmd','copy_target FROM ID copy_strings .*')
            normal=render(row,ID='FILE')
            note='대상 컬럼 목록과 BY NAME은 동시에 지정할 수 없습니다. 여러 경로는 각각 따옴표로 감쌉니다.'
            name='copy-from-file'
        else:
            production('insert_select_target','VALIDATE INSERT INTO insert_target')
            row=production('cmd','insert_select_target by_name_opt select insert_error')
            normal=render(row,by_name_opt='[{ ( <열>+ ) | BY NAME }]')
            note='BY NAME은 SELECT 앞에 둡니다. 단일 VALUES 입력과 구분하세요.'
            name='insert-select'
        add(name,'COPY FROM FILE' if clause=='COPY' else 'INSERT SELECT',normal,note)
        add('validate-'+clause.lower(),'VALIDATE '+('COPY' if clause=='COPY' else 'INSERT'),normal.replace('[VALIDATE]','VALIDATE'),note)
    production('copy_strings','copy_strings COMMA STRING')
    production('by_name_opt','BY ID')
    production('insert_error','ON_ERROR ERROR IGNORE')
    production('insert_error','ON_ERROR ERROR STOP')
    cp=production('cmd','COPY LP select RP TO ID STRING ID ID .*')
    add('copy-to-file','COPY TO FILE',render(cp[:5])+' FILE <출력 경로> FORMAT <저장 형식> '+render(cp[9:]),
        '기본 출력은 파일 한 개입니다. MODE와 WITH의 허용 옵션은 저장 위치에 따라 다릅니다.')
    load=production('cmd','LOAD nm INFILE .*')
    add('load','LOAD DATA INFILE','LOAD DATA '+render(load[2:],nm='<테이블>',STRING='<파일 경로>'),'LOAD와 COPY는 옵션 이름과 입력 범위가 다릅니다.')
    production('seltablist','stl_prefix nm LP exprlist RP .*')
    add('read','READ','READ ( <파일 경로>+ [ , <읽기 옵션>+ ] )','일반 파일의 위치 인자 형식입니다. SQL 입력·목록·검사 모드는 하단의 별도 옵션을 확인하세요.')
    show('sample','SAMPLE BY','time_sample_opt','SAMPLE .*','구간을 만든 뒤 채움 방식과 정렬 기준 시각을 지정합니다.')
    show('subsample','SUBSAMPLE','time_subsample_opt','TS_SUBSAMPLE .*','원본 행에서 표본을 고르는 기본형입니다. 처리할 시간축과 키를 확인합니다.',expr='<표본 함수>',subsample_nulls_opt='[<NULL 처리>]')
    show('latest','LATEST ON','time_latest_opt','TS_LATEST .*','동일 시각의 후보가 여러 개라면 고유한 순서 키를 지정하세요.')
    show('pivot','PIVOT','pivot_opt','PIVOT .*','열로 펼칠 값과 그룹 키를 지정합니다.')
    show('series','SERIES BY','seriesby_opt','SERIES BY expr','연속 구간의 경계를 정하는 식을 지정합니다.')
    show('over','OVER','term_expr','func_expr OVER LP .*','인자 수, 정렬과 프레임 지원은 함수별로 다릅니다.')
    show('rows','ROWS BETWEEN','rows_frame_opt','ROWS BETWEEN .*','프레임의 시작과 끝은 물리적인 행 순서를 기준으로 정합니다.')
    show('source','WITH SOURCE','time_source_meta_opt','SOURCE_WITH .*','입력별 출처 메타데이터 설정입니다.',ID='SOURCE')
    production('time_provenance_opt','PROVENANCE_WITH ID AS nm')
    production('time_provenance_opt','PROVENANCE_WITH ID')
    add('provenance','WITH PROVENANCE','WITH PROVENANCE [AS <별칭>]','별칭이 필요 없으면 AS와 이름을 함께 생략합니다.')
    for key,token in [('asof','ASOF'),('lt','TS_LT'),('nearest','NEAREST'),('splice','TS_SPLICE'),('window','WJ_WINDOW'),('interpolate','INTERPOLATE'),('horizon','HZN_JOIN')]:
        start='<왼쪽 입력> '+render(production('joinop',token+' JOIN'))+' <오른쪽 입력> ON <키 조건> '
        if key=='window':
            end=render(production('time_join_opt','WJ_RANGE .*'))
        elif key=='interpolate':
            branch=production('time_join_opt','FIELDS .*')
            end=render(branch[:4])+' MAX GAP '+render(branch[6:])
        elif key=='horizon':
            end=render(production('horizon_clause_opt','HZN_LIST LP horizon_offsets RP AS nm'),nm='<별칭>')
        elif key=='splice':
            end='[<동률 정책>]'
        else:
            production('time_join_opt','time_tolerance_opt time_tie_opt')
            end='[TOLERANCE <허용차>] [<동률 정책>]'
        add(key,key.upper()+' JOIN',start+end,'ON으로 키를 연결한 대표 경로입니다. 입력에는 필요에 따라 별칭과 TIMESTAMP 지정을 포함합니다.')
    main = production('create_rollup','CREATE ROLLUP if_not_exists_opt ID ON .*')
    add('rollup','CREATE ROLLUP', render(main[:4],ID='<롤업 이름>')+' '+render(main[4:],ID='<단위>'),
        'TAG 원본에 만드는 기본 경로입니다. ORDER BY는 정렬 EXTENSION에서 사용합니다.')
    show('custom-rollup','CREATE ROLLUP · 사용자 정의','create_rollup','CREATE ROLLUP if_not_exists_opt ID INTO .*','집계 결과를 저장할 대상과 조회문을 함께 지정합니다.',ID='<이름 또는 단위>')
    ret = production('create_retention','CREATE RETENTION .*')
    add('retention','CREATE RETENTION',render(ret[:3],ID='<정책 이름>')+' '+render(ret[3:],ID='<단위>'), 'DURATION은 보유 기간, INTERVAL은 정책 실행 간격입니다.')
    add('transaction','트랜잭션 제어',alternatives('fake_stmt'),'각 경로가 독립 문장입니다. ROLLBACK TO는 지정한 저장점까지 변경을 되돌립니다.')
    show('session','ALTER SESSION SET','cmd','ALTER SESSION SET nm EQ session_value','현재 연결에 적용하는 설정입니다.',nm='<설정명>')
    show('system','ALTER SYSTEM SET','cmd','ALTER SYSTEM SET nm EQ sysnum','숫자 설정 변경의 예입니다. 동적 변경 가능 여부를 확인하세요.',nm='<설정명>')
    show('mount','MOUNT DATABASE','cmd','MOUNT DATABASE STRING TO nm','별칭으로 읽기 전용 조회를 수행합니다.',STRING='<백업 경로>',nm='<별칭>')
    # The two parsers share these rules. The lexer combines SHOW STAGES, and qppStage.c checks contextual ID arguments.
    def shared_rule(lhs, rhs):
        row = production(lhs, rhs)
        if row not in alt[lhs]:
            raise ValueError(f'parse1.ly does not support {lhs} ::= {rhs}')
        return row

    stage_words = set(re.findall(r'qppStageWord\(\w+,\s*"([A-Z]+)"\)', (qpp/'qppStage.c').read_text()))
    required = set('LOCATION PROFILE READ ONLY WRITE COMMENT FILE DIRECTORY'.split())
    if not required <= stage_words:
        raise ValueError(f'Review contextual STAGE keywords: {required - stage_words}')
    tokens = (qpp/'qppLexer.re').read_text()
    if 'TK_SHOW_STAGES' not in tokens or 'TK_LIST_STAGE' in tokens:
        raise ValueError('Review STAGE lexer and directory queries')
    # Verify both parsers. SHOW BACKUP is dispatched before the regular grammar.
    for symbol, rhs in [
        ('backup_database', 'DATABASE nm'), ('backup_source', 'backup_database'),
        ('backup_source', 'TABLE index_obj'), ('backup_medium', 'DISK'), ('backup_medium', 'ID'),
        ('backup_options', 'WITH LP backup_option_list RP'),
        ('backup_policy_source', 'DATABASE'), ('backup_policy_source', 'backup_database'),
        ('backup_policy_source', 'TABLE table_obj'), ('backup_time_range', 'FROM expr TO expr'),
        ('cmd', 'MOUNT TABLE index_obj table_alias IN DATABASE STRING'),
        ('cmd', 'UMOUNT TABLE nm IN DATABASE STRING'),
        ('cmd', 'BACKUP_VERB BACKUP STRING'), ('cmd', 'DROP BACKUP STRING'),
        ('cmd', 'CREATE BACKUP ID nm ON backup_policy_source INTO backup_medium EQ STRING backup_policy_words backup_options'),
        ('cmd', 'ALTER BACKUP ID nm ID'), ('cmd', 'EXECUTE BACKUP ID nm'), ('cmd', 'DROP BACKUP ID nm'),
        ('restore_replace_opt', 'REPLACE'),
        ('cmd', 'RESTORE DATABASE nm FROM backup_medium EQ STRING restore_owner_remap_list restore_replace_opt')
    ]:
        shared_rule(symbol, rhs)
    for scope in ('DATABASE', 'backup_source'):
        for option in ('backup_time_range', 'AFTER STRING'):
            shared_rule('cmd', f'BACKUP {scope} {option} INTO backup_medium EQ STRING backup_options')
    dispatch = (qpp/'qppBackupS3.c').read_text()
    if not all(key in dispatch for key in ('qppBackupShow', '"SHOW"', '"POLICIES"')):
        raise ValueError('Review SHOW BACKUP dispatch')
    destination = ' INTO { DISK | S3 } = <백업 경로> [WITH ( <백업 옵션> )]'
    target = '{ DATABASE [<DB 이름>] | TABLE <테이블> }'
    add('backup','BACKUP DATABASE', 'BACKUP DATABASE [<DB 이름>] [FROM <시작> TO <끝>]' + destination,
        '기본 DB에서 이름을 생략하면 인스턴스 전체입니다.')
    add('backup-table','BACKUP TABLE','BACKUP TABLE <테이블> [FROM <시작> TO <끝>]' + destination,
        '현재 DB에서 테이블을 선택합니다.')
    add('incremental','BACKUP AFTER','BACKUP ' + target + ' AFTER <기준 경로>' + destination,
        '전체 또는 증분 시점과 같은 부모 아래 새 이름을 지정합니다.')
    add('backup-show','SHOW BACKUP','SHOW BACKUP [ { <백업 경로> | POLICIES } ]',
        '경로를 생략하면 현재 서버의 이력입니다.')
    add('backup-manage','VERIFY / DROP / RECLAIM','{ VERIFY | DROP | RECLAIM } BACKUP <백업 경로>',
        'RECLAIM에는 부모 경로를 지정합니다.')
    add('mount-table','MOUNT TABLE','MOUNT TABLE <테이블> [AS <별칭>] IN DATABASE <백업 경로>',
        '백업 안의 테이블을 현재 DB에 연결합니다.')
    add('umount-table','UMOUNT TABLE','UMOUNT TABLE <별칭> IN DATABASE <백업 경로>',
        '마운트할 때 부여한 별칭을 사용합니다.')
    add('backup-policy','CREATE BACKUP POLICY','CREATE BACKUP POLICY <정책 이름> ON ' + target +
        ' INTO { DISK | S3 } = <백업 경로> <일정> [FULL EVERY <정수> RUNS] [RETAIN <정수> DAYS] [KEEP LAST <정수>] [WITH ( <백업 옵션> )]',
        '일정은 EVERY 또는 CRON으로 지정합니다.')
    add('backup-policy-actions','BACKUP POLICY',
        '{ ALTER BACKUP POLICY <정책 이름> { ENABLE | DISABLE } | { EXECUTE | DROP } BACKUP POLICY <정책 이름> }',
        '정책 삭제 후에도 백업은 남습니다.')
    show('restore','RESTORE DATABASE','cmd','RESTORE DATABASE .* restore_replace_opt',
         '논리 복원은 인스턴스의 STAGE를 유지합니다. REPLACE는 마지막에 지정합니다.',
         nm='<DB 이름>',STRING='<백업 경로>',backup_medium='{ DISK | S3 }',restore_replace_opt='[REPLACE]')
    obj = '[<소유자> .] <STAGE 이름>'
    mode = 'READ { ONLY | WRITE }'
    create = shared_rule('stage_create','CREATE STAGE if_not_exists_opt index_obj')
    shared_rule('stage_create','stage_create ID STRING')
    shared_rule('stage_create','stage_create ID ID')
    shared_rule('cmd','stage_create')
    add('create-stage','CREATE STAGE',
        render(create, index_obj=obj) +
        f" {{ [{mode}] | LOCATION <기준 위치> [PROFILE <프로필 이름>] [{mode}] [COMMENT <설명>] }}",
        'LOCATION을 생략하면 Internal입니다. External 등록은 SYS만 가능합니다.')
    rename = shared_rule('cmd','ALTER STAGE index_obj RENAME TO nm')
    shared_rule('cmd','ALTER STAGE index_obj SET ID ID')
    add('alter-stage','ALTER STAGE',render(rename[:3],index_obj=obj) +
        ' { SET ' + mode + ' | ' + render(rename[3:],nm='<새 이름>') + ' }',
        'Internal의 모드는 소유자와 SYS가, External의 모드는 SYS만 변경합니다.')
    for verb in ('COPY', 'RENAME'):
        shared_rule('cmd', f'ALTER STAGE index_obj {verb} ID STRING TO STRING')
    shared_rule('cmd', 'ALTER STAGE index_obj ADD ID if_not_exists_opt STRING')
    shared_rule('cmd', 'ALTER STAGE index_obj DROP ID if_exists_opt STRING stage_drop_mode')
    for option in ('', 'RESTRICT', 'CASCADE'):
        shared_rule('stage_drop_mode', option)
    for kind in ('FILE', 'DIRECTORY'):
        choices = [
            f'{verb} {kind} <원본 경로> TO <대상 경로>' for verb in ('COPY', 'RENAME')
        ]
        choices.append(f'DROP {kind} [IF EXISTS] <경로>')
        if kind == 'DIRECTORY':
            choices[-1] += ' [ { RESTRICT | CASCADE } ]'
            choices.insert(0, 'ADD DIRECTORY [IF NOT EXISTS] <경로>')
        add('stage-' + kind.lower(), 'ALTER STAGE · ' + kind,
            'ALTER STAGE { @~ | ' + obj + ' } { ' + ' | '.join(choices) + ' }',
            '경로는 작은따옴표로 묶습니다. 상대 경로는 STAGE 루트에서 시작합니다.')
    drop = shared_rule('cmd','DROP STAGE if_exists_opt index_obj')
    shared_rule('cmd','DROP STAGE if_exists_opt index_obj CASCADE')
    add('drop-stage','DROP STAGE',render(drop,index_obj=obj) + ' [CASCADE]',
        'CASCADE는 Internal 전용이며 파일까지 삭제합니다. External의 파일은 남습니다.')
    shared_rule('cmd','SHOW_STAGES')
    add('show-stages','SHOW STAGES','SHOW STAGES','인스턴스에서 이 계정에 보이는 STAGE를 확인합니다.')
    desc = shared_rule('cmd','DESC STAGE index_obj')
    add('desc-stage','DESC STAGE',render(desc,index_obj='{ @~ | ' + obj + ' }'),
        '위치와 프로필은 SYS와 소유자에게만 표시됩니다.')
    for action, direction in [('GRANT','TO'), ('REVOKE','FROM')]:
        tail = f'ON STAGE index_obj {direction} nm'
        rule = shared_rule('cmd', f'{action} ID {tail}')
        shared_rule('cmd', f'{action} ID COMMA ID {tail}')
        add(action.lower()+'-stage',action+' ON STAGE',
            action+' { READ [ , WRITE ] | WRITE [ , READ ] } ' +
            render(rule[2:],index_obj=obj,nm='<사용자>'),
            '두 권한을 함께 지정할 때는 쉼표로 구분하고 같은 권한을 반복하지 않습니다.')
    show('grant','GRANT','cmd','GRANT priv_list ON table_obj TO username','테이블 권한을 부여하는 형태입니다.')
    show('revoke','REVOKE','cmd','REVOKE priv_list ON grant_target FROM username','필요한 권한과 영향을 확인한 후 회수하세요.')
    show('database','CREATE DATABASE','cmd','CREATE DATABASE .*','Standard의 논리 DB에 사용할 이름을 정합니다.',nm='<DB 이름>')
    show('execute','EXEC','cmd','EXECUTE nm LP itemlist RP','인자가 있는 서버 프로시저의 예입니다.',nm='<프로시저>')
    show('hint-sampling','SAMPLING','hint','T_SAMPLING .*','SELECT 힌트 주석 안에서 지정합니다.')
    show('hint-index','INDEX','hint','T_INDEX .*','첫 번째는 테이블 또는 별칭, 두 번째는 사용할 인덱스 이름입니다.')
    show('search','검색 함수','search_relation','nm LP search_table COMMA search_options RP',
         '검색 대상과 검색 옵션은 TEXT_SEARCH, VECTOR_SEARCH, HYBRID_SEARCH에서 각각 확인합니다.',nm='<검색 함수>')
    production('legacy_limit','LIMIT unsigned64 page_skip unsigned64')
    add('limit','LIMIT','LIMIT <행 수> [OFFSET <건너뛸 수>]','반환할 행 수를 먼저 지정하는 형태입니다.')
    production('page_offset','PAGE_SKIP page_arg page_rows_opt')
    production('page_fetch','PAGE_FETCH page_count page_rows PAGE_ONLY')
    add('offset','OFFSET / FETCH','OFFSET <건너뛸 수> [ { ROW | ROWS } ] [ FETCH { FIRST | NEXT } [<행 수>] { ROW | ROWS } ONLY ]',
        'OFFSET이 먼저 나오는 예입니다. LIMIT과 FETCH를 섞지 마세요.')
    show('timestamp','TIMESTAMP · 시간축','time_source_spec','TS_TIMESTAMP LP time_timestamp_column RP','시계열 연산에서 사용할 시각 컬럼을 지정합니다.',time_timestamp_column='<시간 키>')
    show('local-time','TIMESTAMP WITHOUT TIME ZONE','ts_decl','TS_TYPED ts_precision WITHOUT TS_TIME ZONE','정밀도는 소수 초 자릿수입니다.',TS_TIME='TIME')
    show('case','CASE','term_expr','CASE case_operand case_exprlist case_else END','WHEN과 THEN을 한 쌍으로 필요할 만큼 지정합니다.',
        case_operand='[<비교 식>]',case_exprlist='WHEN <식> THEN <결과> [<다음 조건 쌍>]',case_else='[ELSE <기본 결과>]')
    show('union-all','UNION ALL','select_no_with','select_no_with multiselect_op oneselect','지원되는 SELECT의 결과를 중복 제거 없이 이어 붙입니다.',
        multiselect_op='UNION ALL',oneselect='<SELECT 본문>')
    show('explain','EXPLAIN','cmd','extended select','FULL은 질의를 실제로 실행합니다.',extended='EXPLAIN [FULL]')
    show('create-user','CREATE USER','cmd','CREATE USER username IDENTIFIED BY password policy_level_opt','비밀번호로 인증하는 계정의 예입니다.')
    show('umount','UMOUNT DATABASE','cmd','UMOUNT DATABASE nm','마운트할 때 부여한 별칭을 사용합니다.',nm='<별칭>')
    show('tie','TIE · 동률 처리','time_tie_item','TIE nm BY time_tie_keys','순번으로 후보를 구분하는 경우입니다. SPLICE에서는 입력 방향도 명시할 수 있습니다.',nm='{ FIRST | LAST }')
    lock = {'inputs':{name:sha256((qpp/name).read_bytes()).hexdigest() for name in files},
            'productions':{f:{k:digest(v) for k,v in d.items()} for f,d in [('main',sql),('second',alt),('hint',hints)]},
            'lexer':{k:digest(v) for k,v in lex.items()},
            'differentRules':sorted(k for k in set(sql)|set(alt) if sql.get(k)!=alt.get(k))}
    return paths,lock


def main():
    ap=argparse.ArgumentParser()
    ap.add_argument('engine',type=Path,help='Path to the engine source checkout')
    ap.add_argument('--write',action='store_true',help='Refresh reviewed outputs')
    a=ap.parse_args()
    failed=False
    outputs=[]
    for lang in BASES:
        diagrams,lock = build(a.engine,lang)
        print(lang, len(diagrams),'diagrams;',len(lock['productions']['main']),'SQL rule groups')
        outputs.append((OUT / lang / 'grammar.json', diagrams))
    outputs.append((LOCK,lock))
    for p,data in outputs:
        now=json.dumps(data,indent=2,ensure_ascii=False,sort_keys=True)+'\n'
        if a.write:
            p.write_text(now)
        elif not p.exists() or p.read_text()!=now:
            failed=True
            print('Review drift:',p.relative_to(ROOT))
            if p.exists() and p==LOCK:
                old=json.loads(p.read_text())
                for key in ('inputs','lexer',*lock['productions']):
                    left,right=(old,data) if key in ('inputs','lexer') else (old.get('productions',{}),lock['productions'])
                    oldmap,newmap=left.get(key,{}),right.get(key,{})
                    changes=[k for k in sorted(set(oldmap)|set(newmap)) if oldmap.get(k)!=newmap.get(k)]
                    if changes:print(key,', '.join(changes))
    return int(failed)


if __name__=='__main__':
    sys.exit(main())
