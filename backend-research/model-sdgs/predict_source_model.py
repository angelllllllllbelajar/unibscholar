"""Local inference adapter. SVM margins are NOT probabilities or accuracy."""
import argparse
import json
import hashlib
import math
from pathlib import Path

import joblib
import numpy as np


def predict(bundle, texts):
    if bundle.get('format') not in ('sdg-source-single-label-2','sdg-weak-single-label-1'):
        raise ValueError('Unsupported model format')
    if not isinstance(texts,list) or not texts or any(not isinstance(t,str) or not t.strip() for t in texts):
        raise ValueError('Provide a nonempty list of nonempty text strings')
    model=bundle['model']
    x=model['features'].transform(texts)
    classifier=model['classifier']
    margins=np.asarray(classifier.decision_function(x))
    if margins.ndim==1:
        margins=np.column_stack([-margins,margins])
    results=[]
    for i in range(len(texts)):
        known=x[i].nnz>0
        order=np.argsort(-margins[i],kind='stable')[:3] if known else []
        ranked=[dict(sdg=int(classifier.classes_[j]),margin=float(margins[i,j])) for j in order]
        results.append(dict(candidate_sdg=ranked[0]['sdg'] if ranked else None,
            ranked_alternatives=ranked,status='needs_human_review',human_verified=False,
            reason='source_trained_model_suggestion' if known else 'no_known_features',
            note='One-label suggestion; alternatives are not verified multilabel assignments. Margins are not probabilities.'))
    return results


def apply_margin_policy(results, policy, model_sha256):
    if policy.get('model_sha256')!=model_sha256:
        raise ValueError('Margin policy belongs to a different model artifact')
    choice=policy.get('choice')
    threshold=None if choice is None else choice.get('threshold')
    if choice is not None and (type(threshold) not in (int,float) or not math.isfinite(threshold) or threshold<0):
        raise ValueError('Invalid margin threshold')
    for result in results:
        ranked=result['ranked_alternatives']
        gap=ranked[0]['margin']-ranked[1]['margin'] if len(ranked)>=2 else None
        result.update(margin_gap=gap,passes_margin_screen=bool(threshold is not None and gap is not None and gap>=threshold),
                      margin_screen_note='Validation-selected screen against unverified source labels; not verified accuracy. Human review remains required.')
    return results


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--model',type=Path,required=True)
    parser.add_argument('--text',required=True)
    parser.add_argument('--policy',type=Path)
    args=parser.parse_args()
    # Load only trusted local artifacts; joblib uses pickle serialization.
    results=predict(joblib.load(args.model),[args.text])
    if args.policy:
        results=apply_margin_policy(results,json.loads(args.policy.read_text(encoding='utf-8')),
                                    hashlib.sha256(args.model.read_bytes()).hexdigest())
    print(json.dumps(results,ensure_ascii=False,indent=2))
