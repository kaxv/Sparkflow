'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase/client';
import { saveScenario, subscribeModuleDefinitions, subscribeScenarios } from '@/lib/scenarios/firestore';
import type { ModuleDefinition, Scenario, ScenarioNode } from '@/lib/types';

const SIZE = 96;
interface Drag { id: string; startX: number; startY: number; originX: number; originY: number; x: number; y: number; moved: boolean }

export default function WorkflowBuilder() {
  const { id } = useParams<{ id: string }>();
  const [uid, setUid] = useState<string | null>(null);
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [modules, setModules] = useState<ModuleDefinition[]>([]);
  const [picking, setPicking] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [error, setError] = useState('');
  const dragRef = useRef<Drag | null>(null);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  useEffect(() => onAuthStateChanged(getFirebaseAuth(), (u) => setUid(u?.uid ?? null)), []);
  useEffect(() => {
    if (!uid) return;
    const stopScenario = subscribeScenarios(uid, (all) => setScenario(all.find((s) => s.id === id) ?? null), fail);
    const stopModules = subscribeModuleDefinitions((all) => setModules(all.filter((m) => m.status === 'enabled')), fail);
    return () => { stopScenario(); stopModules(); };
  }, [uid, id]);

  if (!scenario) {
    return <main className="p-6">{error || 'Loading scenario. If this stays, sign in on the home page.'} <Link className="underline" href="/">Home</Link></main>;
  }

  const nodes = scenario.nodes.map((n) => (drag?.id === n.id ? { ...n, position: { x: drag.x, y: drag.y } } : n));
  const choices = modules.filter((m) => (nodes.length === 0 ? m.type === 'trigger' : m.type !== 'trigger'));
  const save = (patch: Partial<Scenario>) => saveScenario(id, patch).catch(fail);

  const addNode = (m: ModuleDefinition) => {
    const last = nodes[nodes.length - 1];
    const node: ScenarioNode = {
      id: crypto.randomUUID(), moduleId: m.moduleId, app: m.app, action: m.slug, label: m.name, type: m.type,
      position: last ? { x: last.position.x + 180, y: last.position.y } : { x: 40, y: 120 }, config: {},
    };
    const edges = last
      ? [...scenario.edges, { id: crypto.randomUUID(), sourceNodeId: last.id, targetNodeId: node.id }]
      : scenario.edges;
    save({ nodes: [...scenario.nodes, node], edges });
    setPicking(false);
  };

  const removeNode = (nodeId: string) => save({
    nodes: scenario.nodes.filter((n) => n.id !== nodeId),
    edges: scenario.edges.filter((e) => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId),
  });

  const down = (e: PointerEvent<HTMLDivElement>, n: ScenarioNode) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = n.position;
    dragRef.current = { id: n.id, startX: e.clientX, startY: e.clientY, originX: x, originY: y, x, y, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    dragRef.current = { ...d, moved: true, x: Math.max(0, d.originX + dx), y: Math.max(0, d.originY + dy) };
    setDrag(dragRef.current);
  };
  const up = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDrag(null);
    if (d?.moved) save({ nodes: scenario.nodes.map((n) => (n.id === d.id ? { ...n, position: { x: d.x, y: d.y } } : n)) });
  };

  return (
    <main className="flex h-screen flex-col">
      <header className="flex items-center gap-4 border-b border-slate-200 p-3 dark:border-slate-800">
        <Link className="underline" href="/">Back</Link>
        <h1 className="flex-1 truncate font-semibold">{scenario.name}</h1>
        <button className="rounded-lg bg-indigo-600 px-4 py-2 text-white" onClick={() => setPicking(!picking)}>
          {nodes.length === 0 ? '+ Add trigger module' : '+ Add module'}
        </button>
      </header>
      {error && <p role="alert" className="p-3 text-rose-600">{error}</p>}
      {picking && (
        <div className="flex flex-wrap gap-2 border-b border-slate-200 p-3 dark:border-slate-800">
          {choices.length === 0 && <p>No enabled modules of this type in module_definitions yet.</p>}
          {choices.map((m) => (
            <button key={m.id} className="rounded-lg border px-3 py-2" onClick={() => addNode(m)}>{m.name}</button>
          ))}
        </div>
      )}
      <div className="flex-1 overflow-auto">
        <div className="relative h-[1500px] w-[2400px] bg-[radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:20px_20px]">
          <svg className="pointer-events-none absolute inset-0 h-full w-full">
            {scenario.edges.map((edge) => {
              const a = nodes.find((n) => n.id === edge.sourceNodeId)?.position;
              const b = nodes.find((n) => n.id === edge.targetNodeId)?.position;
              if (!a || !b) return null;
              const x1 = a.x + SIZE, y1 = a.y + SIZE / 2, x2 = b.x, y2 = b.y + SIZE / 2, mid = (x1 + x2) / 2;
              return <path key={edge.id} d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`} fill="none" stroke="#6366f1" strokeWidth={3} />;
            })}
          </svg>
          {nodes.map((n) => (
            <div key={n.id} className="absolute w-24 text-center text-sm" style={{ left: n.position.x, top: n.position.y }}>
              <div
                className="flex h-24 w-24 cursor-grab touch-none select-none items-center justify-center rounded-3xl text-2xl font-semibold text-white"
                style={{ background: modules.find((m) => m.moduleId === n.moduleId)?.color ?? '#475569' }}
                onPointerDown={(e) => down(e, n)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              >
                {n.app.slice(0, 2)}
              </div>
              <p className="truncate">{n.label}</p>
              <button className="text-rose-600" onClick={() => removeNode(n.id)}>Remove</button>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
