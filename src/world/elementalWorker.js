import { carveElemental } from './elementalModels.js';

/** Carves the elementals elementalShop.js asks for, one at a time, and hands their shapes over. */
self.onmessage = ({ data: { name } }) => {
  const shapes = carveElemental(name);
  self.postMessage({ name, shapes }, shapes.list.flatMap((s) => [s.index.buffer, ...s.attributes.map((a) => a.array.buffer)]));
};
