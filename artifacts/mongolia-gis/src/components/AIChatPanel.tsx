import { useState, useRef, useEffect } from 'react';
import type { ChatMessage } from '../types';
import { EXAMPLE_COMMANDS } from '../services/aiCommandParser';
import { cn } from '../lib/utils';

interface AIChatPanelProps {
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
}

export function AIChatPanel({ messages, onSendMessage }: AIChatPanelProps) {
  const [input, setInput] = useState('');
  const [minimized, setMinimized] = useState(false);
  const [showExamples, setShowExamples] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    const text = input.trim();
    if (!text) return;
    onSendMessage(text);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleExample = (cmd: string) => {
    setInput(cmd);
    setShowExamples(false);
    inputRef.current?.focus();
  };

  return (
    <div className={cn(
      'absolute bottom-6 right-4 z-20 w-80 gis-panel rounded-2xl flex flex-col transition-all duration-300',
      minimized ? 'h-12' : 'h-96',
    )}>
      <div
        className="flex items-center justify-between px-4 py-3 cursor-pointer border-b border-white/5 flex-shrink-0"
        onClick={() => setMinimized(!minimized)}
      >
        <div className="flex items-center gap-2">
          <div className="relative">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center">
              <span className="text-white text-xs font-bold">AI</span>
            </div>
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          </div>
          <div>
            <div className="text-xs font-bold text-cyan-300 tracking-wide">AI Туслагч</div>
            <div className="text-[10px] text-slate-500">GIS команд удирдлага</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); setShowExamples(!showExamples); }}
            className="text-slate-500 hover:text-cyan-400 transition-colors text-xs px-1.5 py-0.5 rounded border border-white/10 hover:border-cyan-500/40"
            title="Командын жишээнүүд"
          >
            ?
          </button>
          <span className="text-slate-500 text-xs">{minimized ? '▲' : '▼'}</span>
        </div>
      </div>

      {!minimized && (
        <>
          {showExamples && (
            <div className="px-3 py-2 border-b border-white/5 bg-black/20 flex-shrink-0">
              <div className="text-[10px] text-slate-500 mb-1.5 uppercase tracking-wider">Командын жишээнүүд</div>
              <div className="flex flex-wrap gap-1">
                {EXAMPLE_COMMANDS.slice(0, 6).map(cmd => (
                  <button
                    key={cmd}
                    onClick={() => handleExample(cmd)}
                    className="text-[10px] px-2 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 hover:bg-cyan-500/20 border border-cyan-500/20 transition-all"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3 space-y-3 scrollbar-thin min-h-0">
            {messages.map(msg => (
              <div key={msg.id} className={cn('flex gap-2', msg.role === 'user' ? 'flex-row-reverse' : 'flex-row')}>
                <div className={cn(
                  'w-6 h-6 rounded-full flex-shrink-0 flex items-center justify-center text-xs',
                  msg.role === 'user'
                    ? 'bg-violet-600/60 text-violet-200'
                    : 'bg-gradient-to-br from-cyan-600 to-blue-700 text-white',
                )}>
                  {msg.role === 'user' ? '◯' : 'AI'}
                </div>
                <div className={cn(
                  'max-w-[80%] px-3 py-2 rounded-xl text-xs leading-relaxed whitespace-pre-wrap break-words',
                  msg.role === 'user'
                    ? 'bg-violet-600/20 text-slate-200 rounded-tr-sm border border-violet-500/20'
                    : 'bg-white/5 text-slate-300 rounded-tl-sm border border-white/10',
                )}>
                  {msg.content}
                </div>
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          <div className="p-3 border-t border-white/5 flex-shrink-0">
            <div className="flex gap-2 items-center">
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Монголоор команд өгнө үү..."
                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-600 focus:outline-none focus:border-cyan-500/50 focus:bg-white/8 transition-all"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim()}
                className={cn(
                  'w-8 h-8 rounded-xl flex items-center justify-center transition-all flex-shrink-0',
                  input.trim()
                    ? 'bg-cyan-500 hover:bg-cyan-400 text-white shadow-lg shadow-cyan-500/30'
                    : 'bg-white/5 text-slate-600 cursor-not-allowed',
                )}
                aria-label="Send"
              >
                ▶
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
