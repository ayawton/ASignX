"""Cross-language feature parity and actual private word-model readiness."""
import sys, json, subprocess, unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
sys.path[:0] = [str(ROOT/'server/.recognition-deps'),str(ROOT/'server/recognition')]
import numpy as np
from body_features import body_features, body_sequence
from motion_gates import accepted_motion, accepts_dynamic
from engine import Models

class BodyContractTests(unittest.TestCase):
    def test_browser_feature_and_sequence_parity(self):
        source = """
import {bodyFeatures,bodySequence} from './client/src/recognition/bodyFeatures.js';
const body=[[.5,.2],[.5,.3],[.3,.5],[.7,.5],[.2,.7],[.8,.7],[.4,.2],[.6,.2]];
const samples=Array.from({length:12},(_,i)=>({time:i*70,hands:[Array.from({length:21},(_,j)=>[.3+j*.005+i*.01,.4+j*.003,j*.001]),null]}));
const rows=samples.map(s=>Array.from(bodyFeatures(s.hands,body)));
console.log(JSON.stringify({body,samples,rows,sequence:Array.from(bodySequence(rows.map(r=>new Float32Array(r)),30,samples.map(s=>s.time)))}));
"""
        data=json.loads(subprocess.check_output(['node','--input-type=module','-e',source],cwd=ROOT,text=True))
        samples=[{**s,'hands':[np.array(p,np.float32) if p else None for p in s['hands']]} for s in data['samples']]
        rows=[body_features(s['hands'],[np.array(p) for p in data['body']]) for s in samples]
        np.testing.assert_allclose(rows,data['rows'],atol=2e-6)
        sequence=body_sequence(rows,[s['time'] for s in samples])
        np.testing.assert_allclose(sequence.flatten(),data['sequence'],atol=2e-6)
        self.assertTrue(accepted_motion(samples))
        self.assertFalse(accepts_dynamic('NO',samples),'translation must not pass NO articulation')
        held=[{**s,'hands':samples[0]['hands']} for s in samples]
        self.assertFalse(accepted_motion(held))
        self.assertIsNone(body_sequence([np.zeros(180)]*12,[s['time'] for s in samples]))
        models=Models()
        self.assertTrue({'HELLO','PLEASE','THANK YOU','YES','NO'} <= set(models.metadata['allSigns']['labels']))
        logits=models.sessions['allSigns'].run(['logits'],{'sequence':sequence[None]})[0]
        self.assertEqual(logits.shape,(1,7))

if __name__=='__main__': unittest.main()
