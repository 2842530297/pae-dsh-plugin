// shim.js —— 原引擎文件在浏览器环境下挂载，Node 下加载需要补齐少量浏览器全局。
// 该 shim 仅用于「加载引擎文件」与「纯计算」，不含真实 DOM / 网络语义。
'use strict';

(function installShim() {
  const registry = new Map();
  function fakeEl(id) {
    if (registry.has(id)) return registry.get(id);
    const e = {
      id,
      value: '',
      checked: false,
      textContent: '',
      innerHTML: '',
      style: {},
      dataset: {},
      options: [],
      classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
      addEventListener() {},
      removeEventListener() {},
      appendChild() {},
      setAttribute() {},
      removeAttribute() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      insertAdjacentHTML(_p, html) { this.innerHTML += html; },
    };
    registry.set(id, e);
    return e;
  }

  if (typeof globalThis.document === 'undefined') {
    globalThis.document = {
      getElementById: fakeEl,
      createElement: (tag) => fakeEl('el-' + tag + '-' + registry.size),
      addEventListener() {},
      removeEventListener() {},
      body: fakeEl('body'),
      readyState: 'complete',
      querySelector() { return null; },
      querySelectorAll() { return []; },
    };
  }
  if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;
  if (typeof globalThis.addEventListener === 'undefined') globalThis.addEventListener = () => {};
  if (typeof globalThis.removeEventListener === 'undefined') globalThis.removeEventListener = () => {};
  if (typeof globalThis.requestAnimationFrame === 'undefined') globalThis.requestAnimationFrame = () => 0;
  if (!globalThis.location) globalThis.location = { origin: 'http://pae-engine', search: '', hash: '' };
  if (typeof globalThis.localStorage === 'undefined') {
    globalThis.localStorage = { getItem() { return null; }, setItem() {}, removeItem() {} };
  }
  if (typeof globalThis.navigator === 'undefined') {
    globalThis.navigator = {
      userAgent: 'pae-engine-node',
      storage: { estimate: () => Promise.resolve({ quota: 0, usage: 0 }) },
      clipboard: { writeText: () => Promise.resolve() },
    };
  }
  if (typeof globalThis.TextDecoder === 'undefined') {
    globalThis.TextDecoder = require('node:util').TextDecoder;
  }
  if (typeof globalThis.Blob === 'undefined') {
    globalThis.Blob = require('node:buffer').Blob;
  }
  // 权重清单的联网读取（ModelScope）在「显存模块」完整引入时再实现；骨架阶段 stub 掉。
  if (typeof globalThis.fetch === 'undefined') {
    globalThis.fetch = () => Promise.reject(new Error('fetch 未实现（骨架阶段）'));
  }
})();