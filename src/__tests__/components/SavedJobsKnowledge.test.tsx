import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ToastProvider } from '@/components/ui/Toast';
import { ConfirmProvider } from '@/components/ui/ConfirmDialog';
import SavedJobs from '@/components/admin/SavedJobs';

const jobWithKnowledge = {
  id: 'job-1', externalId: 'ext-1', source: 'test',
  title: 'Senior React Developer', company: 'ZZTestCorp',
  description: 'React + AWS role', url: 'https://example.com', location: 'Remote',
  jobType: 'Full-time', tags: 'React,AWS', savedAt: new Date().toISOString(),
  generatedCvAt: new Date().toISOString(),
  enrichedData: JSON.stringify({
    customizedCv: {
      providedKnowledge: [
        { id: 'k1', title: 'React dashboard', type: 'project' },
        { id: 'k2', title: 'AWS ECS deploys', type: 'tool' },
      ],
    },
  }),
};

beforeEach(() => {
  global.fetch = vi.fn(async (url: any) => {
    const u = String(url);
    if (u.includes('/api/jobs/saved')) {
      return { ok: true, status: 200, json: async () => ({ jobs: [jobWithKnowledge], total: 1, hasMore: false, totalCount: 1 }) } as any;
    }
    return { ok: true, status: 200, json: async () => ({}) } as any;
  }) as any;
});

describe('SavedJobs — providedKnowledge block', () => {
  it('renders the knowledge facts used in the tailored CV when expanded', async () => {
    render(
      <ToastProvider>
        <ConfirmProvider>
          <SavedJobs onJobRemoved={() => {}} onApplicationCreated={() => {}} />
        </ConfirmProvider>
      </ToastProvider>
    );

    // Wait for the job card to load
    await waitFor(() => expect(screen.getByText('Senior React Developer')).toBeTruthy());

    // Expand the card (Show more) to reveal enriched + knowledge sections
    fireEvent.click(screen.getByText('Show more'));

    await waitFor(() => {
      expect(screen.getByText(/Knowledge used in tailored CV \(2\)/)).toBeTruthy();
    });
    expect(screen.getByText('React dashboard')).toBeTruthy();
    expect(screen.getByText('AWS ECS deploys')).toBeTruthy();
  });
});

it('completes an interview from a saved job and reopens its existing prep', async () => {
  const cachedPrep = { starStories: [], technicalTopics: [], salaryScript: {}, keyQuestions: ['Como é a equipe?'] };
  const job = { ...jobWithKnowledge, interviewPrep: JSON.stringify(cachedPrep) };
  const questions = ['O que construiu?', 'Como testou?', 'Qual foi o impacto?'];
  const csrf = 'a'.repeat(64);
  const rounds: number[] = [];
  global.fetch = vi.fn(async (url, init) => {
    const path = new URL(String(url), 'http://localhost').pathname;
    if (path === '/api/jobs/saved') return Response.json({ jobs: [job], total: 1 });
    if (path === '/api/csrf') return Response.json({ csrfToken: csrf });
    if (path === '/api/jobs/saved/job-1/mock-interview') {
      expect(init?.credentials).toBe('include');
      expect(new Headers(init?.headers).get('x-csrf-token')).toBe(csrf);
      const { stage, turns } = JSON.parse(String(init?.body));
      expect(stage).toBe('rh');
      rounds.push(turns.length);
      return Response.json({ question: questions[turns.length] ?? null, feedback: turns.length ? 'Feedback da rodada' : null, resumeSource: 'profile' });
    }
    throw new Error('URL inesperada ' + path);
  });
  render(<ToastProvider><ConfirmProvider>
    <SavedJobs onJobRemoved={() => {}} onApplicationCreated={() => {}} />
  </ConfirmProvider></ToastProvider>);
  fireEvent.click(await screen.findByText('Simular entrevista'));
  fireEvent.click(screen.getByText(/Iniciar simulação/));
  for (const question of questions) {
    fireEvent.change(await screen.findByRole('textbox', { name: new RegExp(question.slice(0, -1)) }), { target: { value: 'Minha resposta' } });
    fireEvent.click(screen.getByText('Avaliar resposta'));
  }
  await screen.findByText('Simulação concluída.');
  expect(rounds).toEqual([0, 1, 2, 3]);
  fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
  fireEvent.click(screen.getByText('Ver Prep'));
  fireEvent.click(screen.getByRole('button', { name: /Perguntas/ }));
  expect(screen.getByText('Como é a equipe?')).toBeVisible();
});
