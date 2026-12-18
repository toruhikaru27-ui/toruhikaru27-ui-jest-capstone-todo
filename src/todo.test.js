import {
  createTask,
  toggleTask,
  addTask,
  removeTask,
  findTask,
  countActive,
  summarizeTasks,
  loadTasks,
  scheduleAutosave,
} from "./todo";

const active = Object.freeze({ title: 'Написать тесты', done: false });
const completed = Object.freeze({ title: 'Прочитать ТЗ', done: true });
const tasks = Object.freeze([active, completed]);

describe("createTask", () => {
  test("создаёт активную задачу", () => {
    expect(createTask("Хлеб")).toEqual({ title: "Хлеб", done: false });
  });

  test.each([[""], [null], [undefined]])(
    "бросает ошибку на входе %p",
    (bad) => {
      expect(() => createTask(bad)).toThrow("Название задачи обязательно");
    }
  );
});

describe('toggleTask', () => {
  test.each([active, completed])('toggles "$title" without changing the original', task => {
    const original = { ...task };
    const result = toggleTask(task);

    expect(result).toEqual({ ...original, done: !original.done });
    expect(result).not.toBe(task);
    expect(task).toEqual(original);
  });
});

describe('addTask', () => {
  test('appends a new task without changing the input', () => {
    const result = addTask(tasks, 'Сдать проект');

    expect(result).toEqual([active, completed, { title: 'Сдать проект', done: false }]);
    expect(result).not.toBe(tasks);
    expect(tasks).toEqual([active, completed]);
  });

  test('passes on the title validation error', () => {
    expect(() => addTask(tasks, '')).toThrow('Название задачи обязательно');
  });
});

describe('removeTask', () => {
  test('removes all exact title matches without changing the input', () => {
    const duplicate = Object.freeze({ ...active, done: true });
    const input = Object.freeze([active, completed, duplicate]);
    const result = removeTask(input, active.title);

    expect(result).toEqual([completed]);
    expect(result).not.toBe(input);
    expect(input).toEqual([active, completed, duplicate]);
  });

  test('returns a new array even if the title is absent', () => {
    const result = removeTask(tasks, 'Другая задача');

    expect(result).toEqual(tasks);
    expect(result).not.toBe(tasks);
  });
});

describe('findTask', () => {
  test('returns the first task with the exact title', () => {
    expect(findTask([...tasks, { ...active, done: true }], active.title)).toBe(active);
  });

  test('returns undefined if the title is absent', () => {
    expect(findTask(tasks, 'Другая задача')).toBeUndefined();
  });
});

describe('countActive', () => {
  test('counts only unfinished tasks', () => {
    expect(countActive(tasks)).toBe(1);
  });

  test('returns zero for an empty list', () => {
    expect(countActive([])).toBe(0);
  });
});

describe('summarizeTasks', () => {
  test('reports counts and titles in the original order', () => {
    expect(summarizeTasks(tasks)).toMatchSnapshot();
  });

  test('reports zero counts and no titles for an empty list', () => {
    expect(summarizeTasks([])).toEqual({ total: 0, active: 0, done: 0, titles: [] });
  });
});

describe('loadTasks', () => {
  test('fetches titles once and converts them into active tasks', async () => {
    const api = { fetchTitles: jest.fn().mockResolvedValue([active.title, completed.title]) };

    expect(await loadTasks(api)).toEqual([active, { ...completed, done: false }]);
    expect(api.fetchTitles).toHaveBeenCalledTimes(1);
  });

  test('propagates the original network error', async () => {
    const error = new Error('Сеть недоступна');
    const api = { fetchTitles: jest.fn().mockRejectedValue(error) };

    const result = loadTasks(api);

    await expect(result).rejects.toThrow(error.message);
    await expect(result).rejects.toBe(error);
  });
});

describe('scheduleAutosave', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  test.each([
    { delay: undefined, expectedDelay: 1000 },
    { delay: 250, expectedDelay: 250 },
  ])('saves once after $expectedDelay ms', ({ delay, expectedDelay }) => {
    const storage = { save: jest.fn() };

    scheduleAutosave(storage, tasks, delay);
    expect(storage.save).not.toHaveBeenCalled();

    jest.advanceTimersByTime(expectedDelay - 1);
    expect(storage.save).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(storage.save).toHaveBeenCalledWith(tasks);

    jest.advanceTimersByTime(expectedDelay);
    expect(storage.save).toHaveBeenCalledTimes(1);
  });

  test('returns a timer id that can cancel the save', () => {
    const storage = { save: jest.fn() };
    const timerId = scheduleAutosave(storage, tasks);

    clearTimeout(timerId);
    jest.advanceTimersByTime(1000);

    expect(storage.save).not.toHaveBeenCalled();
  });
});
