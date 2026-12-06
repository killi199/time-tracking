import { render, screen } from '@testing-library/react-native'
import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import MonthView from './MonthView'
import {
    getEventsRange,
    getOverallStats,
    getWorkHoursHistory,
} from '../db/database'
import { PaperProvider } from 'react-native-paper'

jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => {
    const { View } =
        jest.requireActual<typeof import('react-native')>('react-native')
    return {
        __esModule: true,
        default: (props: {
            testID?: string
            children?: React.ReactNode
            renderLeftActions?: () => React.ReactNode
            renderRightActions?: () => React.ReactNode
        }) => (
            <View testID={props.testID}>
                {props.renderLeftActions ? props.renderLeftActions() : null}
                {props.children}
                {props.renderRightActions ? props.renderRightActions() : null}
            </View>
        ),
        SwipeDirection: { LEFT: 'left', RIGHT: 'right' },
    }
})

jest.mock('../db/database', () => ({
    getEventsRange: jest.fn(),
    getOverallStats: jest.fn(),
    getWorkHoursHistory: jest.fn(),
    getSetting: jest.fn(),
    subscribeSettings: jest.fn(() => () => {}),
}))

const renderWithProvider = (ui: React.ReactElement) =>
    render(<PaperProvider>{ui}</PaperProvider>)

describe('MonthView', () => {
    const mockMonth = '2023-10'

    beforeEach(() => {
        jest.clearAllMocks()
        jest.mocked(getEventsRange).mockReturnValue([])
        jest.mocked(getOverallStats).mockReturnValue({
            overallBalanceMinutes: -60, // -1 hour
            totalMinutesWorked: 0,
        })
        jest.mocked(getWorkHoursHistory).mockReturnValue([
            { effectiveDate: '2000-01-01', dailyMinutes: 480 },
        ])
    })

    it('renders metrics and handles empty state correctly', async () => {
        await renderWithProvider(
            <MonthView
                month={mockMonth}
                monthStartDay={1}
                onEditEvent={jest.fn()}
                onDeleteEvent={jest.fn()}
                refreshTrigger={0}
            />,
        )

        expect(screen.getByText('home.month')).toBeVisible()
        expect(screen.getByText('00:00')).toBeVisible() // empty month worked
        expect(screen.getByText('home.monthBalance')).toBeVisible()
        expect(screen.getByText('home.overall')).toBeVisible()
        expect(screen.getByText('-01:00')).toBeVisible() // overall balance

        // Empty state is rendered
        expect(screen.getByTestId('month-empty-state')).toBeVisible()
        expect(screen.getByText('emptyState.monthTitle')).toBeVisible()
        expect(screen.getByText('emptyState.monthDescription')).toBeVisible()
    })

    it('calculates statistics correctly with multiple events', async () => {
        // Mock events for Oct 1st: 08:00 to 12:00 (4 hours)
        jest.mocked(getEventsRange).mockReturnValue([
            {
                id: 1,
                date: '2023-10-01',
                time: '08:00',
                note: null,
                isManualEntry: false,
            },
            {
                id: 2,
                date: '2023-10-01',
                time: '12:00',
                note: null,
                isManualEntry: false,
            },
        ])

        await renderWithProvider(
            <MonthView
                month={mockMonth}
                monthStartDay={1}
                onEditEvent={jest.fn()}
                onDeleteEvent={jest.fn()}
                refreshTrigger={0}
            />,
        )

        // 4h worked
        expect(screen.getByText('04:00')).toBeVisible()

        // Target is 8h (from work history mock). Balance = -04:00
        expect(screen.getByText('-04:00')).toBeVisible()

        // Overall is -60m (-01:00) from mock
        expect(screen.getByText('-01:00')).toBeVisible()
    })

    it('renders event list items correctly', async () => {
        jest.mocked(getEventsRange).mockReturnValue([
            {
                id: 1,
                date: '2023-10-01',
                time: '09:00',
                note: 'Month work session',
                isManualEntry: false,
            },
        ])

        await renderWithProvider(
            <MonthView
                month={mockMonth}
                monthStartDay={1}
                onEditEvent={jest.fn()}
                onDeleteEvent={jest.fn()}
                refreshTrigger={0}
            />,
        )

        expect(screen.getByTestId('event-item-1')).toBeVisible()
        expect(screen.getByText('Month work session')).toBeVisible()
    })

    it('queries events with Jalali range and formats subheader in Jalali when calendar is jalali', async () => {
        // 2026-11-11 is 20 Aban 1405 (Aban 1405 runs from 2026-10-23 to 2026-11-21)
        jest.mocked(getEventsRange).mockReturnValue([
            {
                id: 1,
                date: '2026-11-11',
                time: '09:00',
                note: 'Jalali month work',
                isManualEntry: false,
            },
        ])

        await renderWithProvider(
            <MonthView
                month="2026-11-11"
                calendar="jalali"
                monthStartDay={1}
                onEditEvent={jest.fn()}
                onDeleteEvent={jest.fn()}
                refreshTrigger={0}
            />,
        )

        // Verifies range query matches Jalali month boundary
        expect(getEventsRange).toHaveBeenCalledWith('2026-10-23', '2026-11-21')

        // Verifies event item rendered
        expect(screen.getByTestId('event-item-1')).toBeVisible()

        // Verifies subheader formatted in Jalali calendar
        expect(screen.getByText(/20 Aban 1405/)).toBeVisible()
    })

    it('queries custom month range when monthStartDay is provided', async () => {
        jest.mocked(getEventsRange).mockReturnValue([])

        await renderWithProvider(
            <MonthView
                month="2026-11-25"
                calendar="gregorian"
                monthStartDay={15}
                onEditEvent={jest.fn()}
                onDeleteEvent={jest.fn()}
                refreshTrigger={0}
            />,
        )

        expect(getEventsRange).toHaveBeenCalledWith('2026-11-15', '2026-12-14')
    })

    it('handles missing refreshTrigger gracefully', async () => {
        const { toJSON } = await render(
            <MonthView
                month={mockMonth}
                monthStartDay={1}
                onEditEvent={jest.fn()}
                onDeleteEvent={jest.fn()}
                refreshTrigger={-1}
            />,
        )
        expect(toJSON()).toBeNull()
    })
})
