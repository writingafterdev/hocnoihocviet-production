/** A short random id, with an optional prefix (attempt ids, thread ids…). Not a secret: only unique enough for one student's data. */
export const newId = (prefix = '') => prefix + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
