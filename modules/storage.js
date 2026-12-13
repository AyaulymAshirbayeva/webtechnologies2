import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataFilePath = path.resolve(__dirname, '../data/tasks.json');

async function readTasksFile() {
  try {
    const content = await readFile(dataFilePath, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    if (error.code === 'ENOENT') {
      await mkdir(path.dirname(dataFilePath), { recursive: true });
      await writeFile(dataFilePath, '[]\n', 'utf-8');
      return [];
    }
    throw error;
  }
}

async function writeTasksFile(tasks) {
  await mkdir(path.dirname(dataFilePath), { recursive: true });
  await writeFile(dataFilePath, `${JSON.stringify(tasks, null, 2)}\n`, 'utf-8');
}

export async function getAll(filters = {}) {
  const tasks = await readTasksFile();

  if (!Array.isArray(tasks)) {
    throw new Error('Tasks data must be an array');
  }

  if (filters.priority !== undefined) {
    return tasks.filter((task) => task.priority === filters.priority);
  }

  return tasks;
}

export async function getById(id) {
  const tasks = await readTasksFile();

  if (!Array.isArray(tasks)) {
    throw new Error('Tasks data must be an array');
  }

  return tasks.find((task) => task.id === id) ?? null;
}

export async function create(taskInput) {
  const tasks = await readTasksFile();

  if (!Array.isArray(tasks)) {
    throw new Error('Tasks data must be an array');
  }

  const newTask = {
    id: randomUUID(),
    title: taskInput.title.trim(),
    subject: taskInput.subject.trim(),
    deadline: taskInput.deadline,
    priority: taskInput.priority,
    done: Boolean(taskInput.done),
  };

  tasks.push(newTask);
  await writeTasksFile(tasks);
  return newTask;
}
