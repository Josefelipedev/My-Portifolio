import { expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MockInterviewModal from '@/components/admin/jobs/MockInterviewModal';
import { apiFetch } from '@/lib/api-fetch';

vi.mock('@/lib/api-fetch', () => ({ apiFetch: vi.fn() }));

it('retains the answer on failure and shows feedback and the next question on retry', async () => {
  vi.mocked(apiFetch)
    .mockResolvedValueOnce(Response.json({ question: 'O que testou?', resumeSource: 'sent' }))
    .mockRejectedValueOnce(new Error('Falha de rede'))
    .mockResolvedValueOnce(Response.json({ feedback: 'Descreva as métricas.', question: 'Qual foi o resultado?', resumeSource: 'sent' }));

  render(<MockInterviewModal job={{ id: 'j1', title: 'Dev', company: 'Acme' }} onClose={() => {}} />);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'tecnica' } });
  fireEvent.click(screen.getByRole('button', { name: /Iniciar simulação/ }));
  const answer = await screen.findByRole('textbox');
  fireEvent.change(answer, { target: { value: 'Testei a API.' } });
  fireEvent.click(screen.getByText('Avaliar resposta'));
  await screen.findByRole('alert');
  expect((answer as HTMLTextAreaElement).value).toBe('Testei a API.');
  fireEvent.click(screen.getByText('Avaliar resposta'));
  await screen.findByText('Descreva as métricas.');
  expect(screen.getByRole('textbox', { name: /Qual foi o resultado/ })).toHaveValue('');
  const request = vi.mocked(apiFetch).mock.calls[2][1];
  expect(JSON.parse(String(request?.body))).toEqual({
    stage: 'tecnica', turns: [{ question: 'O que testou?', answer: 'Testei a API.' }],
  });
});
