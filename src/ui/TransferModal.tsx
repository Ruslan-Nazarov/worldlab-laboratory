import { useDialogFocus } from './useDialogFocus';
import React, { useState } from 'react';
import type { CrossLabPacket, LabId, World } from '../core-model/types';
import { attachSourceSnapshot, buildCrossLabPacket, CROSS_LAB_BLUEPRINTS } from '../persistence/crossLabAdapter';
import { EpistemicBadge } from './EpistemicBadge';
import type { CityState } from '../modules/city/cityModel';
import { runMonteCarloPatterns, type PatternsLabState } from '../modules/patterns/patternsModel';
import type { IdeasAtlasState } from '../modules/ideas/ideasModel';
import { executeAiSchoolTask, type AiSchoolState } from '../modules/ai-school/aiSchoolModel';
import type { PhysicsLabState } from '../modules/physics/physicsModel';
import type { EpochsLabState } from '../modules/epochs/epochsModel';
import { ArrowRight, X } from 'lucide-react';

interface TransferModalProps {
  world: World;
  sourceLab: LabId;
  onClose: () => void;
  onConfirmTransfer: (packet: CrossLabPacket, updatedWorld: World) => void;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  world,
  sourceLab,
  onClose,
  onConfirmTransfer,
}) => {
  const dialog = useDialogFocus(onClose);
  const [problem, setProblem] = useState('');
  const options = CROSS_LAB_BLUEPRINTS.filter((b) => b.sourceLab === sourceLab);
  const [selectedType, setSelectedType] = useState<CrossLabPacket['payloadType']>(
    options[0]?.payloadType ?? 'city_rules_to_patterns'
  );
  const blueprint = CROSS_LAB_BLUEPRINTS.find((b) => b.payloadType === selectedType) ?? options[0];

  const handleApply = () => {
    if (!blueprint) return;
    if (blueprint.targetLab === 'ai-school' && world.labStates['ai-school'].paused) { setProblem('Возобновите обучение, чтобы выполнить перенос.'); return; }
    const nextWorld: World = JSON.parse(JSON.stringify(world)) as World;
    let packet: CrossLabPacket;

    if (blueprint.payloadType === 'city_rules_to_patterns') {
      const city = nextWorld.labStates.city as CityState;
      const patterns = nextWorld.labStates.patterns as PatternsLabState;
      patterns.activeModel = 'monte_carlo';
      patterns.monteCarlo = runMonteCarloPatterns(
        nextWorld.seed,
        120,
        24,
        city.collectionRate * 100,
        5
      );
      packet = buildCrossLabPacket(
        'city_rules_to_patterns',
        `Перенос показателей города (${city.cityName})`,
        'SOCIO_ECONOMIC_SIMULATION',
        'MATH_PHYSICAL_MODEL',
        [
          { sourceField: 'collectionRate', sourceUnit: 'доля', targetField: 'trueMean', targetUnit: '%' },
        ],
        { collectionRate: city.collectionRate, tariff: city.parameters.utilityTariff }
      );
    } else if (blueprint.payloadType === 'model_series_to_ideas') {
      const patterns = nextWorld.labStates.patterns as PatternsLabState;
      const ideas = nextWorld.labStates.ideas as IdeasAtlasState;
      const result = {cellular_automaton: patterns.cellular.densityHistory, markov_chain: patterns.markov.history,
        sir_epidemic: patterns.sir.series, lotka_volterra: patterns.lotkaVolterra.series, agent_cooperation: patterns.cooperation.history,
        threshold_network: patterns.thresholdNet.history, bayes_update: patterns.bayes.hypotheses, monte_carlo: patterns.monteCarlo.samples, logistic_map: patterns.logistic.series}[patterns.activeModel];
      const newId = `n-xfer-${Date.now()}`;
      ideas.nodes.push({
        id: newId,
        type: 'observation',
        title: `Расчёт из «Закономерностей» (${patterns.activeModel})`,
        content: `Модель ${patterns.activeModel}. Последнее наблюдение: ${JSON.stringify(result.at(-1))}.`,
        author: 'Адаптер переноса',
        date: new Date().toISOString().slice(0, 10),
        version: 1,
        status: 'active',
        subjectiveConfidence: 88,
        epistemicStatus: 'MATH_PHYSICAL_MODEL',
        group: 'Перенос из Закономерностей',
        x: 620,
        y: 620,
        linkedLabId: 'patterns',
      });
      ideas.selectedNodeId = newId;
      packet = buildCrossLabPacket(
        'model_series_to_ideas',
        'Узел расчёта в Атласе мысли',
        'MATH_PHYSICAL_MODEL',
        'MATH_PHYSICAL_MODEL',
        [{ sourceField: 'activeModel', sourceUnit: 'модель', targetField: 'observation', targetUnit: 'узел' }],
        { model: patterns.activeModel, series: result }
      );
    } else if (blueprint.payloadType === 'patterns_rule_to_city') {
      const patterns = nextWorld.labStates.patterns as PatternsLabState;
      const city = nextWorld.labStates.city as CityState;
      const rate = patterns.cooperation.cooperationRate;
      city.households.forEach((h) => {
        h.cooperativeDiscipline = Math.max(0.35, Math.min(0.99, rate));
      });
      packet = buildCrossLabPacket(
        'patterns_rule_to_city',
        'Правило кооперации → дисциплина домохозяйств',
        'MATH_PHYSICAL_MODEL',
        'SOCIO_ECONOMIC_SIMULATION',
        [{ sourceField: 'cooperationRate', sourceUnit: 'доля', targetField: 'cooperativeDiscipline', targetUnit: 'коэфф.' }],
        { cooperationRate: rate }
      );
    } else if (blueprint.payloadType === 'physics_measurements_to_ai') {
      const physics = nextWorld.labStates.physics as PhysicsLabState;
      const measurements = physics.circuits.measurementsTable.map((m) => ({
        u: m.voltageLoadV,
        i: m.currentTotalA,
      }));
      let ai = nextWorld.labStates['ai-school'] as AiSchoolState;
      ai.customMeasurements = measurements;
      ai = executeAiSchoolTask(ai, 'ohms_law', ai.students[0].id, '');
      nextWorld.labStates['ai-school'] = ai;
      packet = buildCrossLabPacket(
        'physics_measurements_to_ai',
        'Таблица измерений (U, I) → задача ИИ-ученику',
        'MATH_PHYSICAL_MODEL',
        'AI_OUTPUT',
        [
          { sourceField: 'voltageLoadV', sourceUnit: 'В', targetField: 'u', targetUnit: 'В' },
          { sourceField: 'currentTotalA', sourceUnit: 'А', targetField: 'i', targetUnit: 'А' },
        ],
        { measurements, count: measurements.length }
      );
    } else if (blueprint.payloadType === 'ai_debate_to_ideas') {
      const ai = nextWorld.labStates['ai-school'] as AiSchoolState;
      const ideas = nextWorld.labStates.ideas as IdeasAtlasState;
      const debate = ai.lastDebate;
      if (!debate) { setProblem('Сначала проведите дебаты.'); return; }
      if (debate) {
        const nid = `n-ai-${Date.now()}`;
        ideas.nodes.push({
          id: nid,
          type: 'argument',
          title: `ИИ-дебаты: ${debate.agentAName} vs ${debate.agentBName}`,
          content: `${debate.arbiterVerdict}\n${debate.reason}`,
          author: 'Школа ИИ',
          date: new Date().toISOString().slice(0, 10),
          version: 1,
          status: 'contested',
          subjectiveConfidence: 60,
          epistemicStatus: 'AI_OUTPUT',
          group: 'Дебаты ИИ',
          x: 420,
          y: 640,
          linkedLabId: 'ai-school',
        });
        ideas.selectedNodeId = nid;
      }
      packet = buildCrossLabPacket(
        'ai_debate_to_ideas',
        'Аргументы ИИ → Атлас мысли',
        'AI_OUTPUT',
        'AI_OUTPUT',
        [{ sourceField: 'debate', sourceUnit: 'текст', targetField: 'argumentNode', targetUnit: 'узел' }],
        { topic: debate?.topic ?? 'Дебаты' }
      );
    } else if (blueprint.payloadType === 'epoch_fact_to_city') {
      const epochs = nextWorld.labStates.epochs as EpochsLabState;
      const city = nextWorld.labStates.city as CityState;
      const card = epochs.cards.find((c) => c.id === epochs.selectedCardId) ?? epochs.cards[0];
      if (!card) return;
      city.parameters.historical2000Mode = card.year === 2000;
      city.parameters.inflationMonthly = 0.014;
      city.events.unshift({
        month: city.month,
        category: 'epoch',
        message: `Перенесена предпосылка из Машины эпох (${card?.year ?? 2000} г.): «${card?.title ?? ''}». Модельная иллюстрация!`,
      });
      packet = buildCrossLabPacket(
        'epoch_fact_to_city',
        `Карточка ${card?.year ?? 2000} г. → сценарий города`,
        card.epistemicStatus,
        'SOCIO_ECONOMIC_SIMULATION',
        [{ sourceField: 'year', sourceUnit: 'год', targetField: 'historical2000Mode', targetUnit: 'флаг' }],
        { cardId: card?.id }
      );
    } else if (blueprint.payloadType === 'epoch_cards_to_ideas') {
      const epochs = nextWorld.labStates.epochs as EpochsLabState;
      const ideas = nextWorld.labStates.ideas as IdeasAtlasState;
      const card = epochs.cards.find((c) => c.id === epochs.selectedCardId) ?? epochs.cards[0];
      if (!card) return;
      {
        const nid = `n-ep-${Date.now()}`;
        ideas.nodes.push({
          id: nid,
          type: 'source',
          title: `${card.year}: ${card.title.slice(0, 42)}`,
          content: card.description,
          author: 'Машина эпох',
          date: card.dateLabel,
          version: 1,
          status: 'active',
          subjectiveConfidence: 95,
          epistemicStatus: card.epistemicStatus,
          sourceCitation: card.sourceTitle,
          group: 'Источники эпох',
          x: 160,
          y: 660,
          linkedLabId: 'epochs',
        });
        ideas.selectedNodeId = nid;
      }
      packet = buildCrossLabPacket(
        'epoch_cards_to_ideas',
        'Историческая карточка → Атлас мысли',
        card.epistemicStatus,
        card.epistemicStatus,
        [{ sourceField: 'sourceTitle', sourceUnit: 'источник', targetField: 'sourceCitation', targetUnit: 'ссылка' }],
        { cardId: card?.id }
      );
    } else {
      let ai = nextWorld.labStates['ai-school'] as AiSchoolState;
      const epoch = nextWorld.labStates.epochs;
      const cards = epoch.cards.filter(c => c.year === epoch.selectedYear);
      ai = executeAiSchoolTask(ai, 'epoch_debate', ai.students[0].id, '', {topic:`Источники ${epoch.selectedYear} года`,
        positionA: cards.filter((_,i)=>i%2===0).map(c=>c.title).join('; ') || 'Нет материалов.',
        positionB: cards.filter((_,i)=>i%2===1).map(c=>c.title).join('; ') || 'Нет материалов.',
        sources: cards.map(c => ({id:c.id, verified:c.verificationStatus === 'confirmed_by_source'}))});
      nextWorld.labStates['ai-school'] = ai;
      packet = buildCrossLabPacket(
        'epoch_sources_to_ai',
        'Исторические карточки → Дебаты ИИ',
        cards.length > 0 && cards.every(c => c.verificationStatus === 'confirmed_by_source') ? 'HISTORICAL_FACT' : 'USER_HYPOTHESIS',
        'AI_OUTPUT',
        [{ sourceField: 'cards', sourceUnit: 'источники', targetField: 'debateEvidence', targetUnit: 'аргументы' }],
        { mode: 'epoch_debate', cards: cards.map(c => ({id:c.id, source:c.sourceTitle, status:c.verificationStatus})) }
      );
    }

    attachSourceSnapshot(nextWorld, packet);
    if (packet.targetLab === 'ideas') {
      const atlas = nextWorld.labStates.ideas;
      const selected = atlas.nodes.find(n => n.id === atlas.selectedNodeId);
      if (selected) selected.linkedRef = packet.id;
    }
    if (packet.payloadType === 'physics_measurements_to_ai' && !nextWorld.labStates['ai-school'].paused) nextWorld.labStates['ai-school'].attempts[0].packetId = packet.id;
    nextWorld.crossLinks.push(packet);
    nextWorld.activeLab = packet.targetLab;
    onConfirmTransfer(packet, nextWorld);
  };

  return (
    <div ref={dialog} className="wl-modal-backdrop" role="dialog" aria-modal="true" aria-label="Использовать в другой лаборатории">
      <div className="wl-modal">
        <div className="wl-card-header">
          {problem && <p role="alert">{problem}</p>}
          <h3 style={{ margin: 0 }}>Использовать в другой лаборатории</h3>
          <button className="wl-btn" onClick={onClose} aria-label="Закрыть">
            <X size={15} />
          </button>
        </div>

        {options.length === 0 ? (
          <p>Для этой лаборатории нет настроенных маршрутов переноса.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label>
              <strong>Выберите направление адаптации:</strong>
              <select
                className="wl-select"
                style={{ marginTop: 6 }}
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value as CrossLabPacket['payloadType'])}
              >
                {options.map((opt) => (
                  <option key={opt.payloadType} value={opt.payloadType}>
                    {opt.title}
                  </option>
                ))}
              </select>
            </label>

            {blueprint && (
              <>
                <div className="wl-card" style={{ background: 'var(--bg-subtle)' }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Предпросмотр адаптации</div>
                  <p style={{ margin: '0 0 8px' }}>{blueprint.description}</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span>Источник: <strong>{blueprint.sourceLab}</strong></span>
                    <ArrowRight size={14} />
                    <span>Назначение: <strong>{blueprint.targetLab}</strong></span>
                  </div>
                </div>

                <div className="wl-notice wl-notice-warn">
                  <strong>Предупреждение о трансформации смысла и достоверности:</strong>
                  <div style={{ marginTop: 4 }}>{blueprint.defaultWarning}</div>
                  {blueprint.sourceLab === 'epochs' && (() => {
                    const ep = world.labStates.epochs;
                    const status = (ep.cards.find(c => c.id === ep.selectedCardId) ?? ep.cards[0])?.epistemicStatus;
                    return status && <div><EpistemicBadge status={status} /> → <EpistemicBadge status={blueprint.targetLab === 'city' ? 'SOCIO_ECONOMIC_SIMULATION' : blueprint.targetLab === 'ai-school' ? 'AI_OUTPUT' : status} /></div>;
                  })()}
                </div>
              </>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
              <button className="wl-btn" onClick={onClose}>Отмена</button>
              <button className="wl-btn wl-btn-primary" onClick={handleApply}>
                Выполнить перенос и открыть целевую лабораторию
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
