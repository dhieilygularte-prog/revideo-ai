import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  History,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  MODE_HISTORY_META,
  UnifiedAppMode,
  UnifiedHistoryEntry,
  clearUnifiedHistory,
  deleteUnifiedHistoryEntry,
  loadAllModesHistory,
} from '../utils/unifiedHistory';
import { AnaMariaResultState } from '../anamaria/types';
import { CalcadosResultState } from '../calcados/types';
import { HistoryCreativeItem } from '../utils/historyStorage';
import {
  downloadAnaMariaSingleImage,
  exportAnaMariaZip,
} from '../anamaria/anaMariaZipExporter';
import {
  downloadCalcadosSingleImage,
  exportCalcadosZip,
} from '../calcados/calcadosZipExporter';
import { exportProdutos2Zip } from '../produtos2/produtos2ZipExporter';

interface UnifiedHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEntry: (entry: UnifiedHistoryEntry) => void;
  onOpenPreview: (url: string, title: string) => void;
}

const MODE_ORDER: Array<UnifiedAppMode | 'all'> = [
  'all',
  'anamaria',
  'calcados',
  'produtos2',
  'ania',
  'clone',
  'produto',
];

function triggerDirectImageDownload(url: string, filenameBase: string) {
  const cleanName = (filenameBase || 'criativo')
    .replace(/[/\\?%*:|"<>]/g, '')
    .trim()
    .slice(0, 50);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${cleanName || 'criativo'}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export const UnifiedHistoryModal: React.FC<UnifiedHistoryModalProps> = ({
  isOpen,
  onClose,
  onSelectEntry,
  onOpenPreview,
}) => {
  const [entries, setEntries] = useState<UnifiedHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [modeFilter, setModeFilter] = useState<UnifiedAppMode | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);
  const [exportingZipUid, setExportingZipUid] = useState<string | null>(null);

  const refresh = async () => {
    setIsLoading(true);
    try {
      const list = await loadAllModesHistory();
      setEntries(list);
    } catch (err) {
      console.warn('Erro ao carregar histórico unificado:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setModeFilter('all');
    setSearchQuery('');
    refresh();
  }, [isOpen]);

  const countsByMode = useMemo(() => {
    const counts: Record<UnifiedAppMode | 'all', number> = {
      all: entries.length,
      anamaria: 0,
      calcados: 0,
      produtos2: 0,
      ania: 0,
      clone: 0,
      produto: 0,
    };
    for (const e of entries) {
      counts[e.mode] += 1;
    }
    return counts;
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      if (!q) return true;
      const modeLabel = MODE_HISTORY_META[item.mode].label.toLowerCase();
      return (
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.detailsLine.toLowerCase().includes(q) ||
        modeLabel.includes(q)
      );
    });
  }, [entries, modeFilter, searchQuery]);

  if (!isOpen) return null;

  const handleCopyPrompt = (uid: string, text: string) => {
    navigator.clipboard.writeText(text || '');
    setCopiedUid(uid);
    setTimeout(() => setCopiedUid(null), 1600);
  };

  const handleDownloadEntry = async (entry: UnifiedHistoryEntry) => {
    if (!entry.thumbnailUrl) return;
    if (entry.mode === 'anamaria') {
      const it = entry.rawPayload as AnaMariaResultState;
      await downloadAnaMariaSingleImage(
        entry.thumbnailUrl,
        it.productName,
        it.timestamp,
        it.imageModel,
        Boolean(it.use2K)
      );
      return;
    }
    if (entry.mode === 'calcados') {
      const it = entry.rawPayload as CalcadosResultState;
      await downloadCalcadosSingleImage(
        entry.thumbnailUrl,
        it.productName,
        it.timestamp,
        it.imageModel
      );
      return;
    }
    triggerDirectImageDownload(entry.thumbnailUrl, entry.title);
  };

  const handleDownloadZip = async (entry: UnifiedHistoryEntry) => {
    setExportingZipUid(entry.uid);
    try {
      if (entry.mode === 'anamaria') {
        await exportAnaMariaZip(entry.rawPayload as AnaMariaResultState);
      } else if (entry.mode === 'calcados') {
        await exportCalcadosZip(entry.rawPayload as CalcadosResultState);
      } else if (entry.mode === 'produtos2') {
        const it = entry.rawPayload as HistoryCreativeItem;
        await exportProdutos2Zip(it.result);
      }
    } catch (err) {
      console.error('Erro ao baixar ZIP do histórico:', err);
      alert('Não foi possível exportar o ZIP deste item.');
    } finally {
      setExportingZipUid(null);
    }
  };

  const handleDelete = async (entry: UnifiedHistoryEntry) => {
    await deleteUnifiedHistoryEntry(entry);
    setEntries((prev) => prev.filter((it) => it.uid !== entry.uid));
  };

  const handleClear = async () => {
    const scopeLabel =
      modeFilter === 'all'
        ? 'TODOS os modos do aplicativo'
        : `o modo ${MODE_HISTORY_META[modeFilter].label}`;
    if (!window.confirm(`Tem certeza que deseja apagar o histórico de ${scopeLabel}?`)) {
      return;
    }
    await clearUnifiedHistory(modeFilter);
    setEntries((prev) =>
      modeFilter === 'all' ? [] : prev.filter((item) => item.mode !== modeFilter)
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 animate-fade-in">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-extrabold text-white">
                  Histórico de Gerações — Todos os Modos
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-500/15 border border-sky-400/35 text-sky-300">
                  {entries.length} {entries.length === 1 ? 'geração' : 'gerações'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                Ana Maria, Calçados, Produtos 2.0, Ania, Clonagem e Produto OLD em um só lugar
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {filteredEntries.length > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/35 text-[11px] font-bold text-rose-200 transition-all cursor-pointer"
              >
                {modeFilter === 'all'
                  ? 'Limpar Tudo'
                  : `Limpar ${MODE_HISTORY_META[modeFilter].shortLabel}`}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all cursor-pointer"
              title="Fechar histórico"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Barra de Filtros por Modo + Busca */}
        <div className="p-3 sm:px-5 border-b border-zinc-800/80 bg-zinc-900/50 space-y-2.5">
          <div className="flex flex-wrap gap-1.5">
            {MODE_ORDER.map((m) => {
              const isAll = m === 'all';
              const label = isAll ? 'Todos os Modos' : MODE_HISTORY_META[m].shortLabel;
              const isActive = modeFilter === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(m)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-sky-600 border-sky-400 text-white shadow'
                      : 'bg-zinc-950/80 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-600'
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isActive ? 'bg-black/30 text-white' : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {countsByMode[m]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome do produto, headline, modo ou detalhe..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-950/90 border border-zinc-800 focus:border-sky-500 text-xs text-white placeholder-zinc-500 outline-none"
            />
          </div>
        </div>

        {/* Lista de Gerações */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-zinc-400">
              Carregando histórico de todos os modos...
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <Sparkles className="w-9 h-9 text-zinc-700 mx-auto" />
              <p className="text-sm font-bold text-zinc-400">
                Nenhuma geração encontrada neste filtro.
              </p>
              <p className="text-xs text-zinc-500">
                Todas as criações feitas em qualquer modo do aplicativo aparecerão aqui.
              </p>
            </div>
          ) : (
            filteredEntries.map((entry) => {
              const meta = MODE_HISTORY_META[entry.mode];
              const canZip =
                entry.mode === 'anamaria' ||
                entry.mode === 'calcados' ||
                entry.mode === 'produtos2';
              return (
                <div
                  key={entry.uid}
                  className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 hover:border-sky-500/45 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      onClick={() =>
                        entry.thumbnailUrl && onOpenPreview(entry.thumbnailUrl, entry.title)
                      }
                      className="w-14 h-20 rounded-lg bg-zinc-950 border border-zinc-800 overflow-hidden shrink-0 cursor-pointer relative group"
                    >
                      {entry.thumbnailUrl ? (
                        <>
                          <img
                            src={entry.thumbnailUrl}
                            alt={entry.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Eye className="w-4 h-4 text-white" />
                          </div>
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <History className="w-4 h-4 text-zinc-700" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black border ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                        <h3 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs sm:max-w-md">
                          {entry.title}
                        </h3>
                      </div>

                      {entry.subtitle && (
                        <p className="text-[11px] text-zinc-300 truncate max-w-sm sm:max-w-lg">
                          {entry.subtitle}
                        </p>
                      )}

                      <p className="text-[10px] text-zinc-500 truncate max-w-md">
                        {entry.timestamp
                          ? new Date(entry.timestamp).toLocaleString('pt-BR')
                          : 'Data indisponível'}{' '}
                        · {entry.detailsLine}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0 flex-wrap">
                    {entry.copyPromptText && (
                      <button
                        type="button"
                        onClick={() => handleCopyPrompt(entry.uid, entry.copyPromptText)}
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer"
                        title="Copiar prompt"
                      >
                        {copiedUid === entry.uid ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    {entry.thumbnailUrl && (
                      <button
                        type="button"
                        onClick={() => handleDownloadEntry(entry)}
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer"
                        title="Baixar imagem"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}

                    {canZip && (
                      <button
                        type="button"
                        disabled={exportingZipUid === entry.uid}
                        onClick={() => handleDownloadZip(entry)}
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer disabled:opacity-50"
                        title="Baixar pacote (.ZIP)"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSelectEntry(entry);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <span>Abrir</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(entry)}
                      className="p-2 rounded-lg bg-zinc-800 hover:bg-rose-900/60 text-zinc-400 hover:text-rose-300 transition-all cursor-pointer"
                      title="Apagar do histórico"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
