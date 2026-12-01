"""Verify this standalone handoff and generate concrete API examples."""
import argparse
import hashlib
import json
from pathlib import Path
from network_model import CollaborationModel

ROOT=Path(__file__).resolve().parent


def main():
    parser=argparse.ArgumentParser();parser.add_argument('--http',action='store_true');args=parser.parse_args()
    manifest=ROOT/'manifest_sha256.json'
    if manifest.exists():
        for name,expected in json.loads(manifest.read_text()).items():
            assert hashlib.sha256((ROOT/name).read_bytes()).hexdigest()==expected,name
    model=CollaborationModel.load(ROOT/'model.json');graph=model.graph()
    saved=json.loads((ROOT/'full_graph.json').read_text(encoding='utf-8'))
    assert graph['edges']==saved['edges']
    assert len(model.works)>=1005 and len(graph['edges'])>=4006
    assert len(model.graph(evidence_scope='verified')['edges'])==0
    edge=graph['edges'][0];a,b=edge['source'],edge['target']
    examples={'catalog':model.catalog(),'network':model.network(a),'path':model.shortest_path(a,b),
              'evidence':model.evidence(a,b)}
    optional=CollaborationModel.load(ROOT/'opsional_jejaring_kampus/model.json')
    assert len(optional.graph(level='institution')['edges'])==4
    examples['institution_network']=optional.network('unib',level='institution')
    (ROOT/'examples').mkdir(exist_ok=True)
    for name,value in examples.items():
        (ROOT/'examples'/f'{name}.json').write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding='utf-8')
    report={'model_load':True,'saved_graph_matches':True,'works':len(model.works),
            'author_labels':len(model.authors),'candidate_edges':len(graph['edges']),
            'verified_edges':0,'institution_subset_edges':4,'http_checked':False,
            'example_source':a,'example_target':b}
    if args.http:
        from server import make_server
        from threading import Thread
        from urllib.request import urlopen
        from urllib.error import HTTPError
        from urllib.parse import urlencode
        server=make_server(model,0);thread=Thread(target=server.serve_forever,daemon=True);thread.start()
        routes={'health':'/api/health','catalog':'/api/catalog','network':'/api/network?'+urlencode({'focal_id':a}),
                'path':'/api/path?'+urlencode({'source':a,'target':b}),
                'evidence':'/api/evidence?'+urlencode({'source':a,'target':b})}
        try:
            for name,route in routes.items():
                with urlopen(f'http://127.0.0.1:{server.server_port}'+route,timeout=10) as response:
                    value=json.load(response)
                    assert value==({'status':'ok','is_demo':False,'schema_version':'1.0'} if name=='health' else examples[name])
            for route in ('/','/app.js','/style.css','/logo-unib.png'):
                with urlopen(f'http://127.0.0.1:{server.server_port}'+route,timeout=10) as response:
                    assert response.status==200 and response.read()
                    if route=='/logo-unib.png':
                        assert response.headers.get_content_type()=='image/png'
            with urlopen(f'http://127.0.0.1:{server.server_port}/api/researcher-mappings',timeout=10) as response:
                mappings=json.load(response)['researchers']
                assert mappings['652']['author_id'] in model.authors
                assert mappings['652']['sinta_id']=='6699829'
                profile=mappings['1052']
                assert profile['author_id'] in model.authors
                assert profile['sinta_id']=='6997673'
                assert profile['source_label']=='VAS Tolinggar'
                assert profile['match_method']=='unique_initial_surname'
                profile_graph=model.network(profile['author_id'],depth=3)
                profile_nodes={node['id']:node for node in profile_graph['nodes']}
                assert profile_nodes[profile['author_id']]['work_count']>=5
                neighbors={
                    profile_nodes[edge['target'] if edge['source']==profile['author_id'] else edge['source']]['label'].casefold()
                    for edge in profile_graph['edges']
                    if profile['author_id'] in (edge['source'],edge['target'])
                }
                assert {
                    'as sueni','hr cita','w wiranti','e wulandari','r akbar',
                    'zj fernando','vp nugraha','mk sh','r putranto'
                }.issubset(neighbors)
                exact_candidates=[m for m in mappings.values() if m.get('confirmation')=='exact_name_match_candidate']
                initials_candidates=[m for m in mappings.values() if m.get('confirmation')=='initials_surname_match_candidate']
                database_mappings=[
                    (researcher_id,mapping) for researcher_id,mapping in mappings.items()
                    if mapping.get('confirmation')=='database_researcher_id'
                ]
                assert exact_candidates and initials_candidates
                for mapping in exact_candidates:
                    normalize=lambda value:' '.join(value.casefold().split())
                    assert normalize(mapping['sinta_name'])==normalize(mapping['source_label'])
                    assert mapping['author_id'] in model.authors
                for mapping in initials_candidates:
                    assert mapping['author_id'] in model.authors
                    assert mapping['match_method']=='unique_initial_surname'
                    assert mapping['author_id'] in model.authors
                for researcher_id,mapping in database_mappings:
                    assert mapping['researcher_id']==researcher_id
                    assert mapping['source_publication_ids']
                    assert mapping['author_id'] in model.authors
                    assert model.authors[mapping['author_id']]['portal_researcher_id']==researcher_id
                    assert model.network(mapping['author_id'],depth=1)['displayed_edges']>0
            cases=[('/api/network?'+urlencode({'focal_id':a,'evidence_scope':'verified'}),200),
                   ('/api/network?'+urlencode({'focal_id':a,'year_from':2020,'year_to':2022}),200),
                   ('/api/network?'+urlencode({'focal_id':a,'depth':9}),400),
                   ('/api/network?'+urlencode({'focal_id':a,'year_from':2025,'year_to':2020}),400),
                   ('/api/network?'+urlencode({'focal_id':a,'evidence_scope':'typo'}),400),
                   ('/api/network?focal_id=missing',404),('/api/network',400),
                   ('/api/catalog?unexpected=yes',400),('/api/catalog?x=1&x=2',400),('/missing',404)]
            for route,expected in cases:
                try:
                    with urlopen(f'http://127.0.0.1:{server.server_port}'+route,timeout=10) as response:
                        assert response.status==expected
                        value=json.load(response)
                        if 'verified' in route:assert value['displayed_edges']==0
                        assert value['metadata']['provisional'] is True
                except HTTPError as exc:
                    with exc:
                        assert exc.code==expected
                        assert json.load(exc).get('error')
            report['http_additional_cases']=len(cases)
            report['profile_1052_direct_collaborators']=len(neighbors)
            report['http_checked']=True
        finally:
            server.shutdown();server.server_close();thread.join(timeout=5)
    (ROOT/'verification_result.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))


if __name__=='__main__':main()
