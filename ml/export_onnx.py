"""Exports every checkpoint to ONNX and builds the world_model/ package.

python -m ml.export_onnx
"""
import argparse
import glob
import os
import re
import shutil

import numpy as np
import onnxruntime as ort
import torch

from ml.encoding import N_CHANNELS
from ml.model import WorldModel


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--checkpoints", default="checkpoints")
    p.add_argument("--out", default="world_model")
    a = p.parse_args()
    paths = sorted(glob.glob(f"{a.checkpoints}/model_*.pt"))
    assert paths, "train a model first"
    for old in glob.glob(f"{a.out}/model_*.onnx*"):
        os.remove(old)
    for path in paths:
        seed = re.search(r"model_(\d+)", path).group(1)
        model = WorldModel()
        model.load_state_dict(torch.load(path, map_location="cpu", weights_only=True))
        model.eval()
        x = torch.from_numpy(np.random.default_rng(0).integers(0, 2, (7, N_CHANNELS, 14, 14))
                             .astype(np.float32))
        target = f"{a.out}/model_{seed}.onnx"
        names = {"input_names": ["x"], "output_names": ["robot_logits", "forklift_logits"],
                 "dynamic_axes": {"x": {0: "b"}, "robot_logits": {0: "b"}, "forklift_logits": {0: "b"}},
                 "opset_version": 17}
        try:
            torch.onnx.export(model, x[:2], target, dynamo=False, **names)
        except TypeError:                                     # older PyTorch versions
            torch.onnx.export(model, x[:2], target, **names)
        got = ort.InferenceSession(target, providers=["CPUExecutionProvider"]).run(None, {"x": x.numpy()})
        with torch.no_grad():
            want = model(x)
        gap = max(np.abs(g - w.numpy()).max() for g, w in zip(got, want))
        assert gap < 1e-3, f"ONNX differs from PyTorch by {gap}"
        print(f"{target}: matches PyTorch, largest difference {gap:.1e}")
    shutil.copy("ml/encoding.py", f"{a.out}/encoding.py")
    shutil.copy("ml/world_model_onnx.py", f"{a.out}/world_model.py")
    print(f"{a.out}/ now holds the real model ({len(paths)} networks)")


if __name__ == "__main__":
    main()
