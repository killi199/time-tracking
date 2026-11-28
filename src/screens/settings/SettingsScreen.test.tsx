import { describe, it, expect, jest, beforeEach } from '@jest/globals'
import {
    render,
    screen,
    userEvent,
    act,
    waitFor,
} from '@testing-library/react-native'
import SettingsScreen from './SettingsScreen'
import { useRouter } from 'expo-router'
import {
    getDailyTargetMinutes,
    setDailyTargetMinutes,
    getSetting,
    setSetting,
} from '../../db/database'
import { getFormattedDate } from '../../utils/time'
import { PaperProvider } from 'react-native-paper'

const mockSettingsListeners = new Set<() => void>()
const notifySettingsListeners = () => {
    mockSettingsListeners.forEach((l) => {
        l()
    })
}

jest.mock('expo-router', () => ({
    useRouter: jest.fn(),
}))

jest.mock('../../db/database', () => ({
    getDailyTargetMinutes: jest.fn(),
    setDailyTargetMinutes: jest.fn(),
    getSetting: jest.fn(),
    setSetting: jest.fn(),
    subscribeSettings: jest.fn((listener: () => void) => {
        mockSettingsListeners.add(listener)
        return () => {
            mockSettingsListeners.delete(listener)
        }
    }),
}))

jest.mock('../../utils/time', () => ({
    getFormattedDate: jest.fn(),
}))

jest.mock('../../components/AdaptiveDateTimePicker', () => {
    return function MockAdaptiveDateTimePicker(props: {
        visible?: boolean
        onConfirm?: (date: Date) => void
        onDismiss?: () => void
    }) {
        const { View, Button } =
            jest.requireActual<typeof import('react-native')>('react-native')

        if (!props.visible) return null
        return (
            <View testID="mock-date-picker">
                <Button
                    testID="mock-date-picker-confirm"
                    title="Confirm"
                    onPress={() =>
                        props.onConfirm?.(new Date(2000, 0, 1, 8, 30))
                    }
                />
                <Button
                    testID="mock-date-picker-confirm-zero"
                    title="Confirm Zero"
                    onPress={() =>
                        props.onConfirm?.(new Date(2000, 0, 1, 0, 0))
                    }
                />
                <Button
                    testID="mock-date-picker-cancel"
                    title="Cancel"
                    onPress={() => props.onDismiss?.()}
                />
            </View>
        )
    }
})

