import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import {
    Button,
    Dialog,
    Portal,
    Text,
    TouchableRipple,
    useTheme,
} from 'react-native-paper'
import { useTranslation } from 'react-i18next'
import { MAX_MONTH_START_DAY } from '../utils/calendar'

const MONTH_START_DAY_ROWS = Array.from(
    { length: Math.ceil(MAX_MONTH_START_DAY / 7) },
    (_, rowIndex) =>
        Array.from(
            { length: 7 },
            (_, colIndex) => rowIndex * 7 + colIndex + 1,
        ).filter((day) => day <= MAX_MONTH_START_DAY),
)

interface MonthStartDayDialogProps {
    visible: boolean
    initialDay: number
    onDismiss: () => void
    onConfirm: (day: number) => void
}

/**
 * Modal dialog allowing the user to pick the first day of the month (1-28)
 * from a compact 4x7 grid.
 */
export default function MonthStartDayDialog({
    visible,
    initialDay,
    onDismiss,
    onConfirm,
}: Readonly<MonthStartDayDialogProps>) {
    const { t } = useTranslation()
    const theme = useTheme()
    const [selectedDay, setSelectedDay] = useState(initialDay)
    const [prevVisible, setPrevVisible] = useState(visible)
    const [prevInitialDay, setPrevInitialDay] = useState(initialDay)

    if (visible !== prevVisible || initialDay !== prevInitialDay) {
        setPrevVisible(visible)
        setPrevInitialDay(initialDay)
        if (visible) {
            setSelectedDay(initialDay)
        }
    }

    return (
        <Portal>
            <Dialog visible={visible} onDismiss={onDismiss}>
                <Dialog.Title>{t('settings.monthStartDayTitle')}</Dialog.Title>
                <Dialog.Content>
                    <Text
                        variant="bodySmall"
                        style={[
                            styles.dialogNote,
                            { color: theme.colors.onSurfaceVariant },
                        ]}
                    >
                        {t('settings.monthStartDayNote')}
                    </Text>
                    <View style={styles.dayGrid}>
                        {MONTH_START_DAY_ROWS.map((row) => (
                            <View key={row[0]} style={styles.dayRow}>
                                {row.map((day) => {
                                    const isSelected = day === selectedDay
                                    return (
                                        <TouchableRipple
                                            key={day}
                                            testID={`month-start-day-${String(day)}`}
                                            accessibilityRole="button"
                                            accessibilityState={{
                                                selected: isSelected,
                                            }}
                                            onPress={() => {
                                                setSelectedDay(day)
                                            }}
                                            style={[
                                                styles.dayCell,
                                                isSelected && {
                                                    backgroundColor:
                                                        theme.colors.primary,
                                                },
                                            ]}
                                            borderless
                                        >
                                            <Text
                                                variant="labelLarge"
                                                style={{
                                                    color: isSelected
                                                        ? theme.colors.onPrimary
                                                        : theme.colors
                                                              .onSurface,
                                                }}
                                            >
                                                {day}
                                            </Text>
                                        </TouchableRipple>
                                    )
                                })}
                            </View>
                        ))}
                    </View>
                </Dialog.Content>
                <Dialog.Actions>
                    <Button onPress={onDismiss}>{t('common.cancel')}</Button>
                    <Button
                        onPress={() => {
                            onConfirm(selectedDay)
                        }}
                    >
                        {t('common.confirm')}
                    </Button>
                </Dialog.Actions>
            </Dialog>
        </Portal>
    )
}

const styles = StyleSheet.create({
    dayCell: {
        flex: 1,
        aspectRatio: 1,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        margin: 2,
    },
    dayGrid: {
        marginTop: 12,
    },
    dayRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    dialogNote: {
        marginBottom: 4,
    },
})
