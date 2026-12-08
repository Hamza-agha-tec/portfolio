/**
 * Drop a .glb path here and that district's placeholder geometry is replaced
 * on load. Files go in /public/models/. Do them one at a time; a half-modelled
 * city still works.
 *
 *   about: { url: '/models/riad.glb', fit: { scale: 1.4, y: 0, rotY: 0 } }
 */
export const MODEL_SLOTS = {
  about:     { url: null, fit: { scale: 1, y: 0, rotY: 0 } },
  projects:  { url: null, fit: { scale: 1, y: 0, rotY: 0 } },
  skills:    { url: null, fit: { scale: 1, y: 0, rotY: 0 } },
  freelance: { url: null, fit: { scale: 1, y: 0, rotY: 0 } },
  education: { url: null, fit: { scale: 1, y: 0, rotY: 0 } },
  contact:   { url: null, fit: { scale: 1, y: 0, rotY: 0 } },
};
