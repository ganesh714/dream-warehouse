# Model building

Training pipeline of the Dream Warehouse world model.

| Module | Function |
| --- | --- |
| `generate_data.py` | Records simulator runs as training, validation and test data |
| `encoding.py` | Converts environment states into network input |
| `model.py` | Network architecture and loss function |
| `train.py` | Training and model selection |
| `export_onnx.py` | Export and verification of the ONNX networks |
| `world_model_onnx.py` | Inference: futures, risk, uncertainty and surprise |
| `evaluate.py` | Evaluation on held-out layouts |
| `compare_planners.py` | Collision rate with and without the world model |

## Usage

```bash
pip install torch numpy onnx onnxruntime

python -m ml.generate_data
python -m ml.train
python -m ml.export_onnx
python -m tests.test_contract
python -m ml.evaluate
python -m ml.compare_planners
```

`compare_planners` additionally requires the packages in `requirements.txt`. Export and evaluation replace files in `world_model/`.

If PyTorch reports an incompatibility with NumPy 2, NumPy must be installed in a version below 2.

## Notes

- All seeds are fixed. The dataset is identical for every execution, trained weights may differ slightly.
- The descriptions of the failure cases in `world_model/metrics.json` were edited after the evaluation. All numerical results are unchanged.

## Further documentation

- [Simulator and dataset](../docs/03-simulator-and-dataset.md)
- [Model architecture](../docs/04-model-architecture.md)
- [Model building](../docs/05-model-building.md)
- [Evaluation and results](../docs/06-evaluation-and-results.md)
