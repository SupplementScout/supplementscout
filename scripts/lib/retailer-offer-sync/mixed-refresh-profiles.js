const SHARED_RUNNER_CONFIGS = Object.freeze({
  "precision-performance-labs": "../../../config/retailers/precision-performance-labs-offer-sync.json",
  "holland-barrett": "../../../config/retailers/holland-barrett-offer-sync.json",
  "fit-house": "../../../config/retailers/fit-house-offer-sync.json",
  "simply-supplements": "../../../config/retailers/simply-supplements-offer-sync.json",
  "dolphin-vegan-protein": "../../../config/retailers/dolphin-vegan-protein-offer-sync.json",
  "discount-supplements": "../../../config/retailers/discount-supplements-offer-sync.json",
  "kior-health": "../../../config/retailers/kior-offer-sync.json",
  "predators-gear": "../../../config/retailers/predators-gear-offer-sync.json",
  "10reps": "../../../config/retailers/10reps-offer-sync.json",
  "gladiator-nutrition": "../../../config/retailers/gladiator-nutrition-offer-sync.json",
  "gladiator-nutrition-staging": "../../../config/retailers/gladiator-nutrition-staging-offer-sync.json",
});

const POSTFLIGHT_ALIASES = Object.freeze({
  "10-reps": "10reps",
  "dolphin-fitness": "dolphin-vegan-protein",
});

function sharedRunnerProfile(profile) {
  return Object.hasOwn(SHARED_RUNNER_CONFIGS, profile) ? require(SHARED_RUNNER_CONFIGS[profile]) : null;
}

function mixedRefreshContract(profile) {
  // Jon's and Whey Okay use dedicated mixed batch runners.
  if (profile === "jons-supplements") return { retailerId: "10" };
  if (profile === "whey-okay") return { retailerId: "3" };
  const config = sharedRunnerProfile(POSTFLIGHT_ALIASES[profile] ?? profile);
  return config ? { retailerId: String(config.retailer_id) } : null;
}

module.exports = { SHARED_RUNNER_CONFIGS, sharedRunnerProfile, mixedRefreshContract };
