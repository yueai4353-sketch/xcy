import React, {useMemo, useState} from 'react';
import {Brain, ChevronDown, ChevronLeft, ChevronRight, Heart, Lightbulb, Settings, Sparkles, Star, Trash2, X, Zap} from 'lucide-react';
import {type EmotionalBaseline, type MemoryStats, DEFAULT_BASELINE, calcRetention, clearContactMemories, getMemoryStats, loadCoreMemories, loadEmotionalBaseline, loadEmotionalMemories, loadEpisodicMemories, loadSemanticMemories, loadSelfMemories, removeCoreMemory, removeEmotionalMemory, removeEpisodicMemory, removeSemanticMemory, removeSelfMemory, promoteToCore} from '../../utils/memoryStorage';
import {loadFriendsSync} from '../../utils/archiveStorage';
import {loadPresetOptions} from '../chat/ChatSettingsPage';
import {loadFullPresetById} from '../../utils/presetPromptBuilder';

interface FM { id: string; name: string; avatar: string }
type Layer = 'overview' | 'core' | 'episodic' | 'semantic' | 'emotional' | 'self';
const RL = ['信任', '温暖', '安全', '依赖', '敬佩', '痛感'];
const fD = (ts: number) => { const d = new Date(ts); return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`; };

const Radar: React.FC<{b: EmotionalBaseline}> = ({b}) => {
  const dm = [b.trust, b.warmth, b.safety, b.dependence, b.admiration, b.pain];
  const cx = 80, cy = 80, R = 60;
  const ag = dm.map((_, i) => (Math.PI * 2 * i) / 6 - Math.PI / 2);
  const pt = (r: number) => ag.map(a => `${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`).join(' ');
  const dp = dm.map((v, i) => { const r = (v / 10) * R; return `${cx + r * Math.cos(ag[i])},${cy + r * Math.sin(ag[i])}`; }).join(' ');
  return (
    <svg viewBox="0 0 160 160" className="mx-auto w-full max-w-[200px]">
      <polygon points={pt(R)} fill="none" stroke="#e2e8f0" strokeWidth="1" />
      <polygon points={pt(R * .5)} fill="none" stroke="#e2e8f0" strokeWidth="0.5" />
      {ag.map((a, i) => <line key={i} x1={cx} y1={cy} x2={cx + R * Math.cos(a)} y2={cy + R * Math.sin(a)} stroke="#e2e8f0" strokeWidth="0.5" />)}
      <polygon points={dp} fill="rgba(124,92,191,0.25)" stroke="#7c5cbf" strokeWidth="1.5" />
      {ag.map((a, i) => <text key={i} x={cx + (R + 14) * Math.cos(a)} y={cy + (R + 14) * Math.sin(a)} textAnchor="middle" dominantBaseline="central" className="fill-[#6b7280] text-[9px]">{RL[i]}</text>)}
      {dm.map((v, i) => { const r = (v / 10) * R; return <circle key={i} cx={cx + r * Math.cos(ag[i])} cy={cy + r * Math.sin(ag[i])} r="3" fill="#7c5cbf" />; })}
    </svg>
  );
};

const LM: Array<{key: Layer; label: string; color: string; desc: string; icon: React.ReactNode}> = [
  {key: 'core', label: '核心记忆', color: '#eab308', desc: '永不遗忘的关键时刻', icon: <Star className="h-4 w-4" />},
  {key: 'episodic', label: '情节记忆', color: '#3b82f6', desc: '日常聊天生成的情节摘要', icon: <Brain className="h-4 w-4" />},
  {key: 'semantic', label: '语义记忆', color: '#22c55e', desc: '事实、偏好、仪式、信念', icon: <Lightbulb className="h-4 w-4" />},
  {key: 'emotional', label: '情感记忆', color: '#ec4899', desc: '情绪高峰与情感关联', icon: <Heart className="h-4 w-4" />},
  {key: 'self', label: '自我记忆', color: '#8b5cf6', desc: '成长、反思与关系叙事', icon: <Sparkles className="h-4 w-4" />},
];

const LRow: React.FC<{m: (typeof LM)[0]; n: number; onClick: () => void}> = ({m, n, onClick}) => (
  <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition active:scale-[0.98]">
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{background: `${m.color}18`, color: m.color}}>{m.icon}</div>
    <div className="min-w-0 flex-1"><div className="text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">{m.label}</div><div className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">{m.desc}</div></div>
    <span className="shrink-0 text-[calc(13px*var(--os-font-scale,1))] font-semibold tabular-nums" style={{color: m.color}}>{n}</span>
    <ChevronRight className="h-4 w-4 shrink-0 text-[#c7c7cc]" />
  </button>
);

const Ret: React.FC<{v: number}> = ({v}) => {
  const p = Math.round(v * 100);
  const cl = p > 60 ? '#22c55e' : p > 30 ? '#eab308' : '#ef4444';
  return <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums" style={{background: `${cl}18`, color: cl}}>{p}%</span>;
};

export const MemoryApp: React.FC<{onClose: () => void}> = ({onClose}) => {
  const [cid, setCid] = useState<string | null>(null);
  const [ly, setLy] = useState<Layer>('overview');
  const [cc, setCc] = useState(false);
  const [rk, setRk] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [promptExpanded, setPromptExpanded] = useState(false);
  const rf = () => setRk(k => k + 1);
  const fs = useMemo<FM[]>(() => (loadFriendsSync<FM>() ?? []).map(f => ({id: f.id, name: f.name, avatar: f.avatar})), []);
  const st = useMemo<MemoryStats | null>(() => cid ? getMemoryStats(cid) : null, [cid, rk]); // eslint-disable-line
  const bl = useMemo(() => cid ? loadEmotionalBaseline(cid) : {...DEFAULT_BASELINE, contactId: ''}, [cid, rk]); // eslint-disable-line

  // Memory summarize preset binding (persisted in localStorage)
  const MEM_PRESET_KEY = 'mini-phone-memory-summarize-preset-id';
  const [memPresetId, setMemPresetId] = useState<string>(() => {
    try { return window.localStorage.getItem(MEM_PRESET_KEY) || 'preset-memory-summarize'; } catch { return 'preset-memory-summarize'; }
  });
  const presetList = useMemo(() => loadPresetOptions().presets, [sidebarOpen]);
  const boundPreset = useMemo(() => loadFullPresetById(memPresetId), [memPresetId, sidebarOpen]);
  const handleBindPreset = (id: string) => {
    setMemPresetId(id);
    try { window.localStorage.setItem(MEM_PRESET_KEY, id); } catch {}
  };

  const goBack = () => { if (ly !== 'overview') { setLy('overview'); return; } if (cid) { setCid(null); return; } onClose(); };
  const ti = !cid ? '记忆' : ly === 'overview' ? (fs.find(f => f.id === cid)?.name ?? '记忆海') : LM.find(m => m.key === ly)?.label ?? '';
  const Hdr = () => (
    <header className="flex h-[52px] shrink-0 items-center gap-2 px-4">
      <button type="button" onClick={goBack} className="flex items-center gap-0.5 text-[calc(15px*var(--os-font-scale,1))] font-medium text-[#007aff] active:opacity-60"><ChevronLeft className="h-5 w-5" /><span>{!cid ? '返回' : ly !== 'overview' ? '总览' : '记忆'}</span></button>
      <h1 className="flex-1 text-center text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">{ti}</h1>
      <button type="button" onClick={() => setSidebarOpen(true)} aria-label="记忆设置" className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.06)] transition active:scale-95">
        <Settings className="h-[17px] w-[17px] text-[#6e6e73]" />
      </button>
    </header>
  );

  const sidebar = (
    <div className={`absolute inset-0 z-40 transition-opacity duration-200 ${sidebarOpen ? 'pointer-events-auto bg-black/25 opacity-100 backdrop-blur-[1.5px]' : 'pointer-events-none opacity-0'}`} onClick={() => setSidebarOpen(false)} aria-hidden={!sidebarOpen}>
      <aside onClick={e => e.stopPropagation()} aria-label="记忆设置" className={`flex h-full w-[82%] max-w-[310px] flex-col rounded-r-[26px] bg-[#f4f5f7] shadow-[10px_0_32px_rgba(0,0,0,0.14)] transition-transform duration-250 ease-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex shrink-0 items-center justify-between border-b border-black/[0.05] px-4 pb-3.5 pt-10 sm:pt-12">
          <div className="flex items-center gap-2"><Brain className="h-5 w-5 text-[#7c5cbf]" /><span className="text-[calc(15px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">记忆设置</span></div>
          <button type="button" onClick={() => setSidebarOpen(false)} aria-label="关闭" className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-white text-[#6e6e73] shadow-[0_1px_4px_rgba(0,0,0,0.06)] active:scale-90"><X className="h-4 w-4" /></button>
        </div>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4">
          <div className="overflow-hidden rounded-[16px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
            <div className="border-b border-[#f0f0f2] px-3.5 py-2.5"><span className="text-[calc(12.5px*var(--os-font-scale,1))] text-[#8a8a8f]">记忆总结预设</span></div>
            <div className="px-3.5 py-3">
              <span className="text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">绑定预设</span>
              <select value={memPresetId} onChange={e => handleBindPreset(e.target.value)} className="mt-2 w-full appearance-none rounded-[10px] border border-[#e5e5ea] bg-white px-3 py-2.5 pr-8 text-[calc(14px*var(--os-font-scale,1))] text-[#1c1c1e] focus:border-[#1c1c1e] focus:outline-none" style={{backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%238a8a8f' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 10l5 5 5-5'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center'}}>
                {presetList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              {boundPreset && <div className="mt-2 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">{boundPreset.description || '无描述'}</div>}
            </div>
          </div>
          <div className="mt-3 overflow-hidden rounded-[16px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.025)]">
            <button type="button" onClick={() => setPromptExpanded(v => !v)} className="flex w-full items-center justify-between px-3.5 py-2.5 text-left">
              <span className="text-[calc(12.5px*var(--os-font-scale,1))] font-medium text-[#8a8a8f]">Prompt 预览</span>
              <ChevronDown className={`h-4 w-4 text-[#c7c7cc] transition-transform ${promptExpanded ? 'rotate-180' : ''}`} />
            </button>
            {promptExpanded && boundPreset?.entries && (
              <div className="border-t border-[#f0f0f2] px-3.5 pb-3.5 pt-2">
                {boundPreset.entries.filter(e => e.enabled).map((e, i) => (
                  <div key={e.id || i} className="mb-2.5 last:mb-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[#f2f2f7] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#8a8a8f]">{e.role}</span>
                      <span className="text-[calc(12px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">{e.title}</span>
                      {e.isMarker && <span className="rounded bg-[#7c5cbf18] px-1.5 py-0.5 text-[9px] font-bold text-[#7c5cbf]">Marker</span>}
                    </div>
                    {e.content && !e.isMarker && <pre className="mt-1 max-h-[200px] overflow-y-auto whitespace-pre-wrap rounded-lg bg-[#f8f8fa] p-2.5 text-[calc(11px*var(--os-font-scale,1))] leading-relaxed text-[#3c3c3e]">{e.content}</pre>}
                    {e.isMarker && !e.content && <div className="mt-1 rounded-lg bg-[#f8f8fa] px-2.5 py-1.5 text-[calc(11px*var(--os-font-scale,1))] italic text-[#b0b0b6]">{'[' + e.title + ' — 自动填充]'}</div>}
                  </div>
                ))}
                <div className="mt-2 flex items-center gap-2 border-t border-[#f0f0f2] pt-2">
                  <span className="text-[calc(11px*var(--os-font-scale,1))] text-[#b0b0b6]">{'温度 ' + (boundPreset.temperature ?? 0.3)}</span>
                  <span className="text-[calc(11px*var(--os-font-scale,1))] text-[#b0b0b6]">·</span>
                  <span className="text-[calc(11px*var(--os-font-scale,1))] text-[#b0b0b6]">{'最大 Token ' + (boundPreset.maxTokens ?? 1024)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );

  if (!cid) return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7]"><Hdr />
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10">
        <p className="mb-4 text-[calc(13px*var(--os-font-scale,1))] text-[#8a8a8f]">选择联系人查看记忆海</p>
        <div className="flex flex-col gap-2">
          {fs.length === 0 && <div className="py-16 text-center text-[calc(13px*var(--os-font-scale,1))] text-[#b0b0b6]">暂无联系人</div>}
          {fs.map(f => { const s = getMemoryStats(f.id); return (
            <button key={f.id} type="button" onClick={() => { setCid(f.id); setLy('overview'); }} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.06)] active:scale-[0.98]">
              <img src={f.avatar} alt="" className="h-10 w-10 shrink-0 rounded-full bg-[#e8e8ed] object-cover" />
              <div className="min-w-0 flex-1 text-left"><div className="text-[calc(14.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">{f.name}</div><div className="text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">{s.total} 条记忆</div></div>
              <ChevronRight className="h-4 w-4 text-[#c7c7cc]" />
            </button>); })}
        </div>
      </div>
      {sidebar}
    </div>
  );

  if (ly === 'overview') return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7]"><Hdr />
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10">
        <div className="mb-4 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"><div className="mb-2 text-center text-[calc(12px*var(--os-font-scale,1))] font-semibold text-[#8a8a8f]">情绪底色</div><Radar b={bl} /></div>
        <div className="mb-4 flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"><Zap className="h-4 w-4 text-[#7c5cbf]" /><span className="text-[calc(13.5px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">记忆总量</span><span className="text-[calc(16px*var(--os-font-scale,1))] font-bold tabular-nums text-[#7c5cbf]">{st?.total ?? 0}</span></div>
        <div className="flex flex-col gap-2">{LM.map(lm => <LRow key={lm.key} m={lm} n={st ? (st as unknown as Record<string, number>)[lm.key] ?? 0 : 0} onClick={() => setLy(lm.key)} />)}</div>
        <button type="button" onClick={() => setCc(true)} className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#e04f44] shadow-[0_1px_3px_rgba(0,0,0,0.06)] active:scale-[0.98]"><Trash2 className="h-4 w-4" />清空全部记忆</button>
        {cc && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"><div className="mx-6 w-full max-w-[300px] rounded-2xl bg-white p-5 shadow-xl"><h3 className="text-[calc(16px*var(--os-font-scale,1))] font-semibold text-[#1c1c1e]">清空全部记忆</h3><p className="mt-2 text-[calc(13px*var(--os-font-scale,1))] text-[#6b6d74]">确定清空？此操作不可撤销。</p><div className="mt-4 flex gap-2"><button type="button" onClick={() => setCc(false)} className="flex-1 rounded-xl bg-[#f2f2f7] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">取消</button><button type="button" onClick={() => { clearContactMemories(cid!); setCc(false); rf(); }} className="flex-1 rounded-xl bg-[#e04f44] py-2.5 text-[calc(14px*var(--os-font-scale,1))] font-medium text-white">清空</button></div></div></div>}
      </div>
      {sidebar}
    </div>
  );

  const id = cid!;
  const empty = (t: string) => (<div className="py-16 text-center text-[calc(13px*var(--os-font-scale,1))] text-[#b0b0b6]">{'暂无' + t}</div>);
  const del = (icon: React.ReactNode, mid: string, fn: () => void) => (
    <button type="button" onClick={() => { fn(); rf(); }} className="shrink-0 p-1 text-[#c7c7cc] hover:text-[#e04f44]"><X className="h-3.5 w-3.5" /></button>
  );

  const content = (): React.ReactNode => {
    if (ly === 'core') {
      const it = loadCoreMemories(id); if (!it.length) return empty('核心记忆');
      return it.sort((a, b) => b.createdAt - a.createdAt).map(m => (
        <div key={m.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"><div className="flex items-start gap-2"><Star className="mt-0.5 h-4 w-4 shrink-0 text-[#eab308]" /><div className="min-w-0 flex-1"><p className="text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e]">{m.content}</p>{m.reason && <p className="mt-1 text-[calc(11.5px*var(--os-font-scale,1))] text-[#8a8a8f]">原因：{m.reason}</p>}<div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[calc(11px*var(--os-font-scale,1))] text-[#b0b0b6]">{fD(m.createdAt)}</span><span className="rounded-md bg-[#eab30818] px-1.5 py-0.5 text-[10px] font-bold text-[#eab308]">{'重要性 ' + m.importance}</span></div></div>{del(null, m.id, () => removeCoreMemory(id, m.id))}</div></div>));
    }
    if (ly === 'episodic') {
      const it = loadEpisodicMemories(id).filter(m => !m.archived); if (!it.length) return empty('情节记忆');
      return it.sort((a, b) => b.createdAt - a.createdAt).map(m => (
        <div key={m.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"><div className="flex items-start gap-2"><Brain className="mt-0.5 h-4 w-4 shrink-0 text-[#3b82f6]" /><div className="min-w-0 flex-1"><p className="text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e]">{m.content}</p><div className="mt-2 flex flex-wrap items-center gap-2"><span className="text-[calc(11px*var(--os-font-scale,1))] text-[#b0b0b6]">{m.date}</span><Ret v={calcRetention(m)} />{m.coreWorthy && <span className="rounded-md bg-[#eab30818] px-1.5 py-0.5 text-[10px] font-bold text-[#eab308]">★</span>}</div></div><div className="flex shrink-0 flex-col gap-1">{!m.coreWorthy && <button type="button" onClick={() => { promoteToCore(id, m.id, '手动晋升'); rf(); }} className="p-1 text-[#c7c7cc] hover:text-[#eab308]"><Star className="h-3.5 w-3.5" /></button>}{del(null, m.id, () => removeEpisodicMemory(id, m.id))}</div></div></div>));
    }
    if (ly === 'semantic') {
      const it = loadSemanticMemories(id); if (!it.length) return empty('语义记忆');
      return it.sort((a, b) => b.createdAt - a.createdAt).map(m => (
        <div key={m.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"><div className="flex items-start gap-2"><Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#22c55e]" /><div className="min-w-0 flex-1"><div className="flex items-center gap-2"><span className="rounded-md bg-[#22c55e18] px-1.5 py-0.5 text-[10px] font-bold text-[#22c55e]">{m.type}</span><span className="text-[calc(13px*var(--os-font-scale,1))] font-medium text-[#1c1c1e]">{m.key}</span></div><p className="mt-1 text-[calc(13px*var(--os-font-scale,1))] text-[#3c3c3e]">{m.value}</p></div>{del(null, m.id, () => removeSemanticMemory(id, m.id))}</div></div>));
    }
    if (ly === 'emotional') {
      const it = loadEmotionalMemories(id); if (!it.length) return empty('情感记忆');
      return it.sort((a, b) => b.createdAt - a.createdAt).map(m => (
        <div key={m.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"><div className="flex items-start gap-2"><Heart className="mt-0.5 h-4 w-4 shrink-0 text-[#ec4899]" /><div className="min-w-0 flex-1"><span className="rounded-md bg-[#ec489918] px-1.5 py-0.5 text-[10px] font-bold text-[#ec4899]">{m.type}</span><p className="mt-1 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e]">{m.content}</p><span className="text-[calc(11px*var(--os-font-scale,1))] text-[#b0b0b6]">{fD(m.createdAt)}</span></div>{del(null, m.id, () => removeEmotionalMemory(id, m.id))}</div></div>));
    }
    const si = loadSelfMemories(id); if (!si.length) return empty('自我记忆');
    const stl: Record<string, string> = {narrative: '关系叙事', mood: '心境', growth: '成长', reflection: '反思', preference_change: '偏好变化'};
    return si.sort((a, b) => b.createdAt - a.createdAt).map(m => (
      <div key={m.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"><div className="flex items-start gap-2"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#8b5cf6]" /><div className="min-w-0 flex-1"><span className="rounded-md bg-[#8b5cf618] px-1.5 py-0.5 text-[10px] font-bold text-[#8b5cf6]">{stl[m.type] ?? m.type}</span><p className="mt-1 text-[calc(13.5px*var(--os-font-scale,1))] leading-relaxed text-[#1c1c1e]">{m.content}</p><span className="mt-1 inline-block text-[calc(11px*var(--os-font-scale,1))] text-[#b0b0b6]">{fD(m.createdAt)}</span></div>{del(null, m.id, () => removeSelfMemory(id, m.id))}</div></div>));
  };

  return (
    <div className="animate-os-app-open relative flex h-full w-full flex-col overflow-hidden bg-[#f5f5f7]"><Hdr />
      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 pb-10"><div className="flex flex-col gap-2.5">{content()}</div></div>
      {sidebar}
    </div>
  );
};
