import { Tag, Typography } from 'antd';
import { WEEK_DAYS } from '../../utils/schedule';

const { Text } = Typography;

/** Horario semanal en solo lectura. `schedule` = [{ weekday, startTime, endTime }] (ya ordenado por el servidor). */
export default function ScheduleView({ schedule }) {
  return (
    <div className="flex flex-col gap-2">
      {WEEK_DAYS.map(({ weekday, label }) => {
        const blocks = schedule.filter((block) => block.weekday === weekday);
        return (
          <div key={weekday} className="flex flex-wrap items-center gap-2">
            <Text strong className="w-24 shrink-0">
              {label}
            </Text>
            {blocks.length === 0 ? (
              <Text type="secondary">Día libre</Text>
            ) : (
              blocks.map((block) => (
                <Tag key={`${block.startTime}-${block.endTime}`} className="mr-0">
                  {block.startTime} – {block.endTime}
                </Tag>
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}