const MODES = ["assisted", "balanced", "autonomous"];

/**
 * Resolve the project's human checkpoints. No field can grant a production action.
 * @param {{mode?:string, staging?:string}} settings workflow section of .framework/config.json
 * @returns {object} instructions shared by all agents
 */
export function workflowPolicy(settings = {}) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    throw new Error("workflow must be an object.");
  }
  if (Object.keys(settings).some((key) => key !== "mode" && key !== "staging")) {
    throw new Error("Only workflow.mode and workflow.staging are supported.");
  }
  const { mode = "balanced", staging = "off" } = settings;
  if (!MODES.includes(mode)) throw new Error("workflow.mode must be assisted, balanced or autonomous.");
  if (!["off", "pipeline"].includes(staging)) throw new Error("workflow.staging must be off or pipeline.");
  const assisted = mode === "assisted";
  return {
    mode,
    plan: mode === "autonomous" ? "auto" : "ask",
    phase: assisted ? "ask" : "auto",
    pullRequest: assisted ? "ask" : "auto",
    staging: assisted && staging === "pipeline" ? "ask" : staging,
    production: "human-only",
  };
}
