const JSON_HEADERS = { "Content-Type": "application/json" };

async function request(path, options = {}) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data;
}

export function getHealth() {
  return request("/health");
}

export function getScenarios() {
  return request("/scenarios");
}

export function getMetrics() {
  return request("/metrics");
}

export function resetSession({ scenario, state, seed = 1, turn_rate, new_layout } = {}) {
  const body = { seed };
  if (state) body.state = state;
  else if (scenario) body.scenario = scenario;
  if (turn_rate !== undefined && turn_rate !== null) body.turn_rate = turn_rate;
  if (new_layout) body.new_layout = true;
  return request("/reset", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });
}

export function sendConflict({ session_id, type, pos, id, heading }) {
  const body = { session_id, type };
  if (pos !== undefined) body.pos = pos;
  if (id !== undefined) body.id = id;
  if (heading !== undefined) body.heading = heading;
  return request("/conflict", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  });
}

export function stepSession(session_id) {
  return request("/step", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ session_id }),
  });
}

export function runCounterfactual(session_id, plans) {
  return request("/counterfactual", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ session_id, plans }),
  });
}
