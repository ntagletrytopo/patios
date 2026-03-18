import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Colors from "@/constants/colors";

const DAYS_OF_WEEK = ["Lu", "Ma", "Mi", "Ju", "Vi", "Sa", "Do"];
const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function parseDate(str: string): Date | null {
  if (!str) return null;
  const d = new Date(str + "T12:00:00");
  return isNaN(d.getTime()) ? null : d;
}

function toDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

interface Props {
  visible: boolean;
  value: string;
  onConfirm: (date: string) => void;
  onCancel: () => void;
  minimumDate?: Date;
}

export function DatePickerModal({ visible, value, onConfirm, onCancel, minimumDate }: Props) {
  const C = Colors.light;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const minDate = minimumDate ?? today;

  const selectedDate = parseDate(value);

  const initialMonth = selectedDate
    ? new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1)
    : new Date(today.getFullYear(), today.getMonth(), 1);

  const [viewMonth, setViewMonth] = useState(initialMonth);
  const [pending, setPending] = useState<string>(value ?? "");

  React.useEffect(() => {
    if (visible) {
      const d = parseDate(value);
      const base = d ?? today;
      setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
      setPending(value ?? "");
    }
  }, [visible]);

  const prevMonth = () => {
    setViewMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setViewMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const canGoPrev = () => {
    const prevM = new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1);
    const thisMonthMin = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
    return prevM >= thisMonthMin;
  };

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

  const buildCalendar = () => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const daysInMonth = getDaysInMonth(year, month);
    const firstDayOfMonth = new Date(year, month, 1).getDay();
    const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;

    const cells: (number | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  };

  const cells = buildCalendar();
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  const pendingDate = parseDate(pending);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.overlay} onPress={onCancel}>
        <Pressable style={[styles.sheet, { backgroundColor: "#FFFFFF" }]} onPress={e => e.stopPropagation()}>

          {/* Header */}
          <View style={[styles.header, { borderBottomColor: C.border }]}>
            <Text style={[styles.headerTitle, { color: C.text }]}>Fecha Planificada</Text>
          </View>

          {/* Month navigator */}
          <View style={styles.monthNav}>
            <TouchableOpacity
              onPress={prevMonth}
              disabled={!canGoPrev()}
              style={[styles.navBtn, { opacity: canGoPrev() ? 1 : 0.25 }]}
            >
              <Ionicons name="chevron-back" size={22} color={C.navy} />
            </TouchableOpacity>
            <Text style={[styles.monthLabel, { color: C.text }]}>
              {MONTHS[month]} {year}
            </Text>
            <TouchableOpacity onPress={nextMonth} style={styles.navBtn}>
              <Ionicons name="chevron-forward" size={22} color={C.navy} />
            </TouchableOpacity>
          </View>

          {/* Day-of-week headers */}
          <View style={styles.weekRow}>
            {DAYS_OF_WEEK.map(d => (
              <Text key={d} style={[styles.weekDayLabel, { color: C.textMuted }]}>{d}</Text>
            ))}
          </View>

          {/* Day grid */}
          <View style={styles.grid}>
            {cells.map((day, idx) => {
              if (!day) return <View key={`e-${idx}`} style={styles.dayCell} />;

              const cellDate = new Date(year, month, day);
              cellDate.setHours(0, 0, 0, 0);
              const isPast = cellDate < minDate;
              const isToday = isSameDay(cellDate, today);
              const isSelected = pendingDate ? isSameDay(cellDate, pendingDate) : false;

              return (
                <TouchableOpacity
                  key={day}
                  style={[
                    styles.dayCell,
                    isSelected && { backgroundColor: C.accent, borderRadius: 22 },
                    isToday && !isSelected && { borderRadius: 22, borderWidth: 1.5, borderColor: C.accent },
                  ]}
                  disabled={isPast}
                  onPress={() => setPending(toDateString(cellDate))}
                  activeOpacity={0.7}
                >
                  <Text style={[
                    styles.dayText,
                    { color: isPast ? C.textMuted : isSelected ? "#FFFFFF" : C.text },
                    isPast && { textDecorationLine: "line-through" },
                  ]}>
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Selected date display */}
          <View style={[styles.selectedBar, { borderTopColor: C.border, backgroundColor: C.backgroundSecondary }]}>
            <Ionicons name="calendar-outline" size={16} color={pendingDate ? C.accent : C.textMuted} />
            <Text style={[styles.selectedText, { color: pendingDate ? C.text : C.textMuted }]}>
              {pendingDate
                ? pendingDate.toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
                : "Sin fecha seleccionada"}
            </Text>
          </View>

          {/* Action buttons */}
          <View style={[styles.actions, { borderTopColor: C.border }]}>
            <TouchableOpacity
              onPress={onCancel}
              style={[styles.actionBtn, { backgroundColor: C.backgroundSecondary }]}
            >
              <Text style={[styles.actionBtnText, { color: C.textSecondary }]}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                onConfirm(pending);
              }}
              style={[styles.actionBtn, { backgroundColor: C.accent }]}
            >
              <Text style={[styles.actionBtnText, { color: "#FFFFFF" }]}>Confirmar</Text>
            </TouchableOpacity>
          </View>

        </Pressable>
      </Pressable>
    </Modal>
  );
}

const DAY_CELL_SIZE = 40;

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    width: 340,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 16,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_700Bold",
    textAlign: "center",
  },
  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  navBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  monthLabel: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    textTransform: "capitalize",
  },
  weekRow: {
    flexDirection: "row",
    paddingHorizontal: 10,
    paddingBottom: 4,
  },
  weekDayLabel: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 10,
    paddingBottom: 8,
  },
  dayCell: {
    width: `${100 / 7}%`,
    height: DAY_CELL_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  dayText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
  },
  selectedBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
  },
  selectedText: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
    textTransform: "capitalize",
    flex: 1,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    padding: 14,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtnText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
});
