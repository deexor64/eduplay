import * as XLSX from "xlsx";

/** Keep formatted index numbers and reject obsolete credential columns before upload. */
export default async function parseExcel(file: File): Promise<Record<string, string>[]> {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(sheet, { raw: false });
  if (rows.some((row) => Object.keys(row).some((key) => /password/i.test(key)))) {
    throw new Error("Remove password columns");
  }
  return rows;
}
