# 5. Model building

[Back to all documents](../README.md#documentation)

## 5.1 Environment

Training ran on our college's shared server through Jupyter.

| Item | Value |
| --- | --- |
| Training hardware | NVIDIA B200, 183,359 MiB memory |
| Driver / CUDA | 580.173.02 / 13.0 |
| PyTorch | 2.8.0a0 (NVIDIA build 25.06) |
| Python / NumPy | 3.12 / 1.26.4 |
| Memory limit we set | 10% of the hardware memory, because other people share it |

The model is small, so a B200 is not required. The code also runs on smaller hardware and, more slowly, on a CPU.

## 5.2 The pipeline

```mermaid
flowchart LR
    A["1. generate_data"] --> B["2. train<br/>5 networks"]
    B --> C["3. export_onnx"]
    C --> D["4. test_contract"]
    D --> E["5. evaluate"]
    E --> F["world_model/<br/>ready for the app"]
```

We first took one quick model through all steps (8 epochs), so format problems would appear early. Then we trained the full set.

## 5.3 Settings

| Setting | Value |
| --- | --- |
| Networks | 5, with seeds 0 to 4 |
| Examples | 339,079 per epoch |
| Epochs | 30 |
| Batch size | 1,024 (332 updates per epoch, 9,960 per network) |
| Optimizer | AdamW, weight decay 0.01 (PyTorch default) |
| Learning rate | One-cycle schedule, rises to 0.003 and falls again |
| Gradient clipping | 1.0 |
| Model kept | The epoch with the lowest validation loss |

## 5.4 What the model is trained to do

```
loss = cross-entropy(robot's next cell)
     + cross-entropy(forklifts' next cell and heading)
```

Cross-entropy rewards the model for giving a high probability to what really happened. Forklifts that do not exist are left out.

This also teaches honest probabilities. If a forklift turns 10% of the time, the lowest loss comes from saying 10%, not 0% or 50%.

## 5.5 How the training hardware is used

- The full training set stays in the hardware's memory as small integers, about 1.5 GB. No time is lost loading data during training.
- Each batch is turned into decimal numbers only when it is needed.
- The networks train one after another, so memory use stays low.

## 5.6 Repeat the training

Work on a copy of the repository, because the export and evaluation steps replace files in `world_model/`.

```bash
pip install torch numpy onnx onnxruntime

python -m ml.generate_data       # makes data/
python -m ml.train               # makes checkpoints/
python -m ml.export_onnx         # makes world_model/*.onnx
python -m tests.test_contract
python -m ml.evaluate            # makes world_model/metrics.json
```

Or open `train_ps9.ipynb` and run the cells from top to bottom.

**Quick test on a CPU:**

```bash
python -m ml.generate_data --layouts 200
python -m ml.train --seeds 0 --epochs 5
```

| Problem | Solution |
| --- | --- |
| "Compiled using NumPy 1.x" or "Numpy is not available" | Install `"numpy<2"` |
| "Externally managed environment" | Create a virtual environment first |
| PyTorch cannot use a B200 | Install a build for CUDA 12.8 or newer |

**How exact is a repeat?** The data is identical every time. Training can differ slightly. We trained the full set twice, and the step 1 accuracy was 80.0% and 80.1%.
