import { createTodoDigest } from '@/backend/ecan/tool-digests/lab-digest-builders';
import {
  clearLabEcanDigestContext,
  setLabEcanDigestContext,
} from '@/backend/ecan/tool-digests/lab-digest-context';

describe('lab todo digest failures', () => {
  afterEach(() => {
    clearLabEcanDigestContext();
  });

  test('createTodoDigest summarizes plain-text MCP errors with list id from tool args', () => {
    setLabEcanDigestContext(
      {
        sessionId: 'f3f25d01-a779-425c-a05e-70fefa149da8',
        name: 'Random Tasks',
        todoListId: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      },
      false,
    );
    const mod = createTodoDigest('todo_list_create_list');
    const body = {
      text: "Todo list with id 'a1b2c3d4-e5f6-7890-abcd-ef1234567890' already exists.",
    };
    const digest = mod.buildDigest(body);
    expect(digest.ok).toBe(false);
    expect(digest.error).toContain('already exists');
    expect(digest.todoListId).toBe('a1b2c3d4-e5f6-7890-abcd-ef1234567890');
    expect(mod.summarizeDigest(digest)).toMatch(/error=.*already exists/);
  });
});