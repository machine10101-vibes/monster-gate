import { bake } from './bakes.js';

/** Paints what paintShop.js sends it, one job at a time, and hands the bytes back. */
self.onmessage = ({ data: { id, job } }) => {
  const bytes = bake(job);
  self.postMessage({ id, bytes }, [bytes.buffer]);
};
