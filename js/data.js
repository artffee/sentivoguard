// SentivoGuard — data layer
// Mutable state is hydrated from SG.store
// with the inline values used as first-run defaults.

window.SG = window.SG || {};

const userDefault = { email: '', plan: 'Free', devices: 1, novaTokensUsed: 0, novaTokensLimit: 0 };
SG.user = SG.store.get('user', userDefault);
const vaultDefault = [];
SG.vaultItems = SG.store.get("vaultItems", vaultDefault);

const activityDefault = [];
SG.activity = SG.store.get("activity", activityDefault);

// Convenience: persist any of the named mutable slots after a mutation.
SG.persist = function (key) {
  if (SG[key] != null) SG.store.set(key, SG[key]);
};