describe('SettingsScreen', () => {
    const mockRouter = {
        push: jest.fn(),
    }

    beforeEach(() => {
        jest.clearAllMocks()
        mockSettingsListeners.clear()
        jest.mocked(useRouter).mockReturnValue(
            mockRouter as unknown as ReturnType<typeof useRouter>,
        )
        jest.mocked(getFormattedDate).mockReturnValue('2023-01-01')
        jest.mocked(getDailyTargetMinutes).mockReturnValue(480) // 8 hours
    })

    it('renders correctly with default work hours', async () => {
        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        expect(screen.getByText('settings.language')).toBeVisible()
        expect(screen.getByText('settings.workHours')).toBeVisible()
        expect(screen.getByText('8 h 0 min')).toBeVisible()
    })

    it.each([
        {
            text: 'settings.language',
            route: '/language-settings',
        },
        {
            text: 'settings.calendar',
            route: '/calendar-settings',
        },
        {
            text: 'settings.firstDayOfWeek',
            route: '/week-start-settings',
        },
    ])('navigates to $route when $text is pressed', async ({ text, route }) => {
        const user = userEvent.setup()
        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        await user.press(screen.getByText(text))
        expect(mockRouter.push).toHaveBeenCalledWith(route)
    })

    it('opens month start dialog, selects a day, and saves on confirm', async () => {
        const user = userEvent.setup()
        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        await user.press(screen.getByText('settings.monthStartDay'))

        expect(
            await screen.findByText('settings.monthStartDayTitle'),
        ).toBeOnTheScreen()
        expect(screen.getByTestId('month-start-day-1')).toBeOnTheScreen()
        expect(screen.getByTestId('month-start-day-28')).toBeOnTheScreen()

        await user.press(screen.getByTestId('month-start-day-15'))
        await user.press(screen.getByText('common.confirm'))

        expect(setSetting).toHaveBeenCalledWith('month_start_day', '15')
        await waitFor(() => {
            expect(
                screen.queryByText('settings.monthStartDayTitle'),
            ).not.toBeOnTheScreen()
        })
    })

    it('cancels month start dialog without saving', async () => {
        const user = userEvent.setup()
        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        await user.press(screen.getByText('settings.monthStartDay'))
        expect(
            await screen.findByText('settings.monthStartDayTitle'),
        ).toBeOnTheScreen()

        await user.press(screen.getByTestId('month-start-day-20'))
        await user.press(screen.getByText('common.cancel'))

        expect(setSetting).not.toHaveBeenCalled()
        await waitFor(() => {
            expect(
                screen.queryByText('settings.monthStartDayTitle'),
            ).not.toBeOnTheScreen()
        })
    })

    it('opens time picker and updates work hours on confirm', async () => {
        const user = userEvent.setup()
        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        // Time picker shouldn't be visible initially
        expect(screen.queryByTestId('mock-date-picker')).not.toBeOnTheScreen()

        // Open the time picker
        await user.press(screen.getByText('settings.workHours'))
        expect(await screen.findByTestId('mock-date-picker')).toBeOnTheScreen()

        // Confirm new time (8h 30m = 510 minutes, from our mock)
        await user.press(screen.getByTestId('mock-date-picker-confirm'))

        expect(setDailyTargetMinutes).toHaveBeenCalledWith(510, '2023-01-01')
        expect(await screen.findByText('8 h 30 min')).toBeOnTheScreen()
        expect(
            screen.getByText('settings.workHoursEffectiveNote'),
        ).toBeOnTheScreen() // Snackbar text

        // Time picker should close
        expect(screen.queryByTestId('mock-date-picker')).not.toBeOnTheScreen()
    })

    it('shows error snackbar and does not update DB if 0 minutes selected', async () => {
        const user = userEvent.setup()
        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        // Open the time picker
        await user.press(screen.getByText('settings.workHours'))

        // Confirm 0 time
        await user.press(screen.getByTestId('mock-date-picker-confirm-zero'))

        expect(setDailyTargetMinutes).not.toHaveBeenCalled()
        expect(
            await screen.findByText('settings.workHoursInvalid'),
        ).toBeOnTheScreen() // Error snackbar

        // Time picker should close
        expect(screen.queryByTestId('mock-date-picker')).not.toBeOnTheScreen()
    })

    it('dismisses time picker on cancel', async () => {
        const user = userEvent.setup()
        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        // Open the time picker
        await user.press(screen.getByText('settings.workHours'))
        expect(await screen.findByTestId('mock-date-picker')).toBeOnTheScreen()

        // Cancel
        await user.press(screen.getByTestId('mock-date-picker-cancel'))

        expect(setDailyTargetMinutes).not.toHaveBeenCalled()
        expect(screen.queryByTestId('mock-date-picker')).not.toBeOnTheScreen()
    })

    it('displays correct descriptions for jalali and week days', async () => {
        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'calendar_system') return 'jalali'
            if (key === 'first_day_of_week') return 'saturday'
            return null
        })

        const { rerender } = await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        expect(screen.getByText('settings.calendarJalali')).toBeVisible()
        expect(screen.getByText('settings.saturday')).toBeVisible()
        expect(screen.getByText('settings.monthStartDayDefault')).toBeVisible()

        // Test sunday and custom month start day
        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'calendar_system') return 'gregorian'
            if (key === 'first_day_of_week') return 'sunday'
            if (key === 'month_start_day') return '15'
            return null
        })
        await rerender(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )
        expect(screen.getByText('settings.sunday')).toBeVisible()
        expect(screen.getByText('15')).toBeVisible()

        // Test monday
        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'calendar_system') return 'gregorian'
            if (key === 'first_day_of_week') return 'monday'
            return null
        })
        await rerender(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )
        expect(screen.getByText('settings.monday')).toBeVisible()
    })

    it('refreshes calendar and first day of week when settings change', async () => {
        let currentCalendar = 'gregorian'
        let currentFirstDay = 'auto'
        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'calendar_system') return currentCalendar
            if (key === 'first_day_of_week') return currentFirstDay
            return null
        })

        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        expect(screen.getByText('settings.calendarGregorian')).toBeVisible()
        expect(screen.getByText('settings.autoFirstDay')).toBeVisible()

        // Simulate settings updated while away on another screen
        currentCalendar = 'jalali'
        currentFirstDay = 'saturday'

        // Notify settings subscribers
        await act(() => {
            notifySettingsListeners()
        })

        expect(await screen.findByText('settings.calendarJalali')).toBeVisible()
        expect(await screen.findByText('settings.saturday')).toBeVisible()
    })

    it('displays translated language description and updates reactively', async () => {
        let currentLang: string | null = 'auto'
        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'language') return currentLang
            if (key === 'calendar_system') return 'gregorian'
            return null
        })

        await render(
            <PaperProvider>
                <SettingsScreen />
            </PaperProvider>,
        )

        expect(screen.getByText('settings.auto')).toBeVisible()

        // Change language setting to 'de'
        currentLang = 'de'
        await act(() => {
            notifySettingsListeners()
        })

        expect(await screen.findByText('settings.languages.de')).toBeVisible()

        // Change language setting to 'en'
        currentLang = 'en'
        await act(() => {
            notifySettingsListeners()
        })

        expect(await screen.findByText('settings.languages.en')).toBeVisible()
    })
})
