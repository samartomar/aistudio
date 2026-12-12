export { renderCatalog } from './catalog.js?workbench-original';

import { action, facts, field, fileField, hint, input, node } from './dom.js';
import { fileBytes, setupMessage, setupRequest } from './setup-host.js';

export function verifyCatalogDocument(api) {
  const result = node('div', null, 'ix-stack');
  result.setAttribute('role', 'status');
  const verified = 'data-ws2-catalog-path-verified';
  let attempt = 0;
  let showingPath = false;
  const path = input('', () => {
    path.removeAttribute(verified);
    if (showingPath) {
      attempt++;
      showingPath = false;
      result.replaceChildren();
    }
  });

  async function check(request) {
    const began = ++attempt;
    const fromPath = request.path !== undefined;
    showingPath = fromPath;
    if (fromPath) path.removeAttribute(verified);
    result.replaceChildren(hint('Reading the document with Catalog…'));
    try {
      const checked = await setupRequest('verify-content', request, api.signal);
      if (api.signal.aborted || began !== attempt) return;
      result.replaceChildren(checked.status === 'ok'
        ? facts([['Catalog reader result', 'Valid'], ['Framework', checked.framework.name], ['Format', checked.schema], ['Items', checked.items]])
        : hint('Catalog reader result · ' + [checked.status, setupMessage(checked)].filter((value, index, all) => all.indexOf(value) === index).join(' · ')));
      if (fromPath && path.value === request.path && checked.status === 'ok') path.setAttribute(verified, '');
    } catch {
      if (!api.signal.aborted && began === attempt) result.replaceChildren(hint('The Catalog document could not be checked.'));
    }
  }

  const fold = node('details', null, 'ix-evidence-fold');
  fold.append(node('summary', 'Check a Catalog document'),
    field('Content document in the project folder', path), action('Read content file', () => check({ path: path.value })),
    fileField('Open content document bytes', '.json,application/json', async file => {
      await check({ encoded: await fileBytes(file, 2 * 1024 * 1024) });
    }, api.status), result);
  return fold;
}
