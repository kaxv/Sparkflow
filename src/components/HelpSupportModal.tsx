'use client';
import { useState } from 'react';
import { BookOpen, CheckCircle2, Code2, Keyboard, LifeBuoy, MessageSquare, X } from 'lucide-react';
import { useWorkspace } from './WorkspaceProvider';

export function HelpSupportModal() {
  const { helpOpen, setHelpOpen, pushToast } = useWorkspace();
  const [tab, setTab] = useState<'overview' | 'shortcuts' | 'ticket'>('overview');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  if (!helpOpen) return null;

  const submitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSent(true);
    pushToast('success', 'Support Ticket Submitted', 'Our engineering team will respond shortly.');
    setTimeout(() => { setSent(false); setSubject(''); setMessage(''); setTab('overview'); setHelpOpen(false); }, 1000);
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) setHelpOpen(false); }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <LifeBuoy className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-bold">Help &amp; Support</h2>
            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> All systems operational
            </span>
          </div>
          <button type="button" onClick={() => setHelpOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex gap-1 border-b border-slate-200 px-5 py-2 dark:border-slate-800">
          {([['overview', 'Resources'], ['shortcuts', 'Keyboard Shortcuts'], ['ticket', 'Submit Ticket']] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${tab === k ? 'bg-indigo-600 text-white' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="p-5">
          {tab === 'overview' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <a href="/apps" onClick={() => setHelpOpen(false)} className="rounded-2xl border border-slate-200 p-3.5 hover:border-indigo-500 dark:border-slate-800">
                <BookOpen className="h-5 w-5 text-indigo-500" />
                <p className="mt-2 text-xs font-bold">Documentation</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Guides for triggers, webhooks, routers &amp; mapping.</p>
              </a>
              <a href="/developers" onClick={() => setHelpOpen(false)} className="rounded-2xl border border-slate-200 p-3.5 hover:border-indigo-500 dark:border-slate-800">
                <Code2 className="h-5 w-5 text-sky-500" />
                <p className="mt-2 text-xs font-bold">API Reference</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Manage tokens, webhooks &amp; rate limits.</p>
              </a>
              <button type="button" onClick={() => setTab('shortcuts')} className="rounded-2xl border border-slate-200 p-3.5 text-left hover:border-indigo-500 dark:border-slate-800">
                <Keyboard className="h-5 w-5 text-amber-500" />
                <p className="mt-2 text-xs font-bold">Keyboard Shortcuts</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Speed up scenario building on desktop.</p>
              </button>
              <button type="button" onClick={() => setTab('ticket')} className="rounded-2xl border border-slate-200 p-3.5 text-left hover:border-indigo-500 dark:border-slate-800">
                <MessageSquare className="h-5 w-5 text-emerald-500" />
                <p className="mt-2 text-xs font-bold">Community &amp; Ticket</p>
                <p className="mt-0.5 text-[11px] text-slate-500">Report a bug or request a new app.</p>
              </button>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-2 text-xs">
              {[
                ['Ctrl / Cmd + K', 'Open global command search'],
                ['Escape', 'Close open popup, modal, or dropdown'],
                ['Drag node', 'Move any module & stretch elastic wires'],
                ['Tap wire (+)', 'Add a module or Unlink connected nodes'],
              ].map(([keys, desc]) => (
                <div key={keys} className="flex items-center justify-between rounded-xl border border-slate-100 px-3 py-2 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">{desc}</span>
                  <kbd className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold dark:bg-slate-800">{keys}</kbd>
                </div>
              ))}
            </div>
          )}

          {tab === 'ticket' && (
            sent ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
                <p className="mt-2 text-sm font-bold">Ticket submitted!</p>
              </div>
            ) : (
              <form onSubmit={submitTicket} className="space-y-3">
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject (e.g., Webhook signature question)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                />
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your question or issue..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                />
                <button type="submit" className="w-full rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white hover:bg-indigo-700">
                  Submit Ticket
                </button>
              </form>
            )
          )}
        </div>
      </div>
    </div>
  );
}
