// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent, act, cleanup } from '@testing-library/react';
import ActionOverlay from '@/components/ActionOverlay';

afterEach(cleanup);
const pendingFetch = () => {
  let done!: () => void;
  window.fetch = () => new Promise<Response>((r) => { done = () => r(new Response()); });
  return () => done();
};

describe('site-wide loading screen', () => {
  it('stays hidden for requests nobody clicked for (polls, live updates)', () => {
    pendingFetch();
    render(<ActionOverlay />);
    act(() => { void window.fetch('/api/queue/snapshot'); });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('covers a clicked action until it finishes', async () => {
    const finish = pendingFetch();
    render(<><button>Save</button><ActionOverlay /></>);
    fireEvent.click(screen.getByText('Save'));
    act(() => { void window.fetch('/x', { method: 'POST' }); });
    expect(screen.getByRole('status')).toBeTruthy();
    await act(async () => { finish(); await new Promise((r) => setTimeout(r, 250)); });
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('ignores areas marked data-no-loading', () => {
    pendingFetch();
    render(<><div data-no-loading><button>Send</button></div><ActionOverlay /></>);
    fireEvent.click(screen.getByText('Send'));
    act(() => { void window.fetch('/chat', { method: 'POST' }); });
    expect(screen.queryByRole('status')).toBeNull();
  });
});
