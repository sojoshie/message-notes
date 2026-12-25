// Loads the page's scripts by name into one scope, the way the page does, without a browser.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const page = new URL('../../src/page/', import.meta.url);

export function load(...names) {
  const nothing = () => {};
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    setInterval: nothing,
    document: { addEventListener: nothing, hidden: false },
    addEventListener: nothing,
    window: {},
  });
  // Small helpers that live in library.js and app.js, which need a real page.
  vm.runInContext(
    `const PHONE = false, native = null, T = 'test';
     const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
     const plain = h => h.replace(/<[^>]+>/g, '');
     const $ = () => ({ addEventListener() {} });`,
    context,
  );
  for (const name of names)
    vm.runInContext(readFileSync(new URL(`${name}.js`, page), 'utf8'), context, { filename: `${name}.js` });
  // Values come back as plain copies, so they can be compared.
  return code => {
    const value = vm.runInContext(code, context);
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  };
}
