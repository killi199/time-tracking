import { useState, useSyncExternalStore } from 'react'
import { ScrollView, View, StyleSheet } from 'react-native'
import { List, Snackbar } from 'react-native-paper'
import { useTranslation } from 'react-i18next'
import { useRouter } from 'expo-router'
import AdaptiveDateTimePicker from '../../components/AdaptiveDateTimePicker'
import MonthStartDayDialog from '../../components/MonthStartDayDialog'
import {
    getDailyTargetMinutes,
    setDailyTargetMinutes,
    getSetting,
    setSetting,
    subscribeSettings,
} from '../../db/database'
import { getFormattedDate } from '../../utils/time'
import {
    useSavedCalendarSystem,
    useSavedFirstDayOfWeek,
    useSavedMonthStartDay,
} from '../../utils/calendar'

const getSavedLanguage = (): string => getSetting('language') || 'auto'

export default function SettingsScreen() {
    const { t, i18n } = useTranslation()
    const router = useRouter()

    const [dailyTarget, setDailyTarget] = useState(() =>
        getDailyTargetMinutes(getFormattedDate(new Date())),
    )
    const [workHoursPickerVisible, setWorkHoursPickerVisible] = useState(false)
    const [monthStartDialogVisible, setMonthStartDialogVisible] =
        useState(false)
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

    const handleMonthStartConfirm = (day: number) => {
        setSetting('month_start_day', String(day))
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

            <MonthStartDayDialog
                visible={monthStartDialogVisible}
                initialDay={monthStartDay}
                onDismiss={() => {
                    setMonthStartDialogVisible(false)
                }}
                onConfirm={handleMonthStartConfirm}
            />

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
    listItem: {
        paddingHorizontal: 16,
    },
    scrollView: {
        flex: 1,
    },
})
