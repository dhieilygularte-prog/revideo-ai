import { CalcadosResultState } from './types';
import { getCalcadosMasterPromptById } from './calcadosMasterPromptsData';
import {
  buildImageFileName,
  downloadAnaMariaSingleImage,
  ensureHighResAnaMariaBlob,
  formatTimeForFilename,
  getImageModelLabel,
  sanitizeCleanName,
} from '../anamaria/anaMariaZipExporter';

export { sanitizeCleanName, formatTimeForFilename, getImageModelLabel };

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function getCalcadosMasterPromptFileName(result: CalcadosResultState): string {
  const cleanName = sanitizeCleanName(result.productName);
  const timeStr = formatTimeForFilename(result.timestamp);
  const master = getCalcadosMasterPromptById(result.selectedMasterId);
  const masterCleanName = master.shortName
    .replace(/^\d+[\.\s-]*/, '')
    .replace(/\s*\(.*?\)/g, '')
    .trim();
  return `${masterCleanName} - ${cleanName} ${timeStr}.txt`;
}

export async function downloadCalcadosSingleImage(
  imageUrl: string,
  productName: string,
  timestamp?: number,
  imageModel?: string
) {
  return downloadAnaMariaSingleImage(imageUrl, productName, timestamp, imageModel, false);
}

export async function exportCalcadosZip(
  result: CalcadosResultState,
  activeBuyCta?: string
): Promise<void> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();

  const cleanName = sanitizeCleanName(result.productName);
  const timeStr = formatTimeForFilename(result.timestamp);
  const modelLabel = getImageModelLabel(result.imageModel);

  const imagesToExport =
    result.generatedImages && result.generatedImages.length > 0
      ? result.generatedImages
      : [
          {
            id: result.id,
            imageUrl: result.imageUrl,
            imageModel: result.imageModel,
            colorGroupIndex: result.activeColorGroupIndex || 0,
            colorName: 'Cor Principal',
            timestamp: result.timestamp,
          },
        ];

  const usedFileNames = new Set<string>();
  for (let i = 0; i < imagesToExport.length; i++) {
    const imgItem = imagesToExport[i];
    const itemNamePrefix =
      imagesToExport.length > 1
        ? `${cleanName} - Cor ${imgItem.colorGroupIndex + 1}`
        : result.productName;
    try {
      const imgBlob = await ensureHighResAnaMariaBlob(imgItem.imageUrl, 1080, 1920);
      const ext = imgBlob.type === 'image/png' ? 'png' : 'jpg';
      let imageFileName = buildImageFileName(
        itemNamePrefix,
        imgItem.timestamp || result.timestamp,
        imgItem.imageModel || result.imageModel,
        ext
      );
      if (usedFileNames.has(imageFileName)) {
        imageFileName = imageFileName.replace(new RegExp(`\\.${ext}$`, 'i'), ` (${i + 1}).${ext}`);
      }
      usedFileNames.add(imageFileName);
      zip.file(imageFileName, await imgBlob.arrayBuffer());
    } catch (err) {
      console.warn(`Falha ao adicionar imagem ${i + 1} no zip:`, err);
    }
  }

  const distinctHeadlines =
    result.headlines && result.headlines.length > 1
      ? result.headlines
      : [result.headline];
  const headlinesBlock =
    distinctHeadlines.length > 1
      ? distinctHeadlines.map((h, idx) => `${idx + 1}. ${h}`).join('\n')
      : result.headline;

  const ctaLine = activeBuyCta || result.selectedCta || 'COMPRE AQUI • AGORA';
  const extraParts: string[] = [`CTA DO BOTÃO DE COMPRA:\n${ctaLine}`];
  if (result.productCode?.trim()) {
    extraParts.push(`CÓDIGO DO PRODUTO:\n${result.productCode.trim()}`);
  }
  if (result.productVideoUrl?.trim()) {
    extraParts.push(`LINK DO VÍDEO DO PRODUTO:\n${result.productVideoUrl.trim()}`);
  }

  const hashtagsAndHeadlineContent = `HEADLINE${distinctHeadlines.length > 1 ? 'S' : ''}:
${headlinesBlock}

HASHTAGS:
${result.hashtags}

${extraParts.join('\n\n')}
`;
  zip.file(`Hastags e Headline - ${cleanName} ${timeStr}.txt`, hashtagsAndHeadlineContent);

  const cleanVideoPrompt = (result.klingPrompt || result.videoPrompt || '').trim();
  const videoPromptFileName = getCalcadosMasterPromptFileName(result);
  zip.file(videoPromptFileName, cleanVideoPrompt);

  if (result.conciseVideoPrompt && result.conciseVideoPrompt.trim() !== cleanVideoPrompt) {
    const conciseFileName = videoPromptFileName.replace(/\.txt$/i, ' - Prompt Enxuto.txt');
    zip.file(conciseFileName, result.conciseVideoPrompt.trim());
  }

  const zipFileName = `${cleanName} ${timeStr}${modelLabel ? ` ${modelLabel}` : ''}.zip`;
  const zipBlob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  downloadBlob(zipBlob, zipFileName);
}
