"""FastAPI server for PS9: exposes API endpoints and serves the built React app."""
import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from backend.scenarios import SCENARIOS
from backend.sessions import SessionError, SessionNotFoundError, SessionStore
from world_model.world_model import MODEL_VERSION

ROOT_DIR = Path(__file__).resolve().parent.parent
METRICS_PATH = ROOT_DIR / "world_model" / "metrics.json"
FRONTEND_DIST = ROOT_DIR / "frontend" / "dist"

app = FastAPI(title="PS9 Warehouse World Model API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

store = SessionStore()


class ResetRequest(BaseModel):
    scenario: Optional[str] = None
    state: Optional[Dict[str, Any]] = None
    seed: Optional[int] = 1
    turn_rate: Optional[float] = None
    new_layout: bool = False


class ConflictRequest(BaseModel):
    session_id: str
    type: str
    pos: Optional[List[int]] = None
    id: Optional[int] = None
    heading: Optional[str] = None


class StepRequest(BaseModel):
    session_id: str


class CounterfactualRequest(BaseModel):
    session_id: str
    plans: List[List[int]]


def _default_metrics():
    return {
        "model_version": MODEL_VERSION,
        "training": {
            "layouts": 0,
            "transitions": 0,
            "models": 0,
            "parameters_per_model": 0,
            "epochs": 0,
            "seeds": [],
        },
        "test": {"layouts": 0, "runs": 0},
        "horizon": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
        "forklift_accuracy": {
            "world_model": [],
            "no_change": [],
            "straight_line": [],
            "best_possible": [],
        },
        "forklift_error_cells": {
            "world_model": [],
            "no_change": [],
            "straight_line": [],
            "best_possible": [],
        },
        "robot_accuracy": {"world_model": [], "no_change": []},
        "surprise_threshold": 0.0,
        "failure_cases": [],
        "limitations": [],
    }


@app.get("/health")
def health():
    return {"status": "ok", "model_version": MODEL_VERSION}


@app.get("/scenarios")
def list_scenarios():
    return {
        "scenarios": [
            {
                "name": cfg["name"],
                "label": cfg["label"],
                "description": cfg["description"],
                "n_forklifts": cfg["n_forklifts"],
                "turn_rate": cfg["turn_rate"],
            }
            for cfg in SCENARIOS.values()
        ]
    }


@app.get("/metrics")
def get_metrics():
    if METRICS_PATH.exists():
        with METRICS_PATH.open("r", encoding="utf-8") as fh:
            return json.load(fh)
    return _default_metrics()


@app.post("/reset")
def reset(req: ResetRequest):
    try:
        return store.create(
            scenario=req.scenario,
            state=req.state,
            seed=req.seed,
            turn_rate=req.turn_rate,
            new_layout=req.new_layout,
        )
    except SessionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/conflict")
def conflict(req: ConflictRequest):
    try:
        return store.apply_conflict(
            session_id=req.session_id,
            conflict_type=req.type,
            pos=req.pos,
            forklift_id=req.id,
            heading=req.heading,
        )
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except SessionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/step")
def step_endpoint(req: StepRequest):
    try:
        return store.step_session(req.session_id)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except SessionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/counterfactual")
def counterfactual(req: CounterfactualRequest):
    try:
        return store.counterfactual(req.session_id, req.plans)
    except SessionNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except SessionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


if FRONTEND_DIST.exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        candidate = (FRONTEND_DIST / full_path).resolve()
        if full_path and candidate.is_file() and str(candidate).startswith(str(FRONTEND_DIST.resolve())):
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
