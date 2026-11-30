import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Eye,
  Footprints,
  History,
  Trash2,
  X,
} from 'lucide-react';
import { CalcadosResultState } from './types';
import {
  clearCalcadosHistory,
  deleteCalcadosHistoryItem,
  loadCalcadosHistory,
} from './calcadosPipeline';
import { MAX_HISTORY_ITEMS } from '../utils/historyStorage';
import { downloadCalcadosSingleImage } from './calcadosZipExporter';
import { detectClothingCategory } from './calcadosPrompts';

interface CalcadosHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCreative: (item: CalcadosResultState) => void;
  onOpenPreview: (url: string, title: string) => void;
}

export const CalcadosHistoryModal: React.FC<CalcadosHistoryModalProps> = ({
  isOpen,
  onClose,
  onSelectCreative,
  onOpenPreview,
}) => {
  const [items, setItems] = useState<CalcadosResultState[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    loadCalcadosHistory()
      .then((loaded) => {
        if (!cancelled) setItems(loaded);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDelete = async (id: string) => {
    await deleteCalcadosHistoryItem(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleClearAll = async () => {
    if (!window.confirm('Apagar todo o histórico do Modo Calçados?')) return;
    await clearCalcadosHistory();
    setItems([]);
  };

  const handleCopyPrompt = (id: string, text: string) => {
    navigator.clipboard.writeText(text || '');
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[86vh] rounded-2xl bg-zinc-950 border border-emerald-700/60 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-emerald-900/60 bg-gradient-to-r from-emerald-950/90 via-zinc-950 to-zinc-950 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/25 border border-emerald-500/40 flex items-center justify-center">
              <History className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-1.5">
                <Footprints className="w-4 h-4 text-emerald-400" />
                Histórico — Modo Calçados
              </h2>
              <p className="text-[11px] text-emerald-300/80">
                Até {MAX_HISTORY_ITEMS} criações salvas neste dispositivo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900/80 border border-rose-500/40 text-[11px] font-bold text-rose-200 transition-all cursor-pointer"
              >
                Limpar Tudo
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {items.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Footprints className="w-10 h-10 text-emerald-700/60 mx-auto" />
              <p className="text-sm font-bold text-zinc-400">
                Nenhum criativo gerado ainda no Modo Calçados.
              </p>
              <p className="text-xs text-zinc-500">
                Suas gerações de botas, tênis, coturnos e calçados aparecerão aqui.
              </p>
            </div>
          ) : (
            items.map((it) => {
              const thumbUrl = it.imageUrl || it.generatedImages?.[0]?.imageUrl || '';
              const clothingInfo = detectClothingCategory(
                it.selectedClothingOption,
                it.customClothingText
              );
              return (
                <div
                  key={it.id}
                  className="p-3 rounded-xl bg-zinc-900/90 border border-emerald-900/50 hover:border-emerald-500/60 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-14 h-20 rounded-lg bg-zinc-950 border border-emerald-800/50 overflow-hidden shrink-0 cursor-pointer relative group"
                      onClick={() => thumbUrl && onOpenPreview(thumbUrl, it.productName)}
                    >
                      {thumbUrl ? (
                        <>
                          <img
                            src={thumbUrl}
                            alt={it.productName}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <Eye className="w-4 h-4 text-white" />
                          </div>
                        </>
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Footprints className="w-5 h-5 text-emerald-700" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xs font-bold text-white truncate max-w-xs">
                          {it.productName || 'Calçado Sem Nome'}
                        </h3>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          {it.influencer} · {it.bodyType === 'plus_size' ? 'Plus' : 'Normal'}
                        </span>
                      </div>
                      <p className="text-[11px] text-emerald-200/90 truncate max-w-sm">
                        {it.headline}
                      </p>
                      <p className="text-[10px] text-zinc-500 truncate max-w-md">
                        {new Date(it.timestamp).toLocaleString('pt-BR')} · Roupa: {clothingInfo.labelPt}
                        {it.materialType ? ` · ${it.materialType}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(it.id, it.klingPrompt || it.videoPrompt)}
                      className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer"
                      title="Copiar prompt Kling"
                    >
                      {copiedId === it.id ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>

                    {thumbUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadCalcadosSingleImage(
                            thumbUrl,
                            it.productName,
                            it.timestamp,
                            it.imageModel
                          )
                        }
                        className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white transition-all cursor-pointer"
                        title="Baixar Imagem"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onSelectCreative(it);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <span>Carregar</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(it.id)}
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
