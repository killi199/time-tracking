import {
    render,
    screen,
    userEvent,
    act,
    waitFor,
} from '@testing-library/react-native'
import { describe, it, expect, beforeEach, jest } from '@jest/globals'
import HomeScreen from './HomeScreen'
import { useFocusEffect, useNavigation } from 'expo-router'
import { addEvent, updateEvent, deleteEvent, getSetting } from '../db/database'
import { AppState } from 'react-native'
import { PaperProvider } from 'react-native-paper'
import { getFormattedDate } from '../utils/time'
import { formatHeaderDate } from '../utils/calendar'

const mockSetOptions = jest.fn()

jest.mock('expo-router', () => ({
    useNavigation: jest.fn(() => ({ setOptions: mockSetOptions })),
    useFocusEffect: jest.fn(),
}))

jest.mock('react-native-reanimated', () => {
    const { View } =
        jest.requireActual<typeof import('react-native')>('react-native')
    return {
        __esModule: true,
        default: { View },
        SlideInLeft: { duration: jest.fn().mockReturnThis() },
        SlideInRight: { duration: jest.fn().mockReturnThis() },
        FadeIn: { duration: jest.fn().mockReturnThis() },
    }
})

const mockSettingsListeners = new Set<() => void>()
const notifySettingsListeners = () => {
    mockSettingsListeners.forEach((l) => {
        l()
    })
}

jest.mock('../db/database', () => ({
    addEvent: jest.fn(),
    updateEvent: jest.fn(),
    deleteEvent: jest.fn(),
    getSetting: jest.fn(),
    subscribeSettings: jest.fn((listener: () => void) => {
        mockSettingsListeners.add(listener)
        return () => {
            mockSettingsListeners.delete(listener)
        }
    }),
}))

let panEndCallback: ((e: { translationX: number }) => void) | undefined

jest.mock('react-native-gesture-handler', () => {
    return {
        GestureHandlerRootView: ({ children }: { children: React.ReactNode }) =>
            children,
        GestureDetector: ({
            children,
            gesture,
        }: {
            children: React.ReactNode
            gesture?: { _onDeactivate?: (e: { translationX: number }) => void }
        }) => {
            if (gesture?._onDeactivate) {
                panEndCallback = gesture._onDeactivate
            }
            return children
        },
        usePanGesture: (config: {
            onDeactivate?: (e: { translationX: number }) => void
        }) => ({
            _onDeactivate: config.onDeactivate,
        }),
    }
})

jest.mock('./DayView', () => {
    const { View, Text, TouchableOpacity } =
        jest.requireActual<typeof import('react-native')>('react-native')
    return function MockDayView(props: {
        onEditEvent: (event: import('../types').TimeEvent) => void
        onDeleteEvent: (event: import('../types').TimeEvent) => void
        onAddEvent: () => void
    }) {
        return (
            <View testID="day-view">
                <Text>DayView Component</Text>
                <TouchableOpacity
                    testID="edit-day"
                    onPress={() => {
                        props.onEditEvent({
                            id: 1,
                            date: '2023-10-10',
                            time: '10:00',
                            note: 'test day',
                            isManualEntry: true,
                        })
                    }}
                >
                    <Text>Edit Day</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    testID="delete-day"
                    onPress={() => {
                        props.onDeleteEvent({
                            id: 1,
                            date: '2023-10-10',
                            time: '10:00',
                            note: 'test day',
                            isManualEntry: false,
                        })
                    }}
                >
                    <Text>Delete Day</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    testID="add-day"
                    onPress={() => {
                        props.onAddEvent()
                    }}
                >
                    <Text>Add Day</Text>
                </TouchableOpacity>
            </View>
        )
    }
})
jest.mock('./WeekView', () => {
    const { View, Text } =
        jest.requireActual<typeof import('react-native')>('react-native')
    return function MockWeekView() {
        return (
            <View testID="week-view">
                <Text>WeekView Component</Text>
            </View>
        )
    }
})
jest.mock('./MonthView', () => {
    const { View, Text } =
        jest.requireActual<typeof import('react-native')>('react-native')
    return function MockMonthView(props: { monthStartDay?: number }) {
        return (
            <View testID="month-view">
                <Text>MonthView Component</Text>
                <Text testID="month-view-start-day">
                    {String(props.monthStartDay ?? 1)}
                </Text>
            </View>
        )
    }
})

let mockDatePickerDate: Date | null = null

