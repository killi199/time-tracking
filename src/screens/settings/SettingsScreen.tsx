import { useState, useSyncExternalStore } from 'react'
import { ScrollView, View, StyleSheet } from 'react-native'
import {
    Button,
    Dialog,
    List,
    Portal,
    Snackbar,
    Text,
    TouchableRipple,
    useTheme,
} from 'react-native-paper'
import { useTranslation } from 'react-i18next'
import { useRouter } from 'expo-router'
import AdaptiveDateTimePicker from '../../components/AdaptiveDateTimePicker'
import {
    getDailyTargetMinutes,
    setDailyTargetMinutes,
    getSetting,
    setSetting,
    subscribeSettings,
} from '../../db/database'
import { getFormattedDate } from '../../utils/time'
import {
    MAX_MONTH_START_DAY,
    useSavedCalendarSystem,
    useSavedFirstDayOfWeek,
    useSavedMonthStartDay,
} from '../../utils/calendar'

const getSavedLanguage = (): string => getSetting('language') || 'auto'

const MONTH_START_DAY_ROWS = Array.from(
    { length: Math.ceil(MAX_MONTH_START_DAY / 7) },
    (_, rowIndex) =>
        Array.from(
            { length: 7 },
            (_, colIndex) => rowIndex * 7 + colIndex + 1,
        ).filter((day) => day <= MAX_MONTH_START_DAY),
)

