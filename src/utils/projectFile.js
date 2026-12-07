import { MAX_PROJECT_FILE_BYTES } from '../constants/layout.js';
import { sanitizeFilename } from './format.js';
import { validateProjectData } from './validation.js';

export function exportProjectFile(data) {
  const payload = {
    format: 'olm-layout',
    version: 1,
    ...data,
    exportedAt: new Date().toISOString(),
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(data?.name || 'stage-layout')}.olm.json`;
    a.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export async function readProjectFile(file) {
  if (!file) {
    throw new Error('ファイルが選択されていません');
  }
  if (file.size > MAX_PROJECT_FILE_BYTES) {
    throw new Error('ファイルサイズが上限（25MB）を超えています');
  }
  const text = await file.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('JSONファイルの形式が正しくありません');
  }
  const validated = validateProjectData(parsed);
  if (!validated) {
    throw new Error('ステージ配置図ファイルとして認識できません');
  }
  return validated;
}
