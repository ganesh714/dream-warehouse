// Backend errors in plain words: what went wrong and what to do next.
const RULES = [
  [/goal can no longer be reached|not reachable|unreachable/i, "That would cut the robot off from the goal. Choose another cell."],
  [/maximum of (\d+) forklifts/i, "The floor already has the maximum of $1 forklifts. Turn one of them instead, or press Reset."],
  [/already occupied/i, "That cell is already in use. Choose an empty cell."],
  [/cannot be placed on a shelf/i, "The robot and the goal cannot stand on a shelf. Choose an empty cell."],
  [/overlaps another object/i, "A forklift is already there. Choose an empty cell."],
  [/Unknown session_id/i, "This run is no longer on the server. Press Reset to start a new one."],
  [/Failed to fetch|NetworkError|Load failed/i, "The server did not answer. Check that it is running, then try again."],
];

export function plainError(message) {
  for (const [pattern, text] of RULES) {
    const match = message.match(pattern);
    if (match) return text.replace("$1", match[1] ?? "");
  }
  return message;
}