export default function SettingsScreen() {
    const { t, i18n } = useTranslation()
    const router = useRouter()
    const theme = useTheme()

    const [dailyTarget, setDailyTarget] = useState(() =>
        getDailyTargetMinutes(getFormattedDate(new Date())),
    )
    const [workHoursPickerVisible, setWorkHoursPickerVisible] = useState(false)
    const [monthStartDialogVisible, setMonthStartDialogVisible] =
        useState(false)
    const [selectedMonthStartDay, setSelectedMonthStartDay] = useState(1)
    const [snackbarText, setSnackbarText] = useState<string | null>(null)

    const calendarSystem = useSavedCalendarSystem()
    const firstDayOfWeek = useSavedFirstDayOfWeek()
    const monthStartDay = useSavedMonthStartDay()
    const language = useSyncExternalStore(subscribeSettings, getSavedLanguage)

    const targetHours = Math.floor(dailyTarget / 60)
    const targetMinutes = dailyTarget % 60

    const getLanguageDescription = () => {
        if (language === 'auto') {
            return t('settings.auto')
        }
        return t(`settings.languages.${language}`, { defaultValue: language })
    }

    const getCalendarDescription = () => {
        if (calendarSystem === 'jalali') {
            return t('settings.calendarJalali')
        }
        if (calendarSystem === 'gregorian') {
            return t('settings.calendarGregorian')
        }
        return t('settings.auto')
    }

    const getFirstDayDescription = () => {
        if (firstDayOfWeek === 'saturday') return t('settings.saturday')
        if (firstDayOfWeek === 'sunday') return t('settings.sunday')
        if (firstDayOfWeek === 'monday') return t('settings.monday')
        return t('settings.autoFirstDay')
    }

    const getMonthStartDescription = () => {
        if (monthStartDay === 1) return t('settings.monthStartDayDefault')
        return String(monthStartDay)
    }

    const handleWorkHoursConfirm = (date: Date) => {
        const minutes = date.getHours() * 60 + date.getMinutes()
        setWorkHoursPickerVisible(false)
        if (minutes === 0) {
            setSnackbarText(t('settings.workHoursInvalid'))
            return
        }
        setDailyTargetMinutes(minutes, getFormattedDate(new Date()))
        setDailyTarget(minutes)
        setSnackbarText(t('settings.workHoursEffectiveNote'))
    }

    const handleMonthStartConfirm = () => {
        setSetting('month_start_day', String(selectedMonthStartDay))
        setMonthStartDialogVisible(false)
    }

    return (
        <View style={styles.container}>
            <ScrollView style={styles.scrollView}>
                <List.Section>
                    <List.Item
                        title={t('settings.language')}
                        description={getLanguageDescription()}
                        left={() => <List.Icon icon="translate" />}
                        right={() => <List.Icon icon="chevron-right" />}
                        onPress={() => {
                            router.push('/language-settings')
                        }}
                        style={styles.listItem}
                    />
                    <List.Item
                        title={t('settings.calendar')}
                        description={getCalendarDescription()}
                        left={() => <List.Icon icon="calendar-month-outline" />}
                        right={() => <List.Icon icon="chevron-right" />}
                        onPress={() => {
                            router.push('/calendar-settings')
                        }}
                        style={styles.listItem}
                    />
                    <List.Item
                        title={t('settings.firstDayOfWeek')}
                        description={getFirstDayDescription()}
                        left={() => <List.Icon icon="calendar-week" />}
                        right={() => <List.Icon icon="chevron-right" />}
                        onPress={() => {
                            router.push('/week-start-settings')
                        }}
                        style={styles.listItem}
                    />
                    <List.Item
                        title={t('settings.monthStartDay')}
                        description={getMonthStartDescription()}
                        left={() => <List.Icon icon="calendar-range" />}
                        onPress={() => {
                            setSelectedMonthStartDay(monthStartDay)
                            setMonthStartDialogVisible(true)
                        }}
                        style={styles.listItem}
                    />
                    <List.Item
                        title={t('settings.workHours')}
                        description={`${String(targetHours)} h ${String(targetMinutes)} min`}
                        left={() => <List.Icon icon="clock-outline" />}
                        onPress={() => {
                            setWorkHoursPickerVisible(true)
                        }}
                        style={styles.listItem}
                    />
                </List.Section>
            </ScrollView>

            <AdaptiveDateTimePicker
                visible={workHoursPickerVisible}
                onDismiss={() => {
                    setWorkHoursPickerVisible(false)
                }}
                onConfirm={handleWorkHoursConfirm}
                // Fixed DST-free date: only hours/minutes are read from it
                value={new Date(2000, 0, 1, targetHours, targetMinutes)}
                mode="time"
                locale={i18n.language}
                cancelLabel={t('common.cancel')}
                confirmLabel={t('common.confirm')}
            />

            <Portal>
                <Dialog
                    visible={monthStartDialogVisible}
                    onDismiss={() => {
                        setMonthStartDialogVisible(false)
                    }}
                >
                    <Dialog.Title>
                        {t('settings.monthStartDayTitle')}
                    </Dialog.Title>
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
                                        const isSelected =
                                            day === selectedMonthStartDay
                                        return (
                                            <TouchableRipple
                                                key={day}
                                                testID={`month-start-day-${String(day)}`}
                                                accessibilityRole="button"
                                                accessibilityState={{
                                                    selected: isSelected,
                                                }}
                                                onPress={() => {
                                                    setSelectedMonthStartDay(
                                                        day,
                                                    )
                                                }}
                                                style={[
                                                    styles.dayCell,
                                                    isSelected && {
                                                        backgroundColor:
                                                            theme.colors
                                                                .primary,
                                                    },
                                                ]}
                                                borderless
                                            >
                                                <Text
                                                    variant="labelLarge"
                                                    style={{
                                                        color: isSelected
                                                            ? theme.colors
                                                                  .onPrimary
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
                        <Button
                            onPress={() => {
                                setMonthStartDialogVisible(false)
                            }}
                        >
                            {t('common.cancel')}
                        </Button>
                        <Button onPress={handleMonthStartConfirm}>
                            {t('common.confirm')}
                        </Button>
                    </Dialog.Actions>
                </Dialog>
            </Portal>

            <Snackbar
                visible={snackbarText !== null}
                onDismiss={() => {
                    setSnackbarText(null)
                }}
            >
                {snackbarText}
            </Snackbar>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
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
    listItem: {
        paddingHorizontal: 16,
    },
    scrollView: {
        flex: 1,
    },
})
