# 5. Model building

[Documentation index](../README.md#documentation)

This document describes how the world model is trained, exported and verified. The network itself is described in [Model architecture](04-model-architecture.md).

## 5.1 Pipeline

```mermaid
flowchart LR
    A["Generate data"] --> B["Train<br/>5 networks"]
    B --> C["Export<br/>to ONNX"]
    C --> D["Verify<br/>contract"]
    D --> E["Evaluate on<br/>held-out layouts"]
    E --> F["Release<br/>world_model/"]
```

| Stage | Module | Output |
| --- | --- | --- |
| Data generation | `ml/generate_data.py` | Training, validation and test sets |
| Training | `ml/train.py` | One checkpoint per network |
| Export | `ml/export_onnx.py` | Five ONNX networks and inference code |
| Contract verification | `tests/test_contract.py` | Confirmation of format and repeatability |
| Evaluation | `ml/evaluate.py` | `world_model/metrics.json` |

## 5.2 Training configuration

| Parameter | Value |
| --- | --- |
| Networks | 5, seeds 0 to 4 |
| Training examples | 339,079 per epoch |
| Epochs | 30 |
| Batch size | 1,024 |
| Weight updates | 332 per epoch, 9,960 per network |
| Optimizer | AdamW, weight decay 0.01 |
| Learning rate | One-cycle schedule with a maximum of 0.003 |
| Gradient clipping | Maximum norm of 1.0 |
| Model selection | Epoch with the lowest validation loss |

## 5.3 Training objective

```
loss = cross-entropy(next robot cell)
     + cross-entropy(next cell and heading of each forklift)
```

Absent forklifts are excluded. Cross-entropy is minimised when the predicted probabilities match the actual frequencies. The model is therefore trained to express randomness, for example a spontaneous turn, as a probability instead of a single fixed prediction.

## 5.4 Data handling

- The dataset is split by warehouse layout. Training, validation and test sets contain no common layouts.
- States are stored as compact integer arrays and converted to floating point per batch.
- Training and inference use the same encoding module, which prevents differences between the two.

## 5.5 Export and verification

Each trained network is exported to ONNX. The export compares the outputs of the original and the exported network for identical inputs. The largest observed difference was 0.0003.

The contract test verifies:

- the structure and data types of all outputs
- identical results for identical seeds
- value ranges for risk, uncertainty and positions
- that the input state is not modified

## 5.6 Reproducing the results

```bash
pip install torch numpy onnx onnxruntime

python -m ml.generate_data
python -m ml.train
python -m ml.export_onnx
python -m tests.test_contract
python -m ml.evaluate
```

The notebook `train_ps9.ipynb` contains the same procedure. Export and evaluation replace files in `world_model/`, so a separate working copy is recommended.

A reduced configuration is available for functional checks:

```bash
python -m ml.generate_data --layouts 200
python -m ml.train --seeds 0 --epochs 5
```

| Aspect | Reproducibility |
| --- | --- |
| Dataset | Identical, all seeds are fixed |
| Trained weights | Small numerical differences are possible |
| Accuracy | Two complete training runs reached 80.0% and 80.1% one step ahead |
| Evaluation | Identical scores for the released networks |
