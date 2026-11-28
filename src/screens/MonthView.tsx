import { useState, useEffect } from 'react'
import { View, FlatList, StyleSheet } from 'react-native'
import { Text, Card, List, useTheme } from 'react-native-paper'
import { EventListItem } from '../components/EventListItem'
import { TimeSeparator } from '../components/TimeSeparator'
import { EmptyState } from '../components/EmptyState'
import {
    getEventsRange,
    getOverallStats,
    getWorkHoursHistory,
} from '../db/database'
import { TimeEvent } from '../types'
import { useTranslation } from 'react-i18next'
import { formatTime, getFormattedDate } from '../utils/time'
import { sumDailyTargets } from '../utils/workHours'
import {
    getMonthRange,
    getActiveCalendarSystem,
    useSavedMonthStartDay,
    formatHeaderDate,
    CalendarSystem,
} from '../utils/calendar'

interface ProcessedEvent extends TimeEvent {
    type: 'start' | 'end'
    showDateHeader: boolean
    separatorData: {
        isSimpleDivider: boolean
        label: string
        isWork: boolean
    }
}

interface MonthViewProps {
    month: string
    onEditEvent: (event: TimeEvent, close?: () => void) => void
    onDeleteEvent: (event: TimeEvent, close?: () => void) => void
    refreshTrigger: number
    calendar?: CalendarSystem
    monthStartDay?: number
}

function calculateMetrics(currentEvents: TimeEvent[], cutoffDate: string) {
    // Monthly Statistics
    let totalMinutesMonth = 0
    const workedDays = new Set<string>()

    // Group events by date
    const eventsByDate: { [key: string]: TimeEvent[] | undefined } = {}
    currentEvents.forEach((event) => {
        if (!eventsByDate[event.date]) {
            eventsByDate[event.date] = []
        }
        eventsByDate[event.date]?.push(event)
    })

    Object.keys(eventsByDate).forEach((date) => {
        const dayEvents = eventsByDate[date]
        if (!dayEvents) return

        dayEvents.sort((a, b) => a.time.localeCompare(b.time))

        let dayMinutes = 0
        for (let i = 0; i < dayEvents.length; i += 2) {
            if (i + 1 < dayEvents.length) {
                const start = new Date(`${date}T${dayEvents[i].time}`)
                const end = new Date(`${date}T${dayEvents[i + 1].time}`)
                const diff = (end.getTime() - start.getTime()) / 1000 / 60
                dayMinutes += diff
            } else {
                // Active session handling for today
                const today = getFormattedDate(new Date())
                if (date === today) {
                    const start = new Date(`${date}T${dayEvents[i].time}`)
                    const now = new Date()
                    const diff = (now.getTime() - start.getTime()) / 1000 / 60
                    dayMinutes += diff
                }
            }
        }

        if (dayEvents.length > 0) {
            totalMinutesMonth += dayMinutes
            workedDays.add(date)
        }
    })

    const todayWorked = formatTime(totalMinutesMonth)

    // Month Balance (Target: daily target per worked day)
    const workHoursHistory = getWorkHoursHistory()
    const expectedMinutes = sumDailyTargets(workHoursHistory, workedDays)
    const monthBalanceMinutes = totalMinutesMonth - expectedMinutes
    const dayBalance = formatTime(monthBalanceMinutes, true)

    // Overall Balance (Target: total accumulated until end of this month)
    const { overallBalanceMinutes } = getOverallStats(
        cutoffDate,
        workHoursHistory,
    )
    let finalOverallBalance = overallBalanceMinutes

    // Add active session if exists (getOverallStats doesn't include active)
    const today = getFormattedDate(new Date())
    const todayEvents = eventsByDate[today] || []
    if (todayEvents.length % 2 !== 0) {
        const lastEvent = todayEvents[todayEvents.length - 1]
        const start = new Date(`${today}T${lastEvent.time}`)
        const now = new Date()
        const diff = (now.getTime() - start.getTime()) / 1000 / 60
        finalOverallBalance += diff
    }
    const overallBalance = formatTime(finalOverallBalance, true)

    return {
        todayWorked,
        dayBalance,
        overallBalance,
    }
}

