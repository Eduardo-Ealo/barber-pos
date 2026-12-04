import { Button } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { downloadCsv } from '../utils/csv';

/** Descarga lo que se está viendo como CSV (abre en Excel). */
export default function ExportCsvButton({ filename, columns, rows, disabled = false }) {
  return (
    <Button
      icon={<DownloadOutlined />}
      disabled={disabled || rows.length === 0}
      onClick={() => downloadCsv(filename, columns, rows)}
    >
      Exportar a Excel (CSV)
    </Button>
  );
}