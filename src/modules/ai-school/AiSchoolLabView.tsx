import React, { useEffect, useState } from 'react';
import {
  AI_SCHOOL_PRESETS,
  executeAiSchoolTask,
  type AiSchoolState,
  type AiSchoolTaskId,
} from './aiSchoolModel';
import { invokeExternalLlmSafely } from '../../ai/llmBridge';
import type { StudentKind, StudentProfile } from '../../ai/studentEngine';
import { EpistemicBadge } from '../../ui/EpistemicBadge';
import { Bot, KeyRound, Pause, Play, Plus, ShieldCheck } from 'lucide-react';

interface AiSchoolLabViewProps {
  state: AiSchoolState;
  onChange: (next: AiSchoolState) => void;
  onInspectPacket: (id: string) => void;
  onOpenTransfer: () => void;
}

export const AiSchoolLabView: React.FC<AiSchoolLabViewProps> = ({
  state,
  onChange,
  onOpenTransfer,
  onInspectPacket,
}) => {
  const [newStudentName, setNewStudentName] = useState('');
  const [newStudentKind, setNewStudentKind] = useState<StudentKind>('symbolic_rule');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [apiStatusMsg, setApiStatusMsg] = useState<string | null>(null);
  const [extAnswer, setExtAnswer] = useState<string | null>(null);

  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const cfg = state.llmConfig;
  useEffect(() => { setAuthorized(false); }, [cfg.endpoint, cfg.providerName]);
  async function changeConsent() {
    try {
      if (!window.worldlabDesktop) throw new Error('Подключение доступно в настольной версии.');
      setAuthorized(await window.worldlabDesktop.authorize(cfg.providerName, cfg.endpoint, !authorized, cfg.maxRequestsPerSession, cfg.maxCostUsd));
    } catch (err) { setApiStatusMsg(String(err)); }
  }

  const selectedStudent =
    state.students.find((s) => s.id === state.selectedStudentId) ?? state.students[0];

  const handleCreateStudent = () => {
    if (!newStudentName.trim()) return;
    const stu: StudentProfile = {
      id: `stu-${Date.now()}`,
      name: newStudentName.trim(),
      kind: newStudentKind,
      goal: 'Обучение через проверяемые правила и внешнюю память',
      allowedTools: ['read_observations', 'least_squares_fit'],
      stepLimit: 6,
      memory: [],
      learnedRules: [],
      attemptsCount: 0,
      successCount: 0,
      repeatedErrors: 0,
      lastScore: 0,
    };
    onChange({
      ...state,
      students: [...state.students, stu],
      selectedStudentId: stu.id,
    });
    setNewStudentName('');
  };

  const handleRunAttempt = () => {
    const next = executeAiSchoolTask(
      state,
      state.activeTask,
      selectedStudent.id,
      state.teacherFeedback
    );
    onChange(next);
  };

  const handleSaveApiKey = async () => {
    if (typeof window !== 'undefined' && window.worldlabDesktop?.isElectron) {
      const res = await window.worldlabDesktop.storeSecret(cfg.providerName, cfg.endpoint, apiKeyInput);
      setApiStatusMsg(
        res.protectedByOs
          ? 'Ключ сохранён в защищённом хранилище ОС (safeStorage). В проекты и экспорты не попадает.'
          : 'Ключ доступен только до закрытия приложения.'
      );
      setApiKeyInput('');
    } else {
      setApiStatusMsg(
        'Безопасное хранилище ключей доступно в настольной версии Electron. Автономный символический режим работает без ключа!'
      );
    }
  };

  const handleTestExternal = async () => {
    const prompt = `Задача: ${state.activeTask}. Таблица измерений: ${JSON.stringify(state.customMeasurements)}. Объясни зависимость и ограничения.`;
    if (busy) return;
    setBusy(true);
    const res = await invokeExternalLlmSafely({ ...cfg, consentGranted: authorized, requestsUsed: 0, costUsedUsd: 0 }, prompt)
      .catch(err => ({ ok: false, error: String(err), text: undefined, tokensUsed: 0, estimatedCostUsd: 0 }));
    setBusy(false);
    if (!res.ok) {
      setApiStatusMsg(res.error ?? 'Внешний запрос отклонён.');
    } else {
      setExtAnswer(res.text ?? '');
      setApiStatusMsg(`Ответ получен. Токенов: ${res.tokensUsed ?? 0}. Оценка стоимости: $${res.estimatedCostUsd ?? 0}.`);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div className="wl-card">
        <div className="wl-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <Bot size={18} color="var(--accent-orange)" />
            <h2 style={{ margin: 0, fontSize: 16 }}>Лаборатория №4 «Школа искусственных интеллектов»</h2>
            <EpistemicBadge status="AI_OUTPUT" />
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              className="wl-btn"
              onClick={() => onChange({ ...state, paused: !state.paused })}
            >
              {state.paused ? <><Play size={14} /> Продолжить</> : <><Pause size={14} /> Пауза / вмешательство</>}
            </button>
            <button className="wl-btn wl-btn-primary" onClick={handleRunAttempt} disabled={state.paused}>
              Запустить учебную попытку
            </button>
            <button className="wl-btn wl-btn-info" onClick={onOpenTransfer}>
              Использовать в другой лаборатории
            </button>
          </div>
        </div>

        <div className="wl-notice wl-notice-warn" style={{ marginBottom: 8 }}>
          <strong>Критическое техническое разграничение:</strong> В этом модуле «обучение» означает пополнение <strong>внешней памяти, правил, стратегий и примеров агента</strong> — веса языковых моделей не модифицируются. Автономный символический ученик работает полностью без интернета и API-ключа.
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {AI_SCHOOL_PRESETS.map((p) => (
            <button
              key={p.id}
              className={`wl-btn ${state.activeTask === p.id ? 'wl-btn-primary' : ''}`}
              onClick={() => onChange({ ...state, activeTask: p.id as AiSchoolTaskId })}
              title={p.description}
            >
              {p.title}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 12 }}>
        {/* Ученики, обратная связь и дебаты */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 6 }}>Создать или выбрать ученика</div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              <input
                className="wl-input"
                placeholder="Имя нового ученика"
                value={newStudentName}
                onChange={(e) => setNewStudentName(e.target.value)}
              />
              <select
                className="wl-select"
                style={{ width: 145 }}
                value={newStudentKind}
                onChange={(e) => setNewStudentKind(e.target.value as StudentKind)}
              >
                <option value="symbolic_rule">Символический (офлайн)</option>
                <option value="hybrid">Смешанный</option>
                <option value="external_llm">Внешняя модель</option>
              </select>
              <button className="wl-btn" onClick={handleCreateStudent}><Plus size={14} /></button>
            </div>

            <table className="wl-table">
              <thead>
                <tr><th>Ученик</th><th>Тип</th><th>Попыток</th><th>Успех</th><th>Посл. балл</th></tr>
              </thead>
              <tbody>
                {state.students.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => onChange({ ...state, selectedStudentId: s.id })}
                    style={{
                      cursor: 'pointer',
                      background: s.id === selectedStudent?.id ? 'var(--accent-orange-soft)' : 'transparent',
                    }}
                  >
                    <td><strong>{s.name}</strong></td>
                    <td>{s.kind}</td>
                    <td className="wl-mono">{s.attemptsCount}</td>
                    <td className="wl-mono">{s.successCount}</td>
                    <td className="wl-mono">{s.lastScore}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 6 }}>Обратная связь учителя и коррекция задания</div>
            <textarea
              className="wl-textarea"
              placeholder="Напр.: «Учти базовый процент (априорную вероятность)» или «Проверь пропорциональность через ноль»..."
              value={state.teacherFeedback}
              onChange={(e) => onChange({ ...state, teacherFeedback: e.target.value })}
            />
            <div style={{ marginTop: 8, fontSize: 12 }}>
              <strong>Память выбранного ученика ({selectedStudent.memory.length}):</strong>
              <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                {selectedStudent.memory.length === 0 ? (
                  <li>Память пуста (пока нет подсказок учителя).</li>
                ) : (
                  selectedStudent.memory.map((m, i) => <li key={i}>{m}</li>)
                )}
              </ul>
              <strong>Выведенные правила ({selectedStudent.learnedRules.length}):</strong>
              <ul style={{ margin: '4px 0', paddingLeft: 18 }}>
                {selectedStudent.learnedRules.map((r, i) => <li key={i}><code>{r}</code></li>)}
              </ul>
            </div>
          </div>

          <div className="wl-card">
            <div className="wl-card-header">
              <span className="wl-card-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <KeyRound size={15} /> Опциональный мост к внешнему/локальному API
              </span>
              <button
                className={`wl-btn ${authorized ? 'wl-btn-primary' : ''}`}
                onClick={changeConsent}
              >
                <ShieldCheck size={14} />
                {authorized ? 'Подключение разрешено' : 'Разрешить подключение'}
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 6 }}>
              <input
                className="wl-input"
                value={state.llmConfig.endpoint}
                onChange={(e) =>
                  onChange({ ...state, llmConfig: { ...state.llmConfig, endpoint: e.target.value } })
                }
              />
              <input
                className="wl-input"
                value={state.llmConfig.model}
                onChange={(e) =>
                  onChange({ ...state, llmConfig: { ...state.llmConfig, model: e.target.value } })
                }
              />
            </div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
              <input
                type="password"
                className="wl-input"
                placeholder="API-ключ (только в защищённое хранилище ОС)"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
              />
              <button className="wl-btn" disabled={!authorized} onClick={() => handleSaveApiKey().catch(err => setApiStatusMsg(String(err)))}>Сохранить ключ</button>
              <button className="wl-btn" disabled={busy || !authorized} onClick={handleTestExternal}>Запрос API</button>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
              Лимит сеанса: {cfg.maxRequestsPerSession} запросов. Расчётный бюджет: ${cfg.maxCostUsd}.
            </div>
            {apiStatusMsg && <div className="wl-notice" style={{ marginTop: 6 }}>{apiStatusMsg}</div>}
            {extAnswer && <div className="wl-card" style={{ marginTop: 6 }}>{extAnswer}</div>}
          </div>
        </div>

        {/* Журнал попыток и дебаты */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {state.activeTask === 'epoch_debate' && state.lastDebate && (
            <div className="wl-card">
              <div className="wl-card-title" style={{ marginBottom: 6 }}>
                Дебаты двух агентов: {state.lastDebate.topic}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                <div className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
                  <strong>{state.lastDebate.agentAName}</strong>
                  <p style={{ margin: '4px 0' }}>{state.lastDebate.agentAPosition}</p>
                  <div style={{ fontSize: 11 }}>Источники: {state.lastDebate.agentAEvidenceRefs.join(', ')}</div>
                </div>
                <div className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
                  <strong>{state.lastDebate.agentBName}</strong>
                  <p style={{ margin: '4px 0' }}>{state.lastDebate.agentBPosition}</p>
                  <div style={{ fontSize: 11 }}>Источники: {state.lastDebate.agentBEvidenceRefs.join(', ')}</div>
                </div>
              </div>
              <div className="wl-notice">
                <strong>Вердикт независимого арбитра:</strong> {state.lastDebate.arbiterVerdict} ({state.lastDebate.reason})
              </div>
            </div>
          )}

          <div className="wl-card">
            <div className="wl-card-title" style={{ marginBottom: 8 }}>
              Прозрачный журнал попыток, шагов и ошибок ({state.attempts.length})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 460, overflowY: 'auto' }}>
              {state.attempts.map((att, idx) => (
                <div key={idx} className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
                  <div className="wl-card-header">
                    <strong>
                      Задача: {att.taskId} | Балл: {att.score}/100 ({att.passed ? 'Зачтено' : 'Требует доработки'})
                    </strong>
                    <EpistemicBadge status={att.epistemicStatus} compact />
                  </div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{att.hypothesis}</div>
                  <div style={{ fontSize: 12.5, marginBottom: 4 }}>{att.explanation}</div>
                  {att.clarifyingQuestion && (
                    <div className="wl-notice" style={{ marginBottom: 4 }}>
                      <strong>Уточняющий вопрос ученика:</strong> {att.clarifyingQuestion}
                    </div>
                  )}
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>
                    {att.learningModeNote}
                  </div>
                  {att.packetId && <button className="wl-btn" onClick={() => onInspectPacket(att.packetId!)}>Исходные измерения</button>}
                  <details>
                    <summary style={{ cursor: 'pointer', fontSize: 12 }}>Пошаговая трассировка действий ({att.trace.length})</summary>
                    <ul style={{ margin: '4px 0', paddingLeft: 18, fontSize: 12 }}>
                      {att.trace.map((t) => (
                        <li key={t.step}>
                          <strong>Шаг {t.step} ({t.action}):</strong> {t.observation}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
