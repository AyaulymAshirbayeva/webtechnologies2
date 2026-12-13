const taskForm = document.getElementById('task-form');
const errorBox = document.getElementById('error-box');
const priorityFilter = document.getElementById('priority-filter');
const statusText = document.getElementById('status-text');
const tasksList = document.getElementById('tasks-list');

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}

function clearError() {
  errorBox.textContent = '';
  errorBox.hidden = true;
}

function createTaskElement(task) {
  const card = document.createElement('article');
  card.className = 'task-card';

  const top = document.createElement('div');
  top.className = 'task-top';

  const titleEl = document.createElement('h3');
  titleEl.className = 'task-title';
  titleEl.textContent = task.title;

  const badges = document.createElement('div');
  badges.className = 'badges';

  const priorityBadge = document.createElement('span');
  priorityBadge.className = `badge priority-${task.priority}`;
  priorityBadge.textContent = task.priority;

  const statusBadge = document.createElement('span');
  statusBadge.className = `badge ${task.done ? 'status-done' : 'status-pending'}`;
  statusBadge.textContent = task.done ? 'Done' : 'In progress';

  badges.append(priorityBadge, statusBadge);
  top.append(titleEl, badges);

  const meta = document.createElement('div');
  meta.className = 'task-meta';

  const subjectSpan = document.createElement('span');
  subjectSpan.textContent = `Subject: ${task.subject}`;

  const deadlineSpan = document.createElement('span');
  deadlineSpan.textContent = `Deadline: ${task.deadline}`;

  const idSpan = document.createElement('span');
  idSpan.textContent = `ID: ${task.id}`;

  meta.append(subjectSpan, deadlineSpan, idSpan);
  card.append(top, meta);

  return card;
}

function renderTasks(tasks) {
  tasksList.replaceChildren();

  if (!Array.isArray(tasks) || tasks.length === 0) {
    statusText.textContent = 'No tasks match the current filter.';
    return;
  }

  statusText.textContent = `Showing ${tasks.length} task(s)`;
  const fragment = document.createDocumentFragment();
  for (const task of tasks) {
    fragment.appendChild(createTaskElement(task));
  }
  tasksList.appendChild(fragment);
}

async function loadTasks(priority = '') {
  statusText.textContent = 'Loading tasks...';
  const query = priority ? `?priority=${encodeURIComponent(priority)}` : '';

  try {
    const response = await fetch(`/api/tasks${query}`);
    const data = await response.json();

    if (!response.ok) {
      statusText.textContent = 'Failed to load tasks.';
      showError(data.error || `Request failed with status ${response.status}`);
      return;
    }

    renderTasks(data);
  } catch {
    statusText.textContent = 'Network error while loading tasks.';
    showError('Could not connect to the server.');
  }
}

taskForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();

  const formData = new FormData(taskForm);
  const payload = {
    title: String(formData.get('title') ?? ''),
    subject: String(formData.get('subject') ?? ''),
    deadline: String(formData.get('deadline') ?? ''),
    priority: String(formData.get('priority') ?? ''),
    done: Boolean(formData.get('done')),
  };

  try {
    const response = await fetch('/api/tasks', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      showError(data.error || `Error ${response.status}: invalid task data`);
      return;
    }

    taskForm.reset();
    await loadTasks(priorityFilter.value);
  } catch {
    showError('Could not send task to the server.');
  }
});

priorityFilter.addEventListener('change', () => {
  clearError();
  loadTasks(priorityFilter.value);
});

loadTasks();
