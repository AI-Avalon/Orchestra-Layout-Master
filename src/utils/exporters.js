import PptxGenJS from "pptxgenjs";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";

// PowerPoint出力
export const exportToPPTX = async (stageRef, projectName) => {
  const pptx = new PptxGenJS();
  const slide = pptx.addSlide();
  
  // タイトル追加
  slide.addText(projectName, { x: 0.5, y: 0.5, fontSize: 18, bold: true });
  slide.addText(`Created: ${new Date().toLocaleDateString()}`, { x: 0.5, y: 1.0, fontSize: 12, color: "888888" });

  // Canvasを画像化して貼り付け
  const dataURL = stageRef.current.toDataURL({ pixelRatio: 2 });
  slide.addImage({ data: dataURL, x: 1, y: 1.5, w: 8, h: 5 });

  pptx.writeFile({ fileName: `${projectName}.pptx` });
};

// Excel出力（備品リスト）
export const exportToExcel = (elements, projectName) => {
  // 集計
  const summary = elements.reduce((acc, el) => {
    const key = el.name || el.type; // 名前またはタイプで集計
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const data = [
    ["品目", "数量", "備考"],
    ...Object.entries(summary).map(([key, val]) => [key, val, ""])
  ];

  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Equipment List");
  XLSX.writeFile(wb, `${projectName}_list.xlsx`);
};

// PDF出力
export const exportToPDF = (stageRef, projectName) => {
  const pdf = new jsPDF('l', 'mm', 'a4'); // A4横
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  
  const dataURL = stageRef.current.toDataURL({ pixelRatio: 3 });
  pdf.addImage(dataURL, 'PNG', 10, 10, width - 20, (width - 20) * (stageRef.current.height() / stageRef.current.width()));
  pdf.text(projectName, 10, 8);
  pdf.save(`${projectName}.pdf`);
};

// JPEG出力
export const exportToJPEG = (stageRef, projectName) => {
    const uri = stageRef.current.toDataURL({ pixelRatio: 3, mimeType: "image/jpeg", quality: 0.9 });
    const link = document.createElement('a');
    link.download = `${projectName}.jpg`;
    link.href = uri;
    link.click();
};