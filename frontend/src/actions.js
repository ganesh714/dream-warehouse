// Robot moves by action number, as used by the API.
export const ACTIONS = [
  { name: "Up", arrow: "↑", verdict: "Move up", gerund: "Moving up" },
  { name: "Down", arrow: "↓", verdict: "Move down", gerund: "Moving down" },
  { name: "Left", arrow: "←", verdict: "Move left", gerund: "Moving left" },
  { name: "Right", arrow: "→", verdict: "Move right", gerund: "Moving right" },
  { name: "Wait", arrow: "•", verdict: "Wait", gerund: "Waiting" },
];

export const percent = (chance) => `${Math.round(chance * 100)}%`;
