"""Check portable data routes, SQL schema, and graph invariants on the delivered package."""
import json
import sqlite3
from contextlib import closing
from pathlib import Path
from network_model import CollaborationModel,load_csv
from server import _initials_surname_match

ROOT=Path(__file__).resolve().parent


def main():
    assert _initials_surname_match('VAS Tolinggar','VINA AYU SUBAGTA TOLINGGAR')
    assert _initials_surname_match('V A S Tolinggar','VINA AYU SUBAGTA TOLINGGAR')
    assert not _initials_surname_match('VAS Wulandari','VINA AYU SUBAGTA TOLINGGAR')
    model=CollaborationModel.load(ROOT/'model.json')
    csv_model=CollaborationModel(load_csv(ROOT/'tables'))
    graph=model.graph()
    assert csv_model.graph()['edges']==graph['edges']
    assert csv_model.graph(evidence_scope='verified')['edges']==[]
    assert csv_model.metadata['provisional'] is True
    for aid,a in model.authors.items():
        for field in ('identity_status','identity_scope','source_work_id','source_url','source_byline_position'):
            assert str(a.get(field) or '')==str(csv_model.authors[aid].get(field) or ''),(aid,field)
    ignored={}
    with closing(sqlite3.connect(':memory:')) as db:
        db.executescript((ROOT/'schema.sql').read_text())
        for table in ('institutions','authors','works','authorships','affiliations'):
            columns={r[1]:r for r in db.execute(f'PRAGMA table_info({table})')}
            ignored[table]=sorted({k for row in model.tables[table] for k in row if k not in columns})
            for row in model.tables[table]:
                clean={}
                for k,v in row.items():
                    if k not in columns:continue
                    if v in ('',None):
                        if columns[k][4] is not None:continue
                        v=None
                    clean[k]=v
                keys=list(clean)
                db.execute(f"INSERT INTO {table} ({','.join(keys)}) VALUES ({','.join('?' for _ in keys)})",list(clean.values()))
        for wid,w in model.works.items():
            for tag in w['topics']:db.execute('INSERT INTO work_topics VALUES (?,?)',(wid,tag))
            for tag in w['sdgs']:db.execute('INSERT INTO work_sdgs VALUES (?,?)',(wid,int(tag)))
        assert not list(db.execute('PRAGMA foreign_key_check'))
        pairs={(a,b):n for a,b,n in db.execute('''SELECT a.author_id,b.author_id,COUNT(DISTINCT a.work_id)
            FROM authorships a JOIN authorships b ON a.work_id=b.work_id AND a.author_id<b.author_id
            JOIN works w ON w.work_id=a.work_id WHERE w.collaboration_status!='excluded'
            GROUP BY a.author_id,b.author_id''')}
        assert pairs=={(e['source'],e['target']):e['weight'] for e in graph['edges']}
    # Returned graph must not let callers mutate cached model results.
    graph['edges'][0]['weight']=-1
    assert model.graph()['edges'][0]['weight']>0
    edge=model.graph()['edges'][0]
    assert len(model.evidence(edge['source'],edge['target'])['works'])==edge['weight']
    assert model.network(edge['source'],evidence_scope='verified')['displayed_edges']==0
    report=dict(csv_json_graph_equivalent=True,csv_identity_fields_preserved=True,sql_import_and_foreign_keys=True,
        sql_projection_matches=True,cache_mutation_isolated=True,strict_verified_edges=0,
        compound_initials_match=True,
        api_evidence_matches_weight=True,extra_fields_to_preserve_outside_core_schema=ignored,
        note='Core SQL checks do not prove real-world authorship or identity; preserve extra fields and dataset metadata in backend storage.')
    (ROOT/'integration_checks.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))


if __name__=='__main__':main()
