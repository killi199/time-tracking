import { describe, it, expect, jest, beforeEach } from '@jest/globals'
import { render, screen, userEvent } from '@testing-library/react-native'
import { PaperProvider } from 'react-native-paper'
import MonthStartDayDialog from './MonthStartDayDialog'

jest.mock('../db/database', () => ({
    getSetting: jest.fn(() => null),
    subscribeSettings: jest.fn(() => () => {}),
}))

describe('MonthStartDayDialog', () => {
    beforeEach(() => {
        jest.clearAllMocks()
    })

    it('renders all 28 day options with initialDay selected', async () => {
        await render(
            <PaperProvider>
                <MonthStartDayDialog
                    visible
                    initialDay={5}
                    onDismiss={jest.fn()}
                    onConfirm={jest.fn()}
                />
            </PaperProvider>,
        )

        expect(
            await screen.findByText('settings.monthStartDayTitle'),
        ).toBeOnTheScreen()
        expect(screen.getByText('settings.monthStartDayNote')).toBeOnTheScreen()
        expect(screen.getByTestId('month-start-day-1')).toBeOnTheScreen()
        expect(screen.getByTestId('month-start-day-28')).toBeOnTheScreen()
        expect(screen.getByTestId('month-start-day-5')).toBeSelected()
        expect(screen.getByTestId('month-start-day-1')).not.toBeSelected()
    })

    it('calls onConfirm with the newly selected day', async () => {
        const onConfirm = jest.fn()
        const user = userEvent.setup()

        await render(
            <PaperProvider>
                <MonthStartDayDialog
                    visible
                    initialDay={1}
                    onDismiss={jest.fn()}
                    onConfirm={onConfirm}
                />
            </PaperProvider>,
        )

        await user.press(screen.getByTestId('month-start-day-15'))
        await user.press(screen.getByText('common.confirm'))

        expect(onConfirm).toHaveBeenCalledWith(15)
    })

    it('calls onDismiss without calling onConfirm when canceled', async () => {
        const onDismiss = jest.fn()
        const onConfirm = jest.fn()
        const user = userEvent.setup()

        await render(
            <PaperProvider>
                <MonthStartDayDialog
                    visible
                    initialDay={1}
                    onDismiss={onDismiss}
                    onConfirm={onConfirm}
                />
            </PaperProvider>,
        )

        await user.press(screen.getByTestId('month-start-day-20'))
        await user.press(screen.getByText('common.cancel'))

        expect(onDismiss).toHaveBeenCalledTimes(1)
        expect(onConfirm).not.toHaveBeenCalled()
    })

    it('resets selected day to initialDay when reopened', async () => {
        const onConfirm = jest.fn()
        const user = userEvent.setup()

        const { rerender } = await render(
            <PaperProvider>
                <MonthStartDayDialog
                    visible
                    initialDay={10}
                    onDismiss={jest.fn()}
                    onConfirm={onConfirm}
                />
            </PaperProvider>,
        )

        await user.press(screen.getByTestId('month-start-day-22'))

        await rerender(
            <PaperProvider>
                <MonthStartDayDialog
                    visible={false}
                    initialDay={10}
                    onDismiss={jest.fn()}
                    onConfirm={onConfirm}
                />
            </PaperProvider>,
        )

        await rerender(
            <PaperProvider>
                <MonthStartDayDialog
                    visible
                    initialDay={12}
                    onDismiss={jest.fn()}
                    onConfirm={onConfirm}
                />
            </PaperProvider>,
        )

        expect(screen.getByTestId('month-start-day-12')).toBeSelected()
    })
})
