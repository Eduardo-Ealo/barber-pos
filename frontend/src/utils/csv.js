// Excel en español usa ";" como separador de columnas y "," como decimal. Se añade el BOM
// (\uFEFF) para que respete los acentos al abrir el archivo.
const FORMULA_START = /^[=+\-@\t\r]/;

const cell = (value) => {
  if (value === null || value === undefined) return '';

  let text = typeof value === 'number' ? String(value).replace('.', ',') : String(value);

  // Inyección de fórmulas: si un TEXTO empieza con = + - o @, Excel lo ejecuta como fórmula.
  // Un nombre de cliente o de producto escrito por otra persona podría abusar de esto. Los
  // números (incluidos los negativos) no se tocan porque llegan como número, no como texto.
  if (typeof value === 'string' && FORMULA_START.test(text)) text = `'${text}`;

  if (/[";\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
};

/** columns: [{ title, value: (row) => ... }]. */
export const buildCsv = (columns, rows) => {
  const header = columns.map((column) => cell(column.title)).join(';');
  const lines = rows.map((row) => columns.map((column) => cell(column.value(row))).join(';'));
  return `\uFEFF${[header, ...lines].join('\r\n')}`;
};

export const downloadCsv = (filename, columns, rows) => {
  const blob = new Blob([buildCsv(columns, rows)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
};