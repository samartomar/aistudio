import { markAdmin } from './ws2-required-admin.js';
import { markMember } from './ws2-required-member.js';

const marker = 'data-ws2-required';
const describedBy = 'aria-describedby';
const descriptions = {
  incomplete: 'ws2-required-incomplete',
  complete: 'ws2-required-complete',
};
const states = new Set(Object.values(descriptions));
const native = 'input, select, textarea';
const required = 'input[required], select[required], textarea[required], [aria-required="true"]';
const disabled = ':disabled, [aria-disabled="true"]';
const lengthTypes = new Set(['text', 'search', 'tel', 'url', 'email', 'password', 'textarea']);

function visible(element) {
  if (element.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
  const closed = 'details:not([open])';
  for (let fold = element.parentElement?.closest(closed); fold; fold = fold.parentElement?.closest(closed)) {
    if (!fold.querySelector(':scope > summary')?.contains(element)) return false;
  }
  return element.checkVisibility?.({ visibilityProperty: true, contentVisibilityAuto: false }) ?? true;
}

function available(control) {
  return !control.closest('[inert], [aria-disabled="true"]') && !control.matches(
    ':disabled, [readonly], [aria-readonly="true"], input[type="hidden"]',
  );
}

function valid(control) {
  const invalid = control.getAttribute('aria-invalid');
  if ((invalid && invalid !== 'false') || control.validity?.valid === false) return false;
  if (control.matches('select') && !Array.from(control.selectedOptions).every(option => !option.matches(disabled))) return false;
  if (lengthTypes.has(control.type) && control.value.length > 0) {
    // Native length validity can omit values restored programmatically.
    const length = control.value.length;
    if (length < control.minLength || (control.maxLength >= 0 && length > control.maxLength)) return false;
  }
  return true;
}

function namedLabel(control) {
  for (const id of tokenList(control.getAttribute('aria-labelledby'))) {
    const label = control.ownerDocument.getElementById(id);
    if (label && label !== control && !label.contains(control)) return label;
  }
  const label = control.labels?.[0];
  return label?.querySelector(':scope > span:not(:has(input, select, textarea))') ?? label ?? control.querySelector(':scope > legend');
}

function radioGroup(control) {
  return control.closest('[role="radiogroup"], fieldset');
}

function radioComplete(control) {
  if (!control.name) return control.checked;
  const peers = control.form?.elements ?? control.ownerDocument.getElementsByName(control.name);
  return Array.from(peers).some(peer => peer.type === 'radio' && peer.name === control.name && peer.form === control.form &&
    peer.checked && available(peer) && valid(peer) && visible(peer));
}

function nativeComplete(control) {
  if (control.type === 'checkbox') return control.checked;
  if (control.type === 'radio') return radioComplete(control);
  if (control.type === 'file') return control.files.length > 0;
  if (control.matches('select')) {
    return control.selectedOptions.length > 0 && Array.from(control.selectedOptions).every(option => option.value.trim());
  }
  return Boolean(control.value.trim());
}

function ariaComplete(control) {
  if (control.matches('[role="checkbox"], [role="radio"], [role="switch"]')) {
    return control.getAttribute('aria-checked') === 'true';
  }
  if (control.matches('[role="textbox"]') && control.isContentEditable) return Boolean(control.textContent.trim());
  const roles = '[role="radio"][aria-checked="true"], [role="option"][aria-selected="true"]';
  return Array.from(control.querySelectorAll(roles)).some(choice => available(choice) && visible(choice));
}

function tokenList(value) {
  return value?.trim().split(/\s+/).filter(Boolean) ?? [];
}

function setDescription(control, state) {
  const previous = tokenList(control.getAttribute(describedBy));
  const ids = previous.filter(id => !states.has(id));
  if (state) ids.push(descriptions[state]);
  if (ids.join(' ') === previous.join(' ')) return;
  if (ids.length) control.setAttribute(describedBy, ids.join(' '));
  else control.removeAttribute(describedBy);
}

export function mountRequiredFields(root) {
  // Referenced hidden descriptions are read with the control. Keeping them outside the
  // pane also keeps them out of label names, exact text lookups and pane observers.
  const notes = root.ownerDocument.createElement('div');
  notes.hidden = true;
  for (const [state, text] of [['incomplete', 'Required field, incomplete.'], ['complete', 'Required field, complete.']]) {
    const note = root.ownerDocument.createElement('span');
    note.id = descriptions[state];
    note.textContent = text;
    notes.append(note);
  }
  root.after(notes);

  let ctx;
  let queued = false;
  let previousMarks = new Map();
  let previousDescriptions = new Map();

  function refresh() {
    queued = false;
    const marks = new Map();
    const described = new Map();
    const mark = (label, complete, control) => {
      if (!label || !root.contains(label) || !visible(label)) return;
      const target = control ?? label.closest('label')?.control ?? label.closest('legend')?.parentElement ?? label;
      if (!root.contains(target) || !available(target) || (target !== label && !visible(target))) return;
      const state = complete && valid(target) ? 'complete' : 'incomplete';
      marks.set(label, state);
      // A control with multiple requirements is incomplete while any are unmet.
      if (described.get(target) !== 'incomplete') described.set(target, state);
    };

    markAdmin(root, ctx, mark);
    markMember(root, ctx, mark);
    for (const control of root.querySelectorAll(required)) {
      if (!available(control)) continue;
      const group = control.type === 'radio' ? radioGroup(control) : null;
      const groupLabel = group && namedLabel(group);
      const label = groupLabel || namedLabel(control);
      if (!label || marks.has(label)) continue;
      const complete = control.matches(native) ? nativeComplete(control) : ariaComplete(control);
      mark(label, complete, groupLabel ? group : control);
    }

    for (const label of previousMarks.keys()) if (!marks.has(label)) label.removeAttribute(marker);
    for (const [label, state] of marks) if (label.getAttribute(marker) !== state) label.setAttribute(marker, state);
    for (const control of previousDescriptions.keys()) if (!described.has(control)) setDescription(control);
    for (const [control, state] of described) setDescription(control, state);
    previousMarks = marks;
    previousDescriptions = described;
  }

  function schedule() {
    if (!ctx || queued) return;
    queued = true;
    requestAnimationFrame(refresh);
  }

  // A single listener per event on the persistent pane covers replacement controls and
  // changes from click/reset handlers that assign value or checked without firing input.
  const afterHandlers = () => queueMicrotask(schedule);
  for (const type of ['input', 'change', 'click', 'reset', 'submit', 'toggle']) {
    root.addEventListener(type, afterHandlers, true);
  }
  window.addEventListener('pageshow', schedule);
  new MutationObserver(schedule).observe(root, {
    subtree: true, childList: true, characterData: true, attributes: true,
    // Decoration writes use neither an observed attribute nor a pane child mutation.
    attributeFilter: ['open', 'hidden', 'inert', 'class', 'style', 'disabled', 'readonly', 'required', 'value', 'checked',
      'selected', 'type', 'name', 'form', 'id', 'for', 'pattern', 'min', 'max', 'minlength', 'maxlength', 'step', 'multiple',
      'role', 'aria-hidden', 'aria-required', 'aria-checked', 'aria-selected', 'aria-disabled', 'aria-readonly', 'aria-invalid',
      'aria-labelledby'],
  });
  return next => {
    ctx = next;
    schedule();
  };
}
