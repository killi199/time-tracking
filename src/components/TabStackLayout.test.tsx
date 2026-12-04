import type React from 'react'
import { describe, it, expect, jest, beforeEach } from '@jest/globals'
import {
    render,
    screen,
    userEvent,
    within,
} from '@testing-library/react-native'
import { MD3LightTheme, PaperProvider } from 'react-native-paper'
import { useNavigation } from 'expo-router'
import { DrawerActions } from 'expo-router/react-navigation'
import TabStackLayout from './TabStackLayout'

interface MockStackProps {
    screenOptions?: {
        headerLeft?: () => React.ReactNode
        headerStyle?: { backgroundColor?: string }
        headerTintColor?: string
        contentStyle?: { backgroundColor?: string }
    }
    children?: React.ReactNode
}

interface MockStackScreenProps {
    name: string
    options?: {
        title?: string
    }
}

let capturedScreenOptions: MockStackProps['screenOptions']

jest.mock('expo-router', () => {
    const { View, Text } =
        jest.requireActual<typeof import('react-native')>('react-native')
    const MockStack = Object.assign(
        ({ screenOptions, children }: MockStackProps) => {
            capturedScreenOptions = screenOptions
            return (
                <View testID="mock-stack">
                    <View testID="mock-header-left">
                        {screenOptions?.headerLeft?.()}
                    </View>
                    {children}
                </View>
            )
        },
        {
            Screen: ({ name, options }: MockStackScreenProps) => (
                <Text testID={`mock-stack-screen-${name}`}>
                    {options?.title ?? name}
                </Text>
            ),
        },
    )

    return {
        Stack: MockStack,
        useNavigation: jest.fn(),
    }
})

jest.mock('expo-router/react-navigation', () => ({
    DrawerActions: {
        openDrawer: jest.fn().mockReturnValue({ type: 'OPEN_DRAWER' }),
    },
}))

describe('TabStackLayout', () => {
    const mockDispatch = jest.fn()

    beforeEach(() => {
        jest.clearAllMocks()
        capturedScreenOptions = undefined
        jest.mocked(useNavigation).mockReturnValue({
            dispatch: mockDispatch,
        })
    })

    it('renders a Stack with translated screen title, themed header, and Drawer menu button', async () => {
        const user = userEvent.setup()
        await render(
            <PaperProvider theme={MD3LightTheme}>
                <TabStackLayout titleKey="home.day" />
            </PaperProvider>,
        )

        expect(screen.getByTestId('mock-stack')).toBeVisible()
        expect(screen.getByTestId('mock-stack-screen-index')).toHaveTextContent(
            'home.day',
        )
        expect(capturedScreenOptions?.headerStyle?.backgroundColor).toBe(
            MD3LightTheme.colors.background,
        )
        expect(capturedScreenOptions?.headerTintColor).toBe(
            MD3LightTheme.colors.onBackground,
        )
        expect(capturedScreenOptions?.contentStyle?.backgroundColor).toBe(
            MD3LightTheme.colors.background,
        )

        const headerLeft = screen.getByTestId('mock-header-left')
        const menuButton = within(headerLeft).getByRole('button')
        await user.press(menuButton)

        expect(DrawerActions.openDrawer).toHaveBeenCalled()
        expect(mockDispatch).toHaveBeenCalledWith({ type: 'OPEN_DRAWER' })
    })
})
