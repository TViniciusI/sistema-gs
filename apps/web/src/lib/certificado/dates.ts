/** Datas do certificado: etiqueta (labelDate) tem prioridade sobre a do job. */

const DMY = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const ISO = /^(\d{4})-(\d{2})-(\d{2})/;

/** Normaliza para dd/MM/yyyy (mesmo formato do app / adesivo). */
export function formatCertDateBr(raw: string): string {
  const value = String(raw || "").trim();
  if (!value) return "";
  const dmy = DMY.exec(value);
  if (dmy) {
    return `${dmy[1].padStart(2, "0")}/${dmy[2].padStart(2, "0")}/${dmy[3]}`;
  }
  const iso = ISO.exec(value);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const d = new Date(value);
  if (!Number.isNaN(d.getTime())) {
    return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  }
  return value;
}

/**
 * Data que sai no certificado:
 * 1) data do adesivo (`labelDate`) se preenchida
 * 2) `calibrationDate` do job
 * 3) fallback (ex.: createdAt formatado)
 */
export function certificateCalibrationDate(
  jobCalibrationDate: string,
  labelDate: string,
  fallback = "",
): string {
  const fromLabel = formatCertDateBr(labelDate);
  if (fromLabel) return fromLabel;
  const fromJob = formatCertDateBr(jobCalibrationDate);
  if (fromJob) return fromJob;
  return formatCertDateBr(fallback) || fallback.trim();
}

/** Próxima calibração = data + 1 ano (espelha o gate `certNextDate_`). */
export function nextCalibrationDateFrom(raw: string): string {
  const formatted = formatCertDateBr(raw);
  if (!formatted) return "";
  const dmy = DMY.exec(formatted);
  if (!dmy) return "";
  const day = Number(dmy[1]);
  const month = Number(dmy[2]);
  const year = Number(dmy[3]) + 1;
  if (!day || !month || !year) return "";
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}`;
}
