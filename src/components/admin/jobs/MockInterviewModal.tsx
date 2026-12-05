'use client';

import { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { apiFetch } from '@/lib/api-fetch';

interface Turn {
  question: string;
  answer: string;
  feedback: string;
}

export default function MockInterviewModal({ job, onClose }: {
  job: { id: string; title: string; company: string };
  onClose: () => void;
}) {
  const [stage, setStage] = useState('rh');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [source, setSource] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const finished = turns.length > 0 && !question;

  async function advance() {
    setBusy(true);
    setError('');
    try {
      const history = turns.map(({ question, answer }) => ({ question, answer }));
      if (question) history.push({ question, answer: answer.trim() });
      const response = await apiFetch(`/api/jobs/saved/${job.id}/mock-interview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage, turns: history }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Tente novamente.');
      if (question) setTurns([...turns, { question, answer: answer.trim(), feedback: data.feedback }]);
      setSource(data.resumeSource);
      setQuestion(data.question || '');
      setAnswer('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao carregar a rodada.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal isOpen onClose={onClose} title={`Simular entrevista · ${job.title} · ${job.company}`}>
      <form className="space-y-4 text-sm" onSubmit={(event) => { event.preventDefault(); void advance(); }}>
        <label className="block">Etapa da entrevista
          <select className="ml-3 rounded border p-1 dark:bg-zinc-800" value={stage} disabled={busy || !!source} onChange={(e) => setStage(e.target.value)}>
            <option value="rh">RH</option><option value="tecnica">Técnica</option>
          </select>
        </label>
        {source && <p>Referência: {source === 'sent' ? 'currículo enviado na candidatura' : 'currículo atual do perfil'}.</p>}
        {turns.map((turn, index) => (
          <details key={index} open={index === turns.length - 1} className="rounded border p-3">
            <summary className="cursor-pointer">Feedback da pergunta {index + 1}</summary>
            <p className="mt-2 font-medium">{turn.question}</p>
            <p className="my-2 whitespace-pre-wrap">Sua resposta: {turn.answer}</p>
            <p className="whitespace-pre-wrap">{turn.feedback}</p>
          </details>
        ))}
        {question && <label className="block font-medium">
          Pergunta {turns.length + 1} de 3 · {question}
          <textarea className="mt-2 w-full rounded border p-2 dark:bg-zinc-800" placeholder="Sua resposta" rows={4} maxLength={4000} value={answer} disabled={busy} onChange={(e) => setAnswer(e.target.value)} />
        </label>}
        {error && <p role="alert" className="text-red-600">{error}</p>}
        {finished ? <p role="status">Simulação concluída.</p> :
          <button type="submit" disabled={busy || (!!question && !answer.trim())} className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">
            {busy ? 'Aguarde…' : question ? 'Avaliar resposta' : 'Iniciar simulação de 3 perguntas'}
          </button>}
      </form>
    </Modal>
  );
}
