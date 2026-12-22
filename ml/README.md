# World model training

A small CNN learns how the warehouse changes from recorded runs. It never sees the simulator's rules.

This page is a short summary. Details: [model architecture](../docs/04-model-architecture.md),
[GPU training](../docs/05-gpu-training.md) and [evaluation](../docs/06-evaluation-and-results.md).

| Item | Value |
| --- | --- |
| Training layouts | Seeds 0 to 3999, 5 runs each, up to 20 steps, 339,079 examples |
| Validation layouts | Seeds 4000 to 4499, used to pick the best epoch |
| Test layouts | Seeds 5000 to 5499, used only for final scores |
| Input | 23 channels, 14x14: walls, robot, 4 forklifts x 4 headings, action |
| Network | 5 convolution layers (3x3, 32 channels, ReLU) and one 1x1 layer |
| Parameters | 44,209 per model, 5 models (seeds 0 to 4) |
| Output | Next robot cell, and next cell and heading of each forklift |
| Loss | Cross-entropy for the robot plus cross-entropy for the forklifts |
| Training | AdamW, one-cycle learning rate up to 0.003, batch 1024, 30 epochs, best validation epoch kept |

## Repeat the training

    pip install torch numpy onnx onnxruntime
    python -m ml.generate_data
    python -m ml.train
    python -m ml.export_onnx
    python -m tests.test_contract
    python -m ml.evaluate

If PyTorch reports that it was compiled with NumPy 1.x, install `"numpy<2"` instead. The final models were trained that way on an NVIDIA B200.

Seeds are fixed, so the data is identical every time. GPU training can differ slightly in the last digits.
Scores are in `world_model/metrics.json`.

To repeat the crash comparison between planners, install the packages in `requirements.txt` and run
`python -m ml.compare_planners`. It takes a few minutes.

The export and evaluation steps overwrite files in `world_model/`, so work on a copy if you want to keep the
final models. The wording of some failure case notes in `metrics.json` was edited by hand after evaluation.
The numbers were not changed.