function processEvents(rawEvents: TimeEvent[]): ProcessedEvent[] {
    const processed: ProcessedEvent[] = []
    let currentDay = ''
    let indexInDay = 0

    for (let i = 0; i < rawEvents.length; i++) {
        const event = rawEvents[i]

        if (event.date !== currentDay) {
            currentDay = event.date
            indexInDay = 0
        } else {
            indexInDay++
        }

        const type = indexInDay % 2 === 0 ? 'start' : 'end'
        const showDateHeader = indexInDay === 0

        let separatorData = {
            isSimpleDivider: true,
            label: '',
            isWork: false,
        }

        const next = i < rawEvents.length - 1 ? rawEvents[i + 1] : null
        if (next && next.date === event.date) {
            const start = new Date(`${event.date}T${event.time}`)
            const end = new Date(`${next.date}T${next.time}`)
            const diffMinutes = (end.getTime() - start.getTime()) / 1000 / 60
            const duration = formatTime(diffMinutes)

            separatorData = {
                isSimpleDivider: false,
                label: duration,
                isWork: indexInDay % 2 === 0,
            }
        }

        processed.push({
            ...event,
            type,
            showDateHeader,
            separatorData,
        })
    }
    return processed
}

export default function MonthView({
    month,
    onEditEvent,
    onDeleteEvent,
    refreshTrigger,
    calendar,
    monthStartDay,
}: Readonly<MonthViewProps>) {
    const [, setTick] = useState(0)

    const theme = useTheme()
    const { t, i18n } = useTranslation()
    const savedMonthStartDay = useSavedMonthStartDay()

    const activeCalendar = calendar ?? getActiveCalendarSystem()
    const activeMonthStartDay = monthStartDay ?? savedMonthStartDay
    const dateStr =
        month.includes('-') && month.split('-').length === 2
            ? `${month}-01`
            : month
    const { start, end } = getMonthRange(
        dateStr,
        activeCalendar,
        activeMonthStartDay,
    )
    const loadedEvents = getEventsRange(start, end)
    const events = processEvents(loadedEvents)
    const { todayWorked, dayBalance, overallBalance } = calculateMetrics(
        loadedEvents,
        end,
    )

    useEffect(() => {
        // Update metrics every minute if there is an active session
        // Check if there's any active session in the loaded events (only for today)
        const today = getFormattedDate(new Date())
        const todayEvents = loadedEvents.filter((e) => e.date === today)

        if (todayEvents.length % 2 === 0) return

        const interval = setInterval(() => {
            setTick((t) => t + 1)
        }, 60000)

        return () => {
            clearInterval(interval)
        }
    }, [loadedEvents, month])

    if (refreshTrigger === -1) {
        return null
    }

    const renderItem = ({ item }: { item: ProcessedEvent; index: number }) => {
        return (
            <View>
                {item.showDateHeader ? (
                    <List.Subheader>
                        {formatHeaderDate(
                            item.date,
                            'day',
                            activeCalendar,
                            i18n.language,
                        )}
                    </List.Subheader>
                ) : null}
                <EventListItem
                    item={item}
                    type={item.type}
                    onEdit={onEditEvent}
                    onDelete={onDeleteEvent}
                />
            </View>
        )
    }

    return (
        <View style={styles.container}>
            <Card style={styles.card}>
                <Card.Content>
                    <View style={styles.metricsRow}>
                        <View style={styles.metricItem}>
                            <Text variant="labelMedium">{t('home.month')}</Text>
                            <Text variant="titleLarge">{todayWorked}</Text>
                        </View>
                        <View style={styles.metricItem}>
                            <Text variant="labelMedium">
                                {t('home.monthBalance')}
                            </Text>
                            <Text
                                variant="titleLarge"
                                style={{
                                    color: dayBalance.startsWith('-')
                                        ? theme.colors.error
                                        : theme.colors.primary,
                                }}
                            >
                                {dayBalance}
                            </Text>
                        </View>
                        <View style={styles.metricItem}>
                            <Text variant="labelMedium">
                                {t('home.overall')}
                            </Text>
                            <Text
                                variant="titleLarge"
                                style={{
                                    color: overallBalance.startsWith('-')
                                        ? theme.colors.error
                                        : theme.colors.primary,
                                }}
                            >
                                {overallBalance}
                            </Text>
                        </View>
                    </View>
                </Card.Content>
            </Card>

            <View style={styles.listContainer}>
                <FlatList
                    data={events}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={renderItem}
                    ItemSeparatorComponent={(props) => (
                        <TimeSeparator {...props} />
                    )}
                    contentContainerStyle={
                        events.length === 0
                            ? styles.emptyListContent
                            : undefined
                    }
                    ListEmptyComponent={
                        <EmptyState
                            icon="calendar-month-outline"
                            title={t('emptyState.monthTitle')}
                            description={t('emptyState.monthDescription')}
                            testID="month-empty-state"
                        />
                    }
                />
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    card: {
        margin: 16,
        marginTop: 0,
        elevation: 4,
    },
    metricsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginBottom: 10,
    },
    metricItem: {
        alignItems: 'center',
    },
    listContainer: {
        flex: 1,
    },
    emptyListContent: {
        flexGrow: 1,
        justifyContent: 'center',
    },
})
