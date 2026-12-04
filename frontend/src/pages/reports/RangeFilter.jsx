import { App, DatePicker } from 'antd';
import dayjs from 'dayjs';
import { todayInShop } from '../../utils/dates';
import { MAX_RANGE_DAYS, buildPresets, rangeDays } from '../../utils/ranges';

const { RangePicker } = DatePicker;

/** value / onChange usan { from, to } como texto 'YYYY-MM-DD'. */
export default function RangeFilter({ value, onChange }) {
  const { message } = App.useApp();

  const handleChange = (values) => {
    if (!values || !values[0] || !values[1]) return;

    const from = values[0].format('YYYY-MM-DD');
    const to = values[1].format('YYYY-MM-DD');

    if (rangeDays(from, to) > MAX_RANGE_DAYS) {
      message.warning(`El rango máximo es de ${MAX_RANGE_DAYS} días`);
      return;
    }
    onChange({ from, to });
  };

  return (
    <RangePicker
      allowClear={false}
      format="DD/MM/YYYY"
      value={[dayjs(value.from), dayjs(value.to)]}
      presets={buildPresets()}
      disabledDate={(current, info) => {
        if (current.format('YYYY-MM-DD') > todayInShop()) return true; // no hay ventas futuras
        return info?.from ? Math.abs(current.diff(info.from, 'day')) >= MAX_RANGE_DAYS : false;
      }}
      onChange={handleChange}
    />
  );
}