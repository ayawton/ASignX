"""Provision versioned body assets from the checkout for local development."""
from pathlib import Path
import hashlib, json, shutil

def prepare():
    server=Path(__file__).resolve().parents[1]
    source=server.parent/'client/public/recognition'
    manifest=json.loads(Path(__file__).with_name('model-manifest.json').read_text())
    for src,dst in [('sequence_body_v3.onnx','asignx/sequence_body_v3.onnx'),('sequence_body_v3.json','asignx/sequence_body_v3.meta.json'),('pose_landmarker_lite.task','mediapipe/pose_landmarker_lite.task'),('face_landmarker.task','mediapipe/face_landmarker.task')]:
        target=server/'private/models'/dst
        if target.is_file() and hashlib.sha256(target.read_bytes()).hexdigest()==manifest[dst]: continue
        original=source/src
        if not original.is_file() or hashlib.sha256(original.read_bytes()).hexdigest()!=manifest[dst]:
            raise RuntimeError(f'Provision the versioned private recognition asset: {dst}')
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(original,target)

if __name__=='__main__': prepare()
