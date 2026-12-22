"""The world model: a small CNN that predicts the next step."""
import torch
from torch import nn

from ml.encoding import N_CHANNELS


class WorldModel(nn.Module):
    def __init__(self, width=32, depth=5):
        super().__init__()
        layers, channels = [], N_CHANNELS
        for _ in range(depth):
            layers += [nn.Conv2d(channels, width, 3, padding=1), nn.ReLU()]
            channels = width
        self.body = nn.Sequential(*layers)
        self.head = nn.Conv2d(width, 17, 1)      # 1 robot + 4 forklifts x 4 headings

    def forward(self, x):
        y = self.head(self.body(x))[:, :, 1:13, 1:13]            # drop the wall border
        robot = y[:, 0].reshape(-1, 144)
        lifts = y[:, 1:].reshape(-1, 4, 576)                     # heading * 144 + cell
        return robot, lifts


def loss_fn(robot_logits, lift_logits, robot_next, lift_next):
    """lift_next is heading * 144 + cell, or -1 for a missing forklift."""
    ce = nn.functional.cross_entropy
    robot = ce(robot_logits, robot_next)
    if (lift_next >= 0).any():
        lifts = ce(lift_logits.reshape(-1, 576), lift_next.reshape(-1), ignore_index=-1)
    else:
        lifts = lift_logits.sum() * 0
    return robot + lifts, robot, lifts
