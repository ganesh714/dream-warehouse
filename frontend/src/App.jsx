import React, { useCallback, useEffect, useRef, useState } from "react";
import { getHealth, getMetrics, getScenarios, resetSession, stepSession } from "./api";
import { plainError } from "./messages";
import Autopilot from "./pages/Autopilot";
import Counterfactual from "./pages/Counterfactual";
import Metrics from "./pages/Metrics";

const TABS = [
  { id: "autopilot", label: "Autopilot" },
  { id: "counterfactual", label: "What if?" },
  { id: "metrics", label: "Results" },
];

function randomSeed() {
  return 2 + Math.floor(Math.random() * 1_000_000_000);
}

export default function App() {
  const [tab, setTab] = useState("autopilot");
  const [modelVersion, setModelVersion] = useState("fake");
  const [surpriseThreshold, setSurpriseThreshold] = useState(0);
  const [modelCount, setModelCount] = useState(0);
  const [scenarios, setScenarios] = useState([]);
  const [selectedScenario, setSelectedScenario] = useState("clear_path");

  const [sessionId, setSessionId] = useState(null);
  const [state, setState] = useState(null);
  const [t, setT] = useState(0);
  const [status, setStatus] = useState("running");
  const [lastStep, setLastStep] = useState(null);
  const [surpriseHistory, setSurpriseHistory] = useState([]);

  const [isPlaying, setIsPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [replayPlan, setReplayPlan] = useState(null);
  const [replayCase, setReplayCase] = useState(null); // only while a Replay button opened What if?

  // What Reset goes back to: the floor before the first move, with its edits, seed and turn rate.
  const startRef = useRef(null);

  const playingRef = useRef(false);
  playingRef.current = isPlaying;
  const stateRef = useRef(null);
  stateRef.current = state;
  const sessionRef = useRef(null);

  const applyNewSession = useCallback((data, scenarioName) => {
    setIsPlaying(false);
    sessionRef.current = data.session_id;
    startRef.current = { state: data.state, seed: data.seed, turn_rate: data.turn_rate };
    setSessionId(data.session_id);
    setState(data.state);
    setT(data.t);
    setStatus("running");
    setLastStep(null);
    setSurpriseHistory([]);
    setModelVersion(data.model_version);
    if (scenarioName) setSelectedScenario(scenarioName);
  }, []);

  const startRun = useCallback(
    async (request, scenarioName) => {
      setIsPlaying(false);
      setError("");
      setBusy(true);
      try {
        applyNewSession(await resetSession(request), scenarioName);
      } catch (err) {
        setError(err.message);
      } finally {
        setBusy(false);
      }
    },
    [applyNewSession]
  );

  // The three scenarios always play the same way.
  const loadScenario = useCallback(
    (name) => startRun({ scenario: name, seed: 1 }, name),
    [startRun]
  );

  useEffect(() => {
    Promise.all([getHealth(), getScenarios(), getMetrics()])
      .then(([health, scData, metrics]) => {
        setModelVersion(health.model_version);
        setScenarios(scData.scenarios || []);
        setSurpriseThreshold(metrics.surprise_threshold ?? 0);
        setModelCount(metrics.training?.models ?? 0);
      })
      .catch((err) => setError(err.message));

    loadScenario("clear_path");
  }, [loadScenario]);

  const handleStep = useCallback(async () => {
    if (!sessionId || status !== "running") return false;
    setError("");
    try {
      const before = stateRef.current; // the futures were imagined from this state
      const res = await stepSession(sessionId);
      if (sessionRef.current !== sessionId) return false; // Reset was pressed meanwhile
      setT(res.t);
      setState(res.actual.state);
      setStatus(res.status);
      setLastStep({ ...res, before });
      setSurpriseHistory((prev) => [...prev, res.surprise]);
      return res.status === "running";
    } catch (err) {
      if (sessionRef.current !== sessionId) return false;
      setError(err.message);
      setIsPlaying(false);
      return false;
    }
  }, [sessionId, status]);

  useEffect(() => {
    if (!isPlaying) return;
    let cancelled = false;

    async function loop() {
      while (!cancelled && playingRef.current) {
        const keepGoing = await handleStep();
        if (!keepGoing || cancelled) {
          setIsPlaying(false);
          break;
        }
        await new Promise((r) => setTimeout(r, 220));
      }
    }
    loop();
    return () => {
      cancelled = true;
    };
  }, [isPlaying, handleStep]);

  async function handleReplayCase(failureCase) {
    setError("");
    setBusy(true);
    try {
      const data = await resetSession({
        state: failureCase.state,
        seed: failureCase.seed ?? 1,
      });
      applyNewSession(data, "custom");
      if (failureCase.plan && failureCase.plan.length > 0) {
        setReplayPlan(failureCase.plan);
        setReplayCase(failureCase);
        setTab("counterfactual");
      } else {
        setTab("autopilot");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const modelNote =
    modelVersion === "fake"
      ? "Stand-in model"
      : modelCount
        ? `${modelCount} trained models`
        : `Model ${modelVersion}`;

  return (
    <div>
      {modelVersion === "fake" && <div className="fake-banner">Stand-in model, not AI</div>}

      <div className="app-shell">
        <header className="topbar">
          <div className="brand">Dream Warehouse</div>
          <nav className="nav-tabs" aria-label="Pages">
            {TABS.map(({ id, label }) => (
              <button
                key={id}
                className={`tab-btn ${tab === id ? "active" : ""}`}
                aria-current={tab === id ? "page" : undefined}
                onClick={() => {
                  setReplayCase(null);
                  setTab(id);
                }}
              >
                {label}
              </button>
            ))}
          </nav>
          <span className="small model-note">{modelNote}</span>
        </header>

        {error && (
          <div className="message" role="alert">
            <span>{plainError(error)}</span>
            <button className="btn" onClick={() => setError("")}>
              Dismiss
            </button>
          </div>
        )}

        {tab === "autopilot" && (
          <Autopilot
            scenarios={scenarios}
            selectedScenario={selectedScenario}
            onSelectScenario={loadScenario}
            sessionId={sessionId}
            state={state}
            t={t}
            status={status}
            lastStep={lastStep}
            surpriseHistory={surpriseHistory}
            surpriseThreshold={surpriseThreshold}
            isPlaying={isPlaying}
            busy={busy}
            onStep={handleStep}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            onReset={() =>
              startRef.current ? startRun(startRef.current) : loadScenario(selectedScenario)
            }
            onNewLuck={() => startRun({ ...startRef.current, seed: randomSeed() })}
            onNewWarehouse={() => {
              const name = selectedScenario === "custom" ? "clear_path" : selectedScenario;
              startRun({ scenario: name, seed: randomSeed(), new_layout: true }, name);
            }}
            onMoveMarker={(newState) => startRun({ ...startRef.current, state: newState })}
            onStateUpdated={(newState) => {
              setState(newState);
              if (t === 0) startRef.current = { ...startRef.current, state: newState };
              setLastStep(null); // the old futures no longer match the edited grid
            }}
            onError={setError}
          />
        )}

        {tab === "counterfactual" && (
          <Counterfactual
            sessionId={sessionId}
            state={state}
            t={t}
            initialPlanA={replayPlan}
            replayCase={replayCase}
            onError={setError}
          />
        )}

        {tab === "metrics" && <Metrics onReplayCase={handleReplayCase} />}
      </div>
    </div>
  );
}
