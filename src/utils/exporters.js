import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";

const A4_W = 1189, A4_H = 841;

// PowerPoint出力
export const exportToPPTX = async (stageRef, projectName, els, bg, bgColor) => {
  const pptx = new PptxGenJS();
  const slide = pptx.addSlide();
  slide.background = { color: bgColor.replace('#', '') };

  if (bg) {
    slide.addImage({ data: bg, x: 0, y: 0, w: 11.69, h: 8.27 });
  }

  const px = 11.69 / A4_W;
  els.forEach(el => {
    try {
      const bw = el.type === 'image' ? 80 : 100, bh = el.type === 'image' ? 80 : 30;
      const w = bw * (el.scaleX || 1) * px, h = bh * (el.scaleY || 1) * px;
      const x = Math.max(0, el.x * px - w / 2), y = Math.max(0, el.y * px - h / 2);
      if (el.type === 'image') {
        slide.addImage({ path: el.src, x, y, w, h, rotate: el.rotation || 0 });
        if (el.label) slide.addText(el.label, { x, y: y + h, w, h: 0.15, fontSize: 9, bold: true, align: 'center', color: (el.labelColor || '000000').replace('#', '') });
      } else {
        slide.addText(el.text || el.label || '', { x, y, w, h, fontSize: el.type === 'text' ? (el.fontSize || 24) * 0.75 : 10, color: (el.color || '000000').replace('#', ''), rotate: el.rotation || 0, align: 'center', valign: 'middle' });
      }
    } catch {}
  });

  pptx.writeFile({ fileName: `${projectName}.pptx` });
};

// Excel出力（備品リスト）
export const exportToExcel = (els, projectName) => {
  const counts = els.reduce((a, e) => {
    const k = e.label || e.text || 'アイテム';
    a[k] = (a[k] || 0) + 1;
    return a;
  }, {});

  const ws = XLSX.utils.json_to_sheet(Object.entries(counts).map(([k, v]) => ({ '品目': k, '数量': v })));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'List');
  XLSX.writeFile(wb, `${projectName}_list.xlsx`);
};

// PDF出力
export const exportToPDF = (stageRef, projectName) => {
  const dataUrl = stageRef.current.toDataURL({ pixelRatio: 2, mimeType: 'image/png', quality: 1 });
  const pdf = new jsPDF('l', 'px', [A4_W, A4_H]);
  pdf.addImage(dataUrl, 'PNG', 0, 0, A4_W, A4_H);
  pdf.save(`${projectName}.pdf`);
};

// JPEG出力
export const exportToJPEG = (stageRef, projectName) => {
  const dataUrl = stageRef.current.toDataURL({ pixelRatio: 2, mimeType: 'image/jpeg', quality: 1 });
  const a = document.createElement('a');
  a.download = `${projectName}.jpg`;
  a.href = dataUrl;
  a.click();
};

// PNG出力（新規追加）
export const exportToPNG = (stageRef, projectName, pixelRatio = 2) => {
  const dataUrl = stageRef.current.toDataURL({ pixelRatio, mimeType: 'image/png' });
  const a = document.createElement('a');
  a.download = `${projectName}.png`;
  a.href = dataUrl;
  a.click();
};
