import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from '../src/App';
import * as spreadsheetApi from '../src/api/spreadsheet';
import * as categoriesApi from '../src/api/categories';

vi.mock('../src/api/spreadsheet', () => ({
  fetchIngredientsFromSpreadsheet: vi.fn(),
  syncIngredientsToSpreadsheet: vi.fn(),
}));

vi.mock('../src/api/categories', () => ({
  fetchCategories: vi.fn(),
}));

describe('アイテム追加後の保存トースト', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.mocked(categoriesApi.fetchCategories).mockResolvedValue([
      { id: 1, name: '食材' },
      { id: 2, name: 'TODO' },
    ]);
    vi.mocked(spreadsheetApi.fetchIngredientsFromSpreadsheet).mockResolvedValue([]);
    vi.mocked(spreadsheetApi.syncIngredientsToSpreadsheet).mockResolvedValue(undefined);
  });

  it('追加ボタン押下後にトーストが表示され、トースト内の保存ボタンで同期できる', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('アイテム名 *')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('アイテム名 *'), {
      target: { value: '牛乳' },
    });
    fireEvent.change(screen.getByLabelText('期限 *'), {
      target: { value: '2026-12-31' },
    });
    fireEvent.click(screen.getByRole('button', { name: '追加' }));

    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('「牛乳」を追加しました');

    const toastSaveButton = toast.querySelector('button');
    expect(toastSaveButton).not.toBeNull();
    expect(toastSaveButton).toHaveTextContent('スプレッドシートに保存');

    fireEvent.click(toastSaveButton!);

    await waitFor(() => {
      expect(spreadsheetApi.syncIngredientsToSpreadsheet).toHaveBeenCalledTimes(1);
    });
    const syncedArgs = vi.mocked(spreadsheetApi.syncIngredientsToSpreadsheet).mock.calls[0][0];
    expect(syncedArgs).toHaveLength(1);
    expect(syncedArgs[0].name).toBe('牛乳');

    await waitFor(() => {
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
    expect(screen.getByText('アイテムがスプレッドシートに正常に同期されました。')).toBeInTheDocument();
  });

  it('トーストの閉じるボタンを押すと同期せずにトーストが閉じる', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByLabelText('アイテム名 *')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText('アイテム名 *'), {
      target: { value: 'たまご' },
    });
    fireEvent.change(screen.getByLabelText('期限 *'), {
      target: { value: '2026-12-31' },
    });
    fireEvent.click(screen.getByRole('button', { name: '追加' }));

    await screen.findByRole('status');
    fireEvent.click(screen.getByRole('button', { name: '閉じる' }));

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(spreadsheetApi.syncIngredientsToSpreadsheet).not.toHaveBeenCalled();
  });
});
