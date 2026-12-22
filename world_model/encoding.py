"""Turns warehouse states into the 23x14x14 grids the network reads.

Used by training and by the live app, so both always see the same thing.
Cells are numbered row * 12 + col. A missing forklift has cell -1.
"""
import numpy as np

SIZE = 12
N_LIFTS = 4
N_CHANNELS = 23   # 1 walls, 1 robot, 16 forklift id x heading, 5 action
HEADINGS = ["up", "down", "left", "right"]


def walls_from(shelves):
    """14x14 map: shelves plus a border of walls."""
    walls = np.ones((SIZE + 2, SIZE + 2), np.uint8)
    walls[1:-1, 1:-1] = 0
    for r, c in shelves:
        walls[r + 1, c + 1] = 1
    return walls


def pack(state):
    """State dictionary -> robot cell, forklift cells, forklift headings."""
    cells, heads = np.full(N_LIFTS, -1, np.int64), np.zeros(N_LIFTS, np.int64)
    for f in state["forklifts"]:
        cells[f["id"]] = f["pos"][0] * SIZE + f["pos"][1]
        heads[f["id"]] = HEADINGS.index(f["heading"])
    return state["robot"][0] * SIZE + state["robot"][1], cells, heads


def encode(walls, robot, lift_cells, lift_heads, actions):
    """Batch of B situations -> uint8 array [B, 23, 14, 14].

    walls [B,14,14], robot [B], lift_cells [B,4], lift_heads [B,4], actions [B]
    """
    n = len(robot)
    x = np.zeros((n, N_CHANNELS, SIZE + 2, SIZE + 2), np.uint8)
    rows = np.arange(n)
    x[:, 0] = walls
    x[rows, 1, robot // SIZE + 1, robot % SIZE + 1] = 1
    for i in range(N_LIFTS):
        b = rows[lift_cells[:, i] >= 0]
        cell = lift_cells[b, i]
        x[b, 2 + 4 * i + lift_heads[b, i], cell // SIZE + 1, cell % SIZE + 1] = 1
    x[rows, 18 + actions] = 1
    return x