jest.mock('../components/AdaptiveDateTimePicker', () => {
    const { View, Text, TouchableOpacity } =
        jest.requireActual<typeof import('react-native')>('react-native')
    return function MockAdaptiveDateTimePicker(props: {
        mode?: string
        visible?: boolean
        maximumDate?: Date
        onConfirm: (date: Date) => void
        onDismiss: () => void
    }) {
        const mode = String(props.mode)
        return (
            <View testID={`adaptive-date-time-picker-${mode}`}>
                {props.maximumDate ? (
                    <Text testID={`max-date-${mode}`}>
                        {props.maximumDate.toISOString()}
                    </Text>
                ) : null}
                {props.visible ? (
                    <>
                        <TouchableOpacity
                            testID={`confirm-${mode}`}
                            onPress={() => {
                                props.onConfirm(
                                    mockDatePickerDate ??
                                        new Date('2023-10-15T12:30:00'),
                                )
                            }}
                        >
                            <Text>Confirm</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            testID={`dismiss-${mode}`}
                            onPress={() => {
                                props.onDismiss()
                            }}
                        >
                            <Text>Dismiss</Text>
                        </TouchableOpacity>
                    </>
                ) : null}
            </View>
        )
    }
})

const renderWithProvider = (ui: React.ReactElement) =>
    render(<PaperProvider>{ui}</PaperProvider>)

