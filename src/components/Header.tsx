import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Sliders, Film, ChevronDown, Check, X, Package, Flame, Gem, Palette, Footprints, History } from 'lucide-react';
import { TokenCostBadge } from './TokenCostBadge';
import { TokenUsageStats } from '../types';
import { AIProfile, AI_PROFILES } from '../config/aiProfiles';
import { AnaMariaTheme } from '../anamaria/types';

interface HeaderProps {
  tokenStats?: TokenUsageStats;
  mode?: 'produtos2' | 'ania' | 'clone' | 'produto' | 'anamaria' | 'calcados';
  onModeChange?: (mode: 'produtos2' | 'ania' | 'clone' | 'produto' | 'anamaria' | 'calcados') => void;
  aiProfile?: AIProfile;
  onAIProfileChange?: (profile: AIProfile) => void;
  anaMariaTheme?: AnaMariaTheme;
  onAnaMariaThemeChange?: (theme: AnaMariaTheme) => void;
  onOpenHistory?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  tokenStats,
  mode = 'produtos2',
  onModeChange,
  aiProfile = 'openai',
  onAIProfileChange: _onAIProfileChange,
  anaMariaTheme = 'ametista',
  onAnaMariaThemeChange,
  onOpenHistory,
}) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [showThemeDropdown, setShowThemeDropdown] = useState(false);
  const themeDropdownRef = useRef<HTMLDivElement>(null);

  const activeAI = AI_PROFILES[aiProfile] || AI_PROFILES.openai;

  // Fechar dropdowns ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
      if (themeDropdownRef.current && !themeDropdownRef.current.contains(event.target as Node)) {
        setShowThemeDropdown(false);
      }
    }
    if (showDropdown || showThemeDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDropdown, showThemeDropdown]);

  return (
    <header className="border-b border-zinc-800 bg-zinc-950/80 backdrop-blur-xl sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 sm:py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 shrink-0">
          <img
            src="https://media.atomicatmedia.net/u/NJqFB4SgSbf00BL6cx9ujHWo0J33/Pictures/XzEmdQ9119157.png"
            alt="Aurora Clonadora de Vídeos"
            className="h-11 sm:h-13 md:h-14 w-auto object-contain drop-shadow-md"
          />
        </div>

        {/* Mode Switcher Segmented Control */}
        {onModeChange && (
          <div className="bg-zinc-900/90 p-1 rounded-xl border border-zinc-700/80 flex flex-wrap items-center gap-1 shadow-inner order-3 lg:order-2">
            <button
              type="button"
              onClick={() => onModeChange('produtos2')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === 'produtos2'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md border border-emerald-400/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-emerald-200" />
              <span>Modo Produtos 2.0</span>
            </button>

            <button
              type="button"
              onClick={() => onModeChange('anamaria')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === 'anamaria'
                  ? 'bg-gradient-to-r from-sky-600 to-blue-700 text-white shadow-md border border-sky-400/50 font-black ring-2 ring-sky-400/30'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>Modo Ana Maria</span>
            </button>

            <button
              type="button"
              onClick={() => onModeChange('calcados')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === 'calcados'
                  ? 'bg-gradient-to-r from-emerald-600 to-green-700 text-white shadow-md border border-emerald-400/50 font-black ring-2 ring-emerald-400/30'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Footprints className="w-3.5 h-3.5 text-emerald-300" />
              <span>Modo Calçados</span>
            </button>

            <button
              type="button"
              onClick={() => onModeChange('ania')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === 'ania'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-200" />
              <span>Modo Ania</span>
            </button>

            <button
              type="button"
              onClick={() => onModeChange('clone')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === 'clone'
                  ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5 text-sky-200" />
              <span>Modo Clonagem</span>
            </button>

            <button
              type="button"
              onClick={() => onModeChange('produto')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === 'produto'
                  ? 'bg-gradient-to-r from-amber-700 to-amber-900 text-white shadow-md border border-amber-600/40'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-amber-300" />
              <span>Modo Produto OLD</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 ml-auto order-2 lg:order-3 relative shrink-0" ref={dropdownRef}>
          {tokenStats && <TokenCostBadge stats={tokenStats} />}

          {onOpenHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700/80 hover:border-sky-400/70 text-xs font-bold text-zinc-200 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
              title="Ver histórico unificado de gerações de todos os modos"
            >
              <History className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Histórico</span>
            </button>
          )}

          {/* Botão de Perfil de IA */}
          <button
            type="button"
            onClick={() => setShowDropdown((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded-lg bg-zinc-900 border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm ${
              showDropdown
                ? 'border-purple-500/80 text-white ring-2 ring-purple-500/20'
                : 'border-zinc-700/80 hover:border-zinc-500 text-zinc-300 hover:text-white'
            }`}
            title="Clique para alternar o Perfil de IA e ver os modelos ativos"
          >
            <Sliders className="w-3.5 h-3.5 text-purple-400" />
            <span className="text-zinc-400 hidden xl:inline">Modelo de IA:</span>
            <span className="text-white font-bold">{activeAI.label}</span>
            <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-200 ${showDropdown ? 'rotate-180 text-purple-300' : ''}`} />
          </button>

          {/* Aba Discreta "TEMA" no Canto Superior Direito (toca para escolher o tema) */}
          {mode === 'anamaria' && onAnaMariaThemeChange && (
            <div className="relative" ref={themeDropdownRef}>
              <button
                type="button"
                onClick={() => setShowThemeDropdown((prev) => !prev)}
                className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                  showThemeDropdown
                    ? 'border-purple-400/70 bg-zinc-900 text-white ring-1 ring-purple-500/30 opacity-100'
                    : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-600 text-zinc-400 hover:text-zinc-200 opacity-85 hover:opacity-100'
                }`}
                title="Escolher Tema de Cores"
              >
                <Palette
                  className={`w-3 h-3 ${
                    anaMariaTheme === 'ametista' ? 'text-[#d4ff59]' : 'text-orange-400'
                  }`}
                />
                <span className="tracking-wider">TEMA</span>
                <ChevronDown
                  className={`w-3 h-3 text-zinc-500 transition-transform duration-200 ${
                    showThemeDropdown ? 'rotate-180 text-zinc-200' : ''
                  }`}
                />
              </button>

              {showThemeDropdown && (
                <div className="absolute right-0 top-full mt-2 w-48 bg-zinc-950/98 backdrop-blur-2xl border border-zinc-700/90 rounded-xl p-1.5 text-zinc-200 shadow-2xl z-50 animate-fade-in space-y-1">
                  <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400 border-b border-zinc-800/80 mb-1">
                    Escolher Tema
                  </div>

                  {/* Opção 1 (Padrão): Tema Ametista */}
                  <button
                    type="button"
                    onClick={() => {
                      onAnaMariaThemeChange('ametista');
                      setShowThemeDropdown(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      anaMariaTheme === 'ametista'
                        ? 'bg-[#211536] text-[#d4ff59] border border-purple-400/50 shadow-sm'
                        : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Gem className="w-3.5 h-3.5 text-purple-400" />
                      <span>Ametista</span>
                    </div>
                    {anaMariaTheme === 'ametista' && (
                      <Check className="w-3.5 h-3.5 text-[#d4ff59] stroke-[3]" />
                    )}
                  </button>

                  {/* Opção 2: Tema Fogo */}
                  <button
                    type="button"
                    onClick={() => {
                      onAnaMariaThemeChange('fogo');
                      setShowThemeDropdown(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      anaMariaTheme === 'fogo'
                        ? 'bg-zinc-800 text-orange-400 border border-orange-500/40 shadow-sm'
                        : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      <span>Fogo</span>
                    </div>
                    {anaMariaTheme === 'fogo' && <Check className="w-3.5 h-3.5 text-orange-400 stroke-[3]" />}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Submenu / Popover dos Modelos Ativos */}
          {showDropdown && (
            <div className="absolute right-0 top-full mt-2 w-80 sm:w-88 bg-zinc-900/98 backdrop-blur-2xl border border-zinc-700 rounded-2xl p-4 text-zinc-200 shadow-2xl z-50 animate-fade-in space-y-3.5">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-bold text-white tracking-wide">Perfil de Inteligência Artificial</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDropdown(false)}
                  className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Perfil de IA ativo (OpenAI) */}
              <div className="bg-zinc-950 p-1 rounded-xl border border-zinc-800 shadow-inner">
                <div className="py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow">
                  <Check className="w-3.5 h-3.5" />
                  <span>OpenAI</span>
                  <span className="text-[9px] bg-purple-900/60 px-1 py-0.5 rounded text-purple-200 uppercase font-mono">Ativo</span>
                </div>
              </div>

              {/* Detalhes dos Modelos Ativos do Perfil Selecionado */}
              <div className="space-y-2.5 bg-zinc-950/80 p-3 rounded-xl border border-zinc-800 text-xs">
                <div>
                  <div className="text-[11px] text-zinc-400 font-semibold mb-0.5">Cérebro:</div>
                  <div className="text-emerald-400 font-mono text-[11px] font-bold">
                    {activeAI.brain.display}
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-800/80">
                  <div className="text-[11px] text-zinc-400 font-semibold mb-0.5">Transcrição:</div>
                  <div className="text-sky-400 font-mono text-[11px] font-bold">
                    {activeAI.transcription.display}
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-800/80">
                  <div className="text-[11px] text-zinc-400 font-semibold mb-0.5">Geração de imagem:</div>
                  <div className="text-pink-400 font-mono text-[11px] font-bold">
                    {activeAI.image.display}
                  </div>
                </div>

                <div className="pt-2 border-t border-zinc-800/80">
                  <div className="text-[11px] text-zinc-400 font-semibold mb-0.5">Auditoria de fidelidade:</div>
                  <div className="text-amber-400 font-mono text-[11px] font-bold">
                    {activeAI.fidelityAudit.display}
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-zinc-400 leading-relaxed px-1">
                A troca de perfil é 100% instantânea e será aplicada na próxima ação (gerar, refazer ou auditar).
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

