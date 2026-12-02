import React, { useState } from 'react';
import { Film, Eye, Layers, Image as ImageIcon, ShieldCheck, Sparkles, CheckCircle2 } from 'lucide-react';
import { ProcessingStep } from '../types';
import { getNextLoadingGif } from '../utils/loadingGifQueue';

interface ProgressBarProps {
  currentStep: ProcessingStep;
  progressPercent: number;
  statusMessage: string;
}

const STEPS = [
  { key: 'extracting_frames', label: 'Extraindo quadros', icon: Film },
  { key: 'analyzing_video', label: 'Analisando vídeo', icon: Eye },
  { key: 'splitting_scenes', label: 'Dividindo em cenas', icon: Layers },
  { key: 'generating_images', label: 'Gerando imagens', icon: ImageIcon },
  { key: 'checking_fidelity', label: 'Conferindo fidelidade', icon: ShieldCheck },
  { key: 'writing_prompts', label: 'Escrevendo prompts', icon: Sparkles },
];

export const ProgressBar: React.FC<ProgressBarProps> = ({
  currentStep,
  progressPercent,
  statusMessage,
}) => {
  const [loadingGif] = useState<string>(() => getNextLoadingGif());
  const [gifFailed, setGifFailed] = useState<boolean>(false);
  const [tipIndex] = useState<number>(() => Math.floor(Math.random() * 4));
  const currentStepIndex = STEPS.findIndex((s) => s.key === currentStep);

  const wellnessTips = [
    'Aproveite para beber um copo de água enquanto a IA produz sua cena...',
    'Estique os braços e relaxe os ombros — já estamos renderizando seu vídeo...',
    'Ajustando iluminação, caimento do tecido e fidelidade da peça em alta definição...',
    'Quase lá! Finalizando os detalhes fotográficos da sua criação...',
  ];

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4 animate-fade-in">
      <div
        className="flex flex-col items-center justify-center gap-3 p-4 rounded-2xl border border-slate-700/60"
        style={{ backgroundColor: '#1C293B' }}
      >
        {!gifFailed ? (
          <img
            src={loadingGif}
            alt="Processando..."
            onError={() => setGifFailed(true)}
            style={{ width: '100%', maxWidth: '588px', borderRadius: '16px', objectFit: 'contain' }}
            className="h-auto mx-auto shadow-2xl border border-zinc-700/60"
          />
        ) : (
          <div
            style={{ width: '100%', maxWidth: '588px' }}
            className="mx-auto rounded-2xl border border-emerald-400/35 bg-gradient-to-br from-slate-950 via-[#0d2224] to-slate-900 p-6 sm:p-8 flex flex-col items-center justify-center gap-4 shadow-2xl relative overflow-hidden"
          >
            <div className="absolute -top-10 -left-10 w-36 h-36 rounded-full bg-emerald-500/15 blur-2xl animate-pulse" />
            <div className="absolute -bottom-10 -right-10 w-36 h-36 rounded-full bg-sky-500/15 blur-2xl animate-pulse" />

            <div className="relative w-24 h-24 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-emerald-500/20" />
              <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-emerald-400 border-r-sky-400 animate-spin" />
              <div
                className="absolute inset-3 rounded-full border-2 border-transparent border-b-amber-400 border-l-emerald-300 animate-spin"
                style={{ animationDirection: 'reverse', animationDuration: '2.2s' }}
              />
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-sky-500/25 border border-emerald-400/50 flex items-center justify-center shadow-lg animate-pulse">
                <Sparkles className="w-6 h-6 text-emerald-300" />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>

            <p className="text-xs sm:text-sm font-semibold text-emerald-100/90 text-center max-w-md relative z-10">
              {wellnessTips[tipIndex]}
            </p>
          </div>
        )}
        {statusMessage && (
          <p className="text-xs sm:text-sm font-bold text-sky-300 text-center">
            {statusMessage}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-ping" />
          <h3 className="text-sm font-bold text-white">Processando...</h3>
        </div>
        <span className="text-xs font-mono font-bold text-sky-400">{Math.round(progressPercent)}%</span>
      </div>

      {/* Main Bar */}
      <div className="w-full bg-zinc-950 rounded-full h-2.5 overflow-hidden border border-zinc-800">
        <div
          className="bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-400 h-full transition-all duration-300 rounded-full"
          style={{ width: `${Math.max(5, progressPercent)}%` }}
        />
      </div>

      {/* Step Indicators */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 pt-2">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          const isDone = currentStepIndex > idx || currentStep === 'completed';
          const isCurrent = currentStepIndex === idx;

          return (
            <div
              key={step.key}
              className={`p-2.5 rounded-xl border text-center transition-all ${
                isDone
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : isCurrent
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-300 shadow-md shadow-sky-500/10'
                  : 'bg-zinc-950/60 border-zinc-800/80 text-zinc-500'
              }`}
            >
              <div className="flex justify-center mb-1">
                {isDone ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Icon className={`w-4 h-4 ${isCurrent ? 'animate-pulse text-sky-400' : ''}`} />
                )}
              </div>
              <span className="text-[11px] font-semibold block leading-tight">{step.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
