const MODES = ["assisted", "balanced", "autonomous"];
/** Who decides on a pull request: the developer alone, or another person who approves it (GIT-1). */
export const REVIEW_MODES = ["solo", "team"];
const KEYS = ["mode", "staging", "review"];

/**
 * Resolve the project's human checkpoints. No field can grant a production action.
 * @param {{mode?:string, staging?:string, review?:string}} settings workflow section of .framework/config.json
 * @returns {object} instructions shared by all agents
 */
export function workflowPolicy(settings = {}) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    throw new Error("workflow must be an object.");
  }
  if (Object.keys(settings).some((key) => !KEYS.includes(key))) {
    throw new Error("Only workflow.mode, workflow.staging and workflow.review are supported.");
  }
  const { mode = "balanced", staging = "off", review = "solo" } = settings;
  if (!MODES.includes(mode)) throw new Error("workflow.mode must be assisted, balanced or autonomous.");
  if (!["off", "pipeline"].includes(staging)) throw new Error("workflow.staging must be off or pipeline.");
  if (!REVIEW_MODES.includes(review)) throw new Error("workflow.review must be solo or team.");
  const assisted = mode === "assisted";
  return {
    mode,
    plan: mode === "autonomous" ? "auto" : "ask",
    phase: assisted ? "ask" : "auto",
    pullRequest: assisted ? "ask" : "auto",
    staging: assisted && staging === "pipeline" ? "ask" : staging,
    production: "human-only",
    review,
  };
}
