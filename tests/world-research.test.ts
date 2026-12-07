import { describe, it, expect, vi } from 'vitest';
import { createNewWorld, createStarterWorkspace } from '../src/examples/starterContent';
import { advanceCity, advanceWorld, captureWorld, compareParameter, restoreWorld } from '../src/simulation/worldControls';
import { executeCrossScenario } from '../src/examples/crossScenarios';
import { runSymbolicStudentAttempt } from '../src/ai/studentEngine';
import { computeStationaryDistribution, stepCellularAutomaton } from '../src/modules/patterns/patternsModel';
import { evaluateExpression } from '../src/simulation/expressionEngine';
import { importEpochCardsFromCsv } from '../src/modules/epochs/epochsModel';
import { checkedWorkspace, validateWorldDTO } from '../src/core-model/validators';
import { exportWorldToArchiveBytes, importWorldFromArchiveBytes } from '../src/persistence/worldlabArchive';
import { saveWorkspaceToStorage } from '../src/persistence/sqliteStorage';

describe('Воспроизводимость исследований', () => {
  it('восстанавливает старт, состояние генератора и старый частичный снимок', () => {
    const w = createNewWorld('Опыт', '', 2026);
    const after = advanceWorld(w), snap = captureWorld(after, 'М1');
    expect(restoreWorld(after, w.branches[0].snapshots[0]).labStates).toEqual(w.labStates);
    expect(advanceWorld(restoreWorld(w,snap)).labStates).toEqual(advanceWorld(after).labStates);
    expect(advanceCity(w.labStates.city, w.seed, 2)).toEqual(advanceWorld(after).labStates.city);
    expect(restoreWorld(after, {...snap, state:w.labStates.city}).labStates.city.month).toBe(0);
  });
  it('сравнивает альтернативный тариф от одной точки и сохраняет исходный мир', () => {
    const w = createNewWorld('Опыт');
    const result = compareParameter(w,145);
    expect(w.branches).toHaveLength(1);
    expect(result.world.branches).toHaveLength(3);
    expect(result.world.labStates.city.month).toBe(6);
    expect(result.world.branches[1].createdFromSnapshotId).toBe(result.world.branches[2].createdFromSnapshotId);
    expect(validateWorldDTO(result.world).errors).toEqual([]);
  });
  it('сохраняет средства и исключает отрицательные платежи после исчерпания резерва', () => {
    const w = createNewWorld('Опыт');
    let city = w.labStates.city;
    for(let i=0;i<120;i++) {
      city=advanceCity(city,w.seed,1);
      expect(city.lastLedger.totalUtilityPaid).toBeGreaterThanOrEqual(0);
      expect(city.lastLedger.totalConsumptionSpent).toBeGreaterThanOrEqual(0);
      expect(Math.abs(city.lastLedger.netBalanceCheck)).toBeLessThan(0.01);
    }
  });
  it('передаёт в школу численные результаты того же опыта и обе серии сопротивлений', () => {
    const w = createNewWorld('Опыт');
    const a=executeCrossScenario(w,'scenario-a');
    const observation=a.updatedWorld.labStates['ai-school'].attempts[0];
    const pkt=a.packets[0];
    expect(observation.packetId).toBe(pkt.id);
    expect(observation.trace.at(-1)?.observation).toContain((Number(pkt.data.hikedCollectionRate)*100).toFixed(1)+'%');
    expect(pkt.data.pairedDifferencesPp).toHaveLength(6);
    const b=executeCrossScenario(w,'scenario-b');
    expect(b.packets).toHaveLength(2);
    const branch = b.updatedWorld.branches.find(item => item.id === b.updatedWorld.activeBranchId)!;
    const measuredResistors = b.packets.map(packet => {
      const snapshot = branch.snapshots.find(item => item.id === packet.sourceSnapshotId)!;
      return restoreWorld(b.updatedWorld, snapshot).labStates.physics.circuits.r1Ohm;
    });
    expect(measuredResistors).toEqual([10, 20]);
    expect(b.updatedWorld.labStates['ai-school'].attempts.slice(0,2).map(att=>att.predictedFormula)).toEqual(['I = U / 20','I = U / 10']);
    const e=executeCrossScenario(w,'scenario-e').updatedWorld;
    expect(e.labStates.patterns.bayes.evidenceHistory.length).toBe(w.labStates.patterns.bayes.evidenceHistory.length+1);
  });
  it('отклоняет неопределённую формулу и ложные выводы по измерениям', () => {
    const labs=createNewWorld('Опыт').labStates;
    const ca=labs.patterns.cellular;
    expect(()=>stepCellularAutomaton({...ca,useCustomFormula:true,customFilterFormula:'0/0'})).toThrow();
    expect(evaluateExpression('-2^2',{})).toBe(-4);
    expect(evaluateExpression('2^-2',{})).toBe(0.25);
    expect(computeStationaryDistribution([[0,1,0],[0.5,0,0.5],[0,1,0]])).toEqual([0.25,0.5,0.25]);
    for(const measurements of [[{u:0,i:0},{u:0,i:0}],[{u:1,i:2},{u:2,i:3},{u:3,i:4}]]) {
      expect(runSymbolicStudentAttempt(labs['ai-school'].students[0],'ohms_law',{measurements},'Проверь пропорциональность').result.passed).toBe(false);
    }
  });
  it('читает кавычки CSV, отделяет библиографию от проверки автором', () => {
    const [card]=importEpochCardsFromCsv('year,title,source\n2000,"A,B",Library');
    expect([card.title,card.sourceTitle,card.verificationStatus]).toEqual(['A,B','Library','unverified']);
    expect(()=>importEpochCardsFromCsv('year,title\n,Событие')).toThrow();
  });
  it('сохраняет вложение после повторного открытия, снимает сетевое согласие', () => {
    const w=createNewWorld('Опыт');
    w.labStates['ai-school'].llmConfig.consentGranted=true;
    const bytes=new Uint8Array([0,62,255]);
    const imported=importWorldFromArchiveBytes(exportWorldToArchiveBytes(w,{'assets/note.txt':bytes}));
    expect(imported.world.labStates['ai-school'].llmConfig.consentGranted).toBe(false);
    expect(importWorldFromArchiveBytes(exportWorldToArchiveBytes(imported.world)).assets['assets/note.txt']).toEqual(bytes);
  });
  it('отклоняет структурно повреждённое состояние до открытия библиотеки', () => {
    const ws=createStarterWorkspace();
    expect(()=>checkedWorkspace({...ws, activeWorldId:'missing'})).toThrow();
    expect(validateWorldDTO({...ws.worlds[0],branches:[]}).valid).toBe(false);
    expect(validateWorldDTO({...ws.worlds[0],labStates:{}}).valid).toBe(false);
  });
  it('пишет в SQLite при недоступном localStorage', async () => {
    const saveWorkspace=vi.fn(async()=>({ok:true}));
    vi.stubGlobal('window',{worldlabDesktop:{isElectron:true,saveWorkspace}});
    vi.stubGlobal('localStorage',{setItem:()=>{throw new Error('quota');}});
    try {await saveWorkspaceToStorage(createStarterWorkspace());expect(saveWorkspace).toHaveBeenCalledOnce();}
    finally {vi.unstubAllGlobals();}
  });
});
