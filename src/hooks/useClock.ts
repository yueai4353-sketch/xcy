import {useEffect, useMemo, useState} from 'react';

const WEEKDAYS_ZH = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const WEEKDAYS_EN_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface CalendarCell {
  day: number | null;
  isToday: boolean;
}

export function useClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = window.setInterval(tick, 1000 * 15);
    return () => window.clearInterval(id);
  }, []);

  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const date = now.getDate();
  const dayOfWeek = now.getDay();

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const timeText = `${hours}:${minutes}`;
  const dateText = `${month}月${date}日 ${WEEKDAYS_ZH[dayOfWeek]}`;
  const monthTitle = `${year}年${month}月`;
  const todayEnText = `today is ${WEEKDAYS_EN_SHORT[dayOfWeek]}`;

  const calendarCells = useMemo<CalendarCell[]>(() => {
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const totalDays = new Date(year, month, 0).getDate();
    const cells: CalendarCell[] = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({day: null, isToday: false});
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({day: d, isToday: d === date});
    }
    return cells;
  }, [year, month, date]);

  return {
    now,
    year,
    month,
    date,
    timeText,
    dateText,
    monthTitle,
    todayEnText,
    calendarCells,
  };
}