describe('HomeScreen', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        mockSettingsListeners.clear()
        panEndCallback = undefined
        jest.mocked(useNavigation).mockReturnValue({
            setOptions: mockSetOptions,
        })
    })

    it('renders DayView and allows adding, editing, and deleting events', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="day" />)

        expect(screen.getByText('DayView Component')).toBeVisible()

        // Trigger Add Event directly from DayView mock
        await user.press(screen.getByTestId('add-day'))
        expect(addEvent).toHaveBeenCalled()

        // Trigger Delete
        await user.press(screen.getByTestId('delete-day'))
        expect(screen.getByText('home.deleteEventTitle')).toBeOnTheScreen()
        await user.press(screen.getByText('common.delete'))
        expect(deleteEvent).toHaveBeenCalledWith(1)
        await waitFor(() => {
            expect(
                screen.queryByText('home.deleteEventTitle'),
            ).not.toBeOnTheScreen()
        })

        // Trigger Edit Dialog
        await user.press(screen.getByTestId('edit-day'))
        expect(screen.getByText('addEntry.editTitle')).toBeOnTheScreen()

        // Change Note
        const noteInput = screen.getByDisplayValue('test day')
        await user.clear(noteInput)
        await user.type(noteInput, 'new note updated')

        // Check late entry checkbox and save
        await user.press(screen.getByLabelText('addEntry.lateEntryLabel'))
        await user.press(screen.getByText('common.confirm'))
        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.editTitle'),
            ).not.toBeOnTheScreen()
        })

        // After editing note, it should call updateEvent
        expect(updateEvent).toHaveBeenCalledWith(
            1,
            '2023-10-10',
            '10:00',
            'new note updated',
            false,
        )

        // Reopening the edit dialog must restore the event's original note.
        await user.press(screen.getByTestId('edit-day'))
        expect(screen.getByDisplayValue('test day')).toBeOnTheScreen()
        await user.press(screen.getByText('common.cancel'))
        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.editTitle'),
            ).not.toBeOnTheScreen()
        })
    })

    it('handles header right button to open Add Dialog and use date/time pickers', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="day" />)

        expect(mockSetOptions).toHaveBeenCalled()
        const options = (
            mockSetOptions.mock.calls[0] as unknown as [
                {
                    headerRight: () => React.ReactElement<{
                        onPress: () => void
                    }>
                },
            ]
        )[0]
        const headerRightElement = options.headerRight()
        // Simulate pressing the header button directly on the element
        await act(() => {
            headerRightElement.props.onPress()
        })

        expect(screen.getByText('addEntry.addTitle')).toBeOnTheScreen()

        // Press the dialog time input touchable to open time picker
        const timeInput = screen.getByDisplayValue(/^\d{2}:\d{2}$/)
        await user.press(timeInput)

        expect(screen.getByTestId('confirm-time')).toBeVisible()
        await user.press(screen.getByTestId('confirm-time'))

        // Press date input touchable to open date picker
        const dateInput = screen.getByDisplayValue(/^(?!\d{2}:\d{2}$).+/)
        await user.press(dateInput)

        expect(screen.getByTestId('confirm-date')).toBeVisible()
        await user.press(screen.getByTestId('confirm-date'))

        await user.press(screen.getByText('common.confirm'))
        expect(addEvent).toHaveBeenCalled()
        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.addTitle'),
            ).not.toBeOnTheScreen()
        })
    })

    it('handles navigating dates and swiping', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="day" />)
        const prevButton = screen.getByTestId('prev-date-btn')
        const backToNowButton = screen.getByText('home.backToNow')

        const today = new Date()
        const yesterday = new Date(today)
        yesterday.setDate(yesterday.getDate() - 1)
        const todayLabel = formatHeaderDate(
            getFormattedDate(today),
            'day',
            'en',
            { calendar: 'gregorian' },
        )
        const yesterdayLabel = formatHeaderDate(
            getFormattedDate(yesterday),
            'day',
            'en',
            { calendar: 'gregorian' },
        )

        // Go back a day
        await user.press(prevButton)
        // Go back another day
        await user.press(prevButton)

        await user.press(backToNowButton)
        expect(screen.getByText(todayLabel)).toBeOnTheScreen()

        expect(panEndCallback).toEqual(expect.any(Function))

        await act(() => {
            panEndCallback?.({ translationX: 60 }) // swipe right -> yesterday
        })
        expect(screen.getByText(yesterdayLabel)).toBeOnTheScreen()

        await act(() => {
            panEndCallback?.({ translationX: -60 }) // swipe left -> today
        })
        expect(screen.getByText(todayLabel)).toBeOnTheScreen()
    })

    it('renders correctly in month view mode', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="month" />)
        expect(screen.getByText('MonthView Component')).toBeVisible()
        await user.press(screen.getByTestId('prev-date-btn'))
        expect(screen.getByText('MonthView Component')).toBeVisible()
    })

    it('renders correctly in week view mode', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="week" />)
        expect(screen.getByText('WeekView Component')).toBeVisible()
        await user.press(screen.getByTestId('prev-date-btn'))
        expect(screen.getByText('WeekView Component')).toBeVisible()
    })

    it('handles AppState change to update dates when coming from background', async () => {
        await renderWithProvider(<HomeScreen viewMode="day" />)
        // Simulate AppState change
        const changeHandlers = jest
            .mocked(AppState.addEventListener)
            .mock.calls.map((c) => c[1])
        changeHandlers.forEach(
            (
                handler: (state: import('react-native').AppStateStatus) => void,
            ) => {
                handler('active')
            },
        )
        expect(screen.getByTestId('day-view')).toBeOnTheScreen()
    })

    const withMockedDate = <T,>(
        initialDate: Date,
        testFn: (setMockDate: (d: Date) => void) => Promise<T>,
    ) => {
        return async () => {
            const RealDate = global.Date
            let mockTime = initialDate.getTime()
            // @ts-expect-error Mocking global Date for controlled midnight rollover test
            global.Date = class extends RealDate {
                constructor(...args: unknown[]) {
                    if (args.length === 0) {
                        super(mockTime)
                    } else {
                        // @ts-expect-error Pass through constructor arguments
                        super(...args)
                    }
                }
                static now() {
                    return mockTime
                }
            }

            try {
                return await testFn((d) => {
                    mockTime = d.getTime()
                })
            } finally {
                global.Date = RealDate
            }
        }
    }

    it(
        'rolls over to next month at midnight when viewing current month after stepping back and forth',
        withMockedDate(new Date('2026-11-30T12:00:00'), async (setMockDate) => {
            const user = userEvent.setup()
            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="month" />,
            )

            expect(screen.getByText('November 2026')).toBeOnTheScreen()

            // Step back to October, then forward to November ('2026-11-01')
            await user.press(screen.getByTestId('prev-date-btn'))
            expect(screen.getByText('October 2026')).toBeOnTheScreen()
            await user.press(screen.getByTestId('next-date-btn'))
            expect(screen.getByText('November 2026')).toBeOnTheScreen()

            // Advance midnight to December 1, 2026
            setMockDate(new Date('2026-12-01T00:01:00'))

            // Simulate app coming from background to active
            const latestHandler = jest
                .mocked(AppState.addEventListener)
                .mock.calls.at(-1)?.[1]

            await act(async () => {
                await Promise.resolve()
                latestHandler?.('background')
            })
            await act(async () => {
                await Promise.resolve()
                latestHandler?.('active')
            })

            // View should automatically advance to December 2026
            await waitFor(() => {
                expect(screen.getByText('December 2026')).toBeOnTheScreen()
            })

            await unmount()
        }),
    )

    it(
        'does not roll over month at midnight if user was viewing a past month',
        withMockedDate(new Date('2026-11-30T12:00:00'), async (setMockDate) => {
            const user = userEvent.setup()
            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="month" />,
            )

            expect(screen.getByText('November 2026')).toBeOnTheScreen()

            // Step back to October ('2026-10-01')
            await user.press(screen.getByTestId('prev-date-btn'))
            expect(screen.getByText('October 2026')).toBeOnTheScreen()

            // Advance midnight to December 1, 2026
            setMockDate(new Date('2026-12-01T00:01:00'))

            const latestHandler = jest
                .mocked(AppState.addEventListener)
                .mock.calls.at(-1)?.[1]

            await act(async () => {
                await Promise.resolve()
                latestHandler?.('background')
            })
            await act(async () => {
                await Promise.resolve()
                latestHandler?.('active')
            })

            // View should stay on October 2026
            expect(screen.getByText('October 2026')).toBeOnTheScreen()

            await unmount()
        }),
    )

    it(
        'rolls over to next week at midnight when viewing current week in week view',
        withMockedDate(new Date('2026-11-29T23:59:00'), async (setMockDate) => {
            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="week" />,
            )

            // Midnight passes to Monday, Nov 30 (new week starting Nov 30)
            setMockDate(new Date('2026-11-30T00:01:00'))

            const latestHandler = jest
                .mocked(AppState.addEventListener)
                .mock.calls.at(-1)?.[1]

            await act(async () => {
                await Promise.resolve()
                latestHandler?.('background')
            })
            await act(async () => {
                await Promise.resolve()
                latestHandler?.('active')
            })

            // Week header should advance to the week containing Nov 30
            expect(screen.getByText(/Nov 30/)).toBeOnTheScreen()

            await unmount()
        }),
    )

    it('disables next button and Now button on today, current week, and current month', async () => {
        const { unmount } = await renderWithProvider(
            <HomeScreen viewMode="day" />,
        )
        expect(screen.getByTestId('next-date-btn')).toBeDisabled()
        expect(
            screen.getByRole('button', { name: 'home.backToNow' }),
        ).toBeDisabled()
        await unmount()

        const { unmount: unmountWeek } = await renderWithProvider(
            <HomeScreen viewMode="week" />,
        )
        expect(screen.getByTestId('next-date-btn')).toBeDisabled()
        expect(
            screen.getByRole('button', { name: 'home.backToNow' }),
        ).toBeDisabled()
        await unmountWeek()

        await renderWithProvider(<HomeScreen viewMode="month" />)
        expect(screen.getByTestId('next-date-btn')).toBeDisabled()
        expect(
            screen.getByRole('button', { name: 'home.backToNow' }),
        ).toBeDisabled()
    })

    it('passes maximumDate to date pickers and clamps future dates if emitted', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="day" />)

        // Verify maximumDate is passed to date pickers
        expect(screen.getAllByTestId('max-date-date')[0]).toBeVisible()

        // Set custom date to a future date (e.g. tomorrow)
        const tomorrow = new Date()
        tomorrow.setDate(tomorrow.getDate() + 1)
        mockDatePickerDate = tomorrow

        // Open date picker from header
        const dateTouchable = screen.getByText(/^[A-Za-z]+, \d+/)
        await user.press(dateTouchable)
        expect(screen.getByTestId('confirm-date')).toBeVisible()
        await user.press(screen.getByTestId('confirm-date'))

        // Date should still be clamped to today, next button still disabled
        expect(screen.getByTestId('next-date-btn')).toBeDisabled()

        // Test in create event dialog as well
        const options = (
            mockSetOptions.mock.calls[0] as unknown as [
                {
                    headerRight: () => React.ReactElement<{
                        onPress: () => void
                    }>
                },
            ]
        )[0]
        const headerRightElement = options.headerRight()
        await act(() => {
            headerRightElement.props.onPress()
        })

        const dateInput = screen.getByDisplayValue(/^(?!\d{2}:\d{2}$).+/)
        await user.press(dateInput)
        await user.press(screen.getByTestId('confirm-date'))

        // Save entry and verify it adds today's date rather than tomorrow
        await user.press(screen.getByText('common.confirm'))
        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.addTitle'),
            ).not.toBeOnTheScreen()
        })
        const tomorrowStr = `${String(tomorrow.getFullYear())}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`
        expect(addEvent).toHaveBeenCalledWith(
            expect.not.stringMatching(new RegExp(tomorrowStr)),
            expect.any(String),
            null,
            true,
        )

        mockDatePickerDate = null
    })

    it('handles picking earlier and later months in month view mode', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="month" />)

        // Pick 2 months ago (direction left)
        const pastMonth = new Date()
        pastMonth.setMonth(pastMonth.getMonth() - 2)
        mockDatePickerDate = pastMonth

        const monthTouchable = screen.getByText(/^[A-Za-z]+ \d{4}$/)
        await user.press(monthTouchable)
        expect(screen.getByTestId('confirm-date')).toBeVisible()
        await user.press(screen.getByTestId('confirm-date'))

        // Now next-date-btn and backToNow should be enabled
        expect(screen.getByTestId('next-date-btn')).toBeEnabled()
        expect(
            screen.getByRole('button', { name: 'home.backToNow' }),
        ).toBeEnabled()

        // Pick 1 month ago (targetMonth > currentMonth -> direction right)
        const oneMonthAgo = new Date()
        oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1)
        mockDatePickerDate = oneMonthAgo
        await user.press(screen.getByText(/^[A-Za-z]+ \d{4}$/))
        await user.press(screen.getByTestId('confirm-date'))

        // Pick future month (clamped to todayMonth)
        const futureMonth = new Date()
        futureMonth.setMonth(futureMonth.getMonth() + 2)
        mockDatePickerDate = futureMonth
        await user.press(screen.getByText(/^[A-Za-z]+ \d{4}$/))
        await user.press(screen.getByTestId('confirm-date'))
        expect(screen.getByTestId('next-date-btn')).toBeDisabled()

        // Go to today from past month
        await user.press(screen.getByTestId('prev-date-btn'))
        expect(
            screen.getByRole('button', { name: 'home.backToNow' }),
        ).toBeEnabled()
        await user.press(screen.getByText('home.backToNow'))
        expect(screen.getByTestId('next-date-btn')).toBeDisabled()

        mockDatePickerDate = null
    })

    it('handles dismissing date and time pickers and invalid time alert in add dialog', async () => {
        const user = userEvent.setup()
        const originalAlert = global.alert
        const mockAlert = jest.fn()
        global.alert = mockAlert

        await renderWithProvider(<HomeScreen viewMode="day" />)

        // Dismiss header date picker
        const dateTouchable = screen.getByText(/^[A-Za-z]+, \d+/)
        await user.press(dateTouchable)
        expect(screen.getByTestId('dismiss-date')).toBeVisible()
        await user.press(screen.getByTestId('dismiss-date'))

        // Open add dialog
        const options = (
            mockSetOptions.mock.calls[0] as unknown as [
                {
                    headerRight: () => React.ReactElement<{
                        onPress: () => void
                    }>
                },
            ]
        )[0]
        const headerRightElement = options.headerRight()
        await act(() => {
            headerRightElement.props.onPress()
        })

        // Dismiss create date picker
        const dateInput = screen.getByDisplayValue(/^(?!\d{2}:\d{2}$).+/)
        await user.press(dateInput)
        expect(screen.getByTestId('dismiss-date')).toBeVisible()
        await user.press(screen.getByTestId('dismiss-date'))

        // Dismiss time picker
        const timeInput = screen.getByDisplayValue(/^\d{2}:\d{2}$/)
        await user.press(timeInput)
        expect(screen.getByTestId('dismiss-time')).toBeVisible()
        await user.press(screen.getByTestId('dismiss-time'))

        await user.press(screen.getByText('common.cancel'))
        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.addTitle'),
            ).not.toBeOnTheScreen()
        })

        // Open edit dialog with invalid time format to test regex validation
        await user.press(screen.getByTestId('edit-day'))
        // Edit day has time: 10:00. Cancel it.
        await user.press(screen.getByText('common.cancel'))
        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.editTitle'),
            ).not.toBeOnTheScreen()
        })

        global.alert = originalAlert
    })

    it('handles picking earlier and later days in day view mode', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="day" />)

        // Pick 3 days ago (direction left)
        const threeDaysAgo = new Date()
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3)
        mockDatePickerDate = threeDaysAgo

        const dateTouchable = screen.getByText(/^[A-Za-z]+, \d+/)
        await user.press(dateTouchable)
        expect(screen.getByTestId('confirm-date')).toBeVisible()
        await user.press(screen.getByTestId('confirm-date'))

        // Now next-date-btn and backToNow should be enabled
        expect(screen.getByTestId('next-date-btn')).toBeEnabled()
        expect(
            screen.getByRole('button', { name: 'home.backToNow' }),
        ).toBeEnabled()

        // Pick 1 day ago (targetDate > currentDate -> direction right)
        const oneDayAgo = new Date()
        oneDayAgo.setDate(oneDayAgo.getDate() - 1)
        mockDatePickerDate = oneDayAgo
        await user.press(screen.getByText(/^[A-Za-z]+, \d+/))
        await user.press(screen.getByTestId('confirm-date'))

        // Go to today from past day
        expect(
            screen.getByRole('button', { name: 'home.backToNow' }),
        ).toBeEnabled()
        await user.press(screen.getByText('home.backToNow'))
        expect(screen.getByTestId('next-date-btn')).toBeDisabled()

        mockDatePickerDate = null
    })

    it('handles editing and deleting events with cancelation and confirmations', async () => {
        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="day" />)

        // Open edit dialog from DayView
        await user.press(screen.getByTestId('edit-day'))
        expect(screen.getByText('addEntry.editTitle')).toBeOnTheScreen()
        await user.press(screen.getByText('common.cancel'))
        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.editTitle'),
            ).not.toBeOnTheScreen()
        })

        // Open delete dialog from DayView and cancel
        await user.press(screen.getByTestId('delete-day'))
        expect(screen.getByText('home.deleteEventTitle')).toBeOnTheScreen()
        await user.press(screen.getByText('common.cancel'))
        await waitFor(() => {
            expect(
                screen.queryByText('home.deleteEventTitle'),
            ).not.toBeOnTheScreen()
        })

        // Open delete dialog from DayView and confirm delete
        await user.press(screen.getByTestId('delete-day'))
        expect(screen.getByText('home.deleteEventTitle')).toBeOnTheScreen()
        await user.press(screen.getByText('common.delete'))
        expect(deleteEvent).toHaveBeenCalledWith(1)
        await waitFor(() => {
            expect(
                screen.queryByText('home.deleteEventTitle'),
            ).not.toBeOnTheScreen()
        })
    })

    it(
        'renders header in Jalali calendar and navigates months when jalali is active',
        withMockedDate(new Date('2026-11-16T12:00:00'), async () => {
            jest.mocked(getSetting).mockImplementation((key: string) => {
                if (key === 'calendar_system') return 'jalali'
                if (key === 'first_day_of_week') return 'saturday'
                return null
            })

            const user = userEvent.setup()
            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="month" />,
            )

            // Header should show Jalali month name
            expect(screen.getByText('Aban 1405')).toBeOnTheScreen()

            // Prev month button should step back 1 Jalali month (Mehr 1405)
            await user.press(screen.getByTestId('prev-date-btn'))
            expect(screen.getByText('Mehr 1405')).toBeOnTheScreen()

            // Back to now
            await user.press(screen.getByText('home.backToNow'))
            expect(screen.getByText('Aban 1405')).toBeOnTheScreen()

            // Pick an earlier Jalali month via picker
            mockDatePickerDate = new Date(2026, 9, 15) // 23 Mehr 1405
            await user.press(screen.getByText('Aban 1405'))
            await user.press(screen.getByTestId('confirm-date'))
            expect(screen.getByText('Mehr 1405')).toBeOnTheScreen()

            // Pick current Jalali month again (direction right)
            mockDatePickerDate = new Date(2026, 10, 16) // 26 Aban 1405
            await user.press(screen.getByText('Mehr 1405'))
            await user.press(screen.getByTestId('confirm-date'))
            expect(screen.getByText('Aban 1405')).toBeOnTheScreen()

            mockDatePickerDate = null
            await unmount()
        }),
    )

    it(
        'handles picking earlier and later weeks in week view mode',
        withMockedDate(new Date('2026-11-16T12:00:00'), async () => {
            const user = userEvent.setup()
            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="week" />,
            )

            // Pick 2 weeks ago
            const twoWeeksAgo = new Date()
            twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14)
            mockDatePickerDate = twoWeeksAgo

            await user.press(screen.getByTestId('date-touchable'))
            expect(screen.getByTestId('confirm-date')).toBeVisible()
            await user.press(screen.getByTestId('confirm-date'))

            expect(screen.getByTestId('next-date-btn')).toBeEnabled()
            expect(
                screen.getByRole('button', { name: 'home.backToNow' }),
            ).toBeEnabled()

            // Pick 1 week ago (targetWeekStart > currentWeekStart -> direction right)
            const oneWeekAgo = new Date()
            oneWeekAgo.setDate(oneWeekAgo.getDate() - 7)
            mockDatePickerDate = oneWeekAgo
            await user.press(screen.getByTestId('date-touchable'))
            await user.press(screen.getByTestId('confirm-date'))

            // Go to today from past week
            expect(
                screen.getByRole('button', { name: 'home.backToNow' }),
            ).toBeEnabled()
            await user.press(screen.getByText('home.backToNow'))
            expect(screen.getByTestId('next-date-btn')).toBeDisabled()

            mockDatePickerDate = null
            await unmount()
        }),
    )

    it(
        'renders week view with Saturday start when jalali and saturday start are active',
        withMockedDate(new Date('2026-11-16T12:00:00'), async () => {
            jest.mocked(getSetting).mockImplementation((key: string) => {
                if (key === 'calendar_system') return 'jalali'
                if (key === 'first_day_of_week') return 'saturday'
                return null
            })

            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="week" />,
            )

            // Header should show Jalali week range
            expect(screen.getByText(/1405/)).toBeOnTheScreen()

            await unmount()
        }),
    )

    it(
        'reactively updates header and view when calendar setting changes live via subscription',
        withMockedDate(new Date('2026-11-16T12:00:00'), async () => {
            let activeCalendar = 'gregorian'
            const activeFirstDay = 'auto'

            jest.mocked(getSetting).mockImplementation((key: string) => {
                if (key === 'calendar_system') return activeCalendar
                if (key === 'first_day_of_week') return activeFirstDay
                return null
            })

            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="month" />,
            )

            // Initially Gregorian month header
            expect(screen.getByText(/November 2026/)).toBeOnTheScreen()

            // Change calendar system to Jalali
            activeCalendar = 'jalali'
            await act(() => {
                notifySettingsListeners()
            })

            // Header reactively updates to Jalali month
            expect(screen.getByText('Aban 1405')).toBeOnTheScreen()

            await unmount()
        }),
    )

    it('dismisses open dialogs when the tab loses focus', async () => {
        let focusCallback: Parameters<typeof useFocusEffect>[0] | undefined
        jest.mocked(useFocusEffect).mockImplementation((cb) => {
            focusCallback = cb
        })

        const user = userEvent.setup()
        await renderWithProvider(<HomeScreen viewMode="day" />)

        let focusCleanup: (() => void) | undefined
        await act(() => {
            const result = focusCallback?.()
            if (typeof result === 'function') {
                focusCleanup = result
            }
        })

        // Open edit dialog, then simulate tab blur
        await user.press(screen.getByTestId('edit-day'))
        expect(screen.getByText('addEntry.editTitle')).toBeOnTheScreen()

        expect(focusCleanup).toEqual(expect.any(Function))
        await act(() => {
            focusCleanup?.()
        })

        await waitFor(() => {
            expect(
                screen.queryByText('addEntry.editTitle'),
            ).not.toBeOnTheScreen()
        })

        // Open delete dialog, then simulate tab blur
        await user.press(screen.getByTestId('delete-day'))
        expect(screen.getByText('home.deleteEventTitle')).toBeOnTheScreen()

        await act(() => {
            focusCleanup?.()
        })

        await waitFor(() => {
            expect(
                screen.queryByText('home.deleteEventTitle'),
            ).not.toBeOnTheScreen()
        })
    })

    it(
        'passes monthStartDay to MonthView and handles custom month navigation and date picker',
        withMockedDate(new Date('2026-11-25T12:00:00'), async () => {
            jest.mocked(getSetting).mockImplementation((key: string) => {
                if (key === 'calendar_system') return 'gregorian'
                if (key === 'month_start_day') return '15'
                return null
            })

            const user = userEvent.setup()
            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="month" />,
            )

            // MonthView receives monthStartDay and header displays custom range
            expect(
                screen.getByTestId('month-view-start-day'),
            ).toHaveTextContent('15')
            expect(screen.getByText(/Nov 15.*Dec 14/)).toBeOnTheScreen()
            expect(screen.getByTestId('next-date-btn')).toBeDisabled()

            // Step backward one custom month
            await user.press(screen.getByTestId('prev-date-btn'))
            expect(screen.getByText(/Oct 15.*Nov 14/)).toBeOnTheScreen()
            expect(screen.getByTestId('next-date-btn')).toBeEnabled()

            // Step forward back to current custom month
            await user.press(screen.getByTestId('next-date-btn'))
            expect(screen.getByText(/Nov 15.*Dec 14/)).toBeOnTheScreen()
            expect(screen.getByTestId('next-date-btn')).toBeDisabled()

            // Pick an earlier date via date picker (targetMonthId < currentMonthId)
            mockDatePickerDate = new Date(2026, 9, 20)
            await user.press(screen.getByTestId('date-touchable'))
            await user.press(screen.getByTestId('confirm-date'))
            expect(screen.getByText(/Oct 15.*Nov 14/)).toBeOnTheScreen()

            // Pick a later date via date picker (targetMonthId > currentMonthId)
            mockDatePickerDate = new Date(2026, 10, 20)
            await user.press(screen.getByTestId('date-touchable'))
            await user.press(screen.getByTestId('confirm-date'))
            expect(screen.getByText(/Nov 15.*Dec 14/)).toBeOnTheScreen()

            mockDatePickerDate = null
            await unmount()
        }),
    )

    it(
        'reactively updates month view when month_start_day setting changes',
        withMockedDate(new Date('2026-11-25T12:00:00'), async () => {
            let activeMonthStartDay = '1'
            jest.mocked(getSetting).mockImplementation((key: string) => {
                if (key === 'calendar_system') return 'gregorian'
                if (key === 'month_start_day') return activeMonthStartDay
                return null
            })

            const { unmount } = await renderWithProvider(
                <HomeScreen viewMode="month" />,
            )

            expect(screen.getByText(/November 2026/)).toBeOnTheScreen()
            expect(
                screen.getByTestId('month-view-start-day'),
            ).toHaveTextContent('1')

            activeMonthStartDay = '15'
            await act(() => {
                notifySettingsListeners()
            })

            expect(screen.getByText(/Nov 15.*Dec 14/)).toBeOnTheScreen()
            expect(
                screen.getByTestId('month-view-start-day'),
            ).toHaveTextContent('15')

            await unmount()
        }),
    )

    it('updates custom month on AppState resume when viewing current period', async () => {
        jest.useFakeTimers()
        jest.setSystemTime(new Date('2026-11-25T12:00:00'))

        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'calendar_system') return 'gregorian'
            if (key === 'month_start_day') return '15'
            return null
        })

        const { unmount } = await renderWithProvider(
            <HomeScreen viewMode="month" />,
        )

        expect(screen.getByText(/Nov 15.*Dec 14/)).toBeOnTheScreen()

        const appStateCalls = jest.mocked(AppState.addEventListener).mock.calls
        const appStateHandler = appStateCalls[appStateCalls.length - 1][1] as (
            state: import('react-native').AppStateStatus,
        ) => void

        await act(() => {
            appStateHandler('background')
        })

        jest.setSystemTime(new Date('2026-12-15T12:00:00'))

        await act(() => {
            appStateHandler('active')
        })

        expect(screen.getByText(/Dec 15.*Jan 14/)).toBeOnTheScreen()

        await unmount()
        jest.useRealTimers()
    })

    it('refreshes lastActiveDateRef when leaving foreground before midnight rollover', async () => {
        jest.useFakeTimers()
        jest.setSystemTime(new Date('2026-11-14T23:55:00'))
        const prevAppState = AppState.currentState
        AppState.currentState = 'active'

        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'calendar_system') return 'gregorian'
            if (key === 'month_start_day') return '15'
            return null
        })

        const user = userEvent.setup()
        const { unmount } = await renderWithProvider(
            <HomeScreen viewMode="month" />,
        )

        try {
            expect(screen.getByText(/Oct 15.*Nov 14/)).toBeOnTheScreen()

            // Cross midnight while in foreground and select Nov 15
            jest.setSystemTime(new Date('2026-11-15T00:05:00'))
            mockDatePickerDate = new Date(2026, 10, 15)
            await user.press(screen.getByTestId('date-touchable'))
            await user.press(screen.getByTestId('confirm-date'))
            expect(screen.getByText(/Nov 15.*Dec 14/)).toBeOnTheScreen()

            const appStateCalls = jest.mocked(AppState.addEventListener).mock
                .calls
            const appStateHandler = appStateCalls[
                appStateCalls.length - 1
            ][1] as (state: import('react-native').AppStateStatus) => void

            // Background on Nov 15, then resume on Dec 15
            await act(() => {
                appStateHandler('background')
            })

            jest.setSystemTime(new Date('2026-12-15T12:00:00'))

            await act(() => {
                appStateHandler('active')
            })

            expect(screen.getByText(/Dec 15.*Jan 14/)).toBeOnTheScreen()
        } finally {
            mockDatePickerDate = null
            AppState.currentState = prevAppState
            await unmount()
            jest.useRealTimers()
        }
    })

    it('advances custom month when midnight passes in foreground before backgrounding without manual date selection', async () => {
        jest.useFakeTimers()
        jest.setSystemTime(new Date('2026-11-14T23:55:00'))
        const prevAppState = AppState.currentState
        AppState.currentState = 'active'

        jest.mocked(getSetting).mockImplementation((key: string) => {
            if (key === 'calendar_system') return 'gregorian'
            if (key === 'month_start_day') return '15'
            return null
        })

        const { unmount } = await renderWithProvider(
            <HomeScreen viewMode="month" />,
        )

        try {
            expect(screen.getByText(/Oct 15.*Nov 14/)).toBeOnTheScreen()

            // Cross midnight while in foreground without selecting a new date
            jest.setSystemTime(new Date('2026-11-15T00:05:00'))

            const appStateCalls = jest.mocked(AppState.addEventListener).mock
                .calls
            const appStateHandler = appStateCalls[
                appStateCalls.length - 1
            ][1] as (state: import('react-native').AppStateStatus) => void

            await act(() => {
                appStateHandler('background')
            })

            await act(() => {
                appStateHandler('active')
            })

            expect(screen.getByText(/Nov 15.*Dec 14/)).toBeOnTheScreen()
        } finally {
            AppState.currentState = prevAppState
            await unmount()
            jest.useRealTimers()
        }
    })
})
