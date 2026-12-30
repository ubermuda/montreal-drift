import { Box, Bug, Check, Eye, Pencil, RotateCw, Send, X } from 'lucide';
import { icon } from '../icons.js';
import markup from './feedback.html?raw';
import './feedback.css';
import { feedbackData, sendFeedback } from './feedback-data.js';

document.getElementById('report').prepend(icon(Bug));

// In-memory only. A draft belongs to its original site or driving snapshot.
const drafts = new Map();
export function openFeedback(context = {}) {
  const key = context.siteId || '';
  let dialog = drafts.get(key);
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'feedback';
    dialog.setAttribute('aria-labelledby', 'feedback-heading');
    dialog.innerHTML = markup;
    setup(dialog, context, key);
  }
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('h2').focus();
  return dialog;
}

function setup(dialog, context, key) {
  const find = selector => dialog.querySelector(selector);
  const form = find('form'), fields = form.elements;
  const review = find('[data-review]'), success = find('[data-success]');
  const send = find('[data-send]'), edit = find('[data-edit]'), error = find('[role=alert]');
  const heading = find('h2');
  find('.heading button').append(icon(X, 20));
  find('[value=bug] + span').prepend(icon(Bug));
  find('[value=model] + span').prepend(icon(Box));
  find('form .send').prepend(icon(Eye));
  find('[data-success] button').prepend(icon(Check));
  edit.prepend(icon(Pencil));
  const { siteId, name, address, position, street } = context;
  if (siteId) {
    find('[data-site]').hidden = false;
    find('[data-site]').textContent = name + ' · ' + siteId;
    fields.location.value = (address || '').slice(0, 200);
  }
  const initialPlace = fields.location.value;
  if (position) {
    find('[data-position]').hidden = false;
    find('[data-position] span').textContent = 'Include in-game position' +
      (street ? ' near ' + street : '') + ' (x ' + position.x + ', z ' + position.z + ')';
  }
  function prompts() {
    const model = fields.type.value === 'model';
    fields.title.placeholder = model ? 'Which place or object?' : 'What went wrong?';
    find('[data-prompt]').textContent = model ? 'What should the model include?' : 'What happened and what did you expect?';
    fields.details.placeholder = model ? 'Describe distinctive features or add a public reference.' : 'Include the steps to reproduce it.';
    fields.location.required = model && !siteId && !fields.include.checked;
    find('[data-place]').textContent = fields.location.required ? 'Place' : 'Place (optional)';
  }
  prompts();
  form.oninput = e => {
    e.target.setCustomValidity('');
    if (e.target.name === 'type' || e.target.name === 'include') {
      fields.location.setCustomValidity('');
      prompts();
    }
  };
  dialog.onkeydown = e => e.stopPropagation();
  for (const button of dialog.querySelectorAll('[data-close]')) button.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (success.hidden && (fields.title.value || fields.details.value || fields.location.value !== initialPlace)) {
      drafts.set(key, dialog);
    } else drafts.delete(key);
  });
  function show(panel, title) {
    form.hidden = panel !== form;
    review.hidden = panel !== review;
    success.hidden = panel !== success;
    heading.textContent = title;
    if (dialog.open) { heading.focus(); dialog.scrollTop = 0; }
  }
  let data;
  form.onsubmit = event => {
    event.preventDefault();
    for (const input of [fields.title,fields.details,fields.location]) {
      if (input.required && !input.value.trim()) {
        input.setCustomValidity('Please enter more than spaces.');
        input.reportValidity();
        return;
      }
    }
    data = feedbackData(Object.fromEntries(new FormData(form)), context);
    find('[data-review] strong').textContent = data.title;
    find('[data-details]').textContent = data.details;
    const p = data.position;
    find('[data-context]').textContent = [data.location, data.siteId,
      p && 'Game position · x ' + p.x + ', z ' + p.z + ', heading ' + p.heading + ' rad'].filter(Boolean).join('\n');
    error.textContent = '';
    send.replaceChildren(icon(Send), 'Send anonymously');
    show(review, data.type === 'bug' ? 'Review bug report' : 'Review model request');
  };
  edit.onclick = () => show(form, 'Feedback');
  send.onclick = async () => {
    if (send.disabled) return;
    send.disabled = edit.disabled = true;
    send.textContent = 'Sending…';
    error.textContent = '';
    try {
      const result = await sendFeedback(data);
      if (result.id) {
        drafts.delete(key);
        find('[role=status]').textContent = 'Thank you. Your reference is ' + result.id + '.';
        show(success, data.type === 'bug' ? 'Bug report sent' : 'Model request sent');
        return;
      }
      error.textContent = result.error;
    } catch {
      error.textContent = 'Delivery couldn’t be confirmed. Your draft is here while this page stays open.';
    }
    send.disabled = edit.disabled = false;
    send.replaceChildren(icon(RotateCw), 'Retry');
    if (dialog.open) send.focus();
  };
}
