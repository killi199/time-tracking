import type React from 'react'
import { describe, it, expect, jest, beforeEach } from '@jest/globals'
import { render, screen, within } from '@testing-library/react-native'
import { MD3LightTheme, MD3DarkTheme, PaperProvider } from 'react-native-paper'
import TabsLayout from './_layout'

interface MockNativeTabsProps {
    backgroundColor?: string
    indicatorColor?: string
    iconColor?: { default?: string; selected?: string }
    labelStyle?: {
        default?: { color?: string }
        selected?: { color?: string }
    }
    rippleColor?: string
    backBehavior?: string
    tabBarRespectsIMEInsets?: boolean
    children?: React.ReactNode
}

interface MockTriggerProps {
    name: string
    children?: React.ReactNode
}

interface MockIconProps {
    src?: React.ReactNode
}

interface MockVectorIconProps {
    family: unknown
    name: string
}

interface MockLabelProps {
    children?: React.ReactNode
}

let capturedNativeTabsProps: MockNativeTabsProps | undefined

jest.mock('expo-router/native-tabs', () => {
    const { View, Text } =
        jest.requireActual<typeof import('react-native')>('react-native')

    const MockTrigger = Object.assign(
        ({ name, children }: MockTriggerProps) => (
            <View testID={`mock-trigger-${name}`}>{children}</View>
        ),
        {
            Icon: ({ src }: MockIconProps) => (
                <View testID="mock-icon">{src}</View>
            ),
            VectorIcon: ({ name }: MockVectorIconProps) => (
                <Text testID={`mock-icon-${name}`}>{name}</Text>
            ),
            Label: ({ children }: MockLabelProps) => (
                <Text testID="mock-label">{children}</Text>
            ),
        },
    )

    const MockNativeTabs = Object.assign(
        (props: MockNativeTabsProps) => {
            capturedNativeTabsProps = props
            return <View testID="mock-native-tabs">{props.children}</View>
        },
        {
            Trigger: MockTrigger,
        },
    )

    return {
        NativeTabs: MockNativeTabs,
    }
})

describe('TabsLayout', () => {
    beforeEach(() => {
        jest.clearAllMocks()
        capturedNativeTabsProps = undefined
    })

    it('renders NativeTabs with day, week, and month triggers and vector icons', async () => {
        await render(
            <PaperProvider theme={MD3LightTheme}>
                <TabsLayout />
            </PaperProvider>,
        )

        expect(screen.getByTestId('mock-native-tabs')).toBeVisible()

        const dayTrigger = screen.getByTestId('mock-trigger-(day)')
        expect(
            within(dayTrigger).getByTestId('mock-icon-calendar-today'),
        ).toBeVisible()
        expect(within(dayTrigger).getByText('home.day')).toBeVisible()

        const weekTrigger = screen.getByTestId('mock-trigger-week')
        expect(
            within(weekTrigger).getByTestId('mock-icon-calendar-week'),
        ).toBeVisible()
        expect(within(weekTrigger).getByText('home.week')).toBeVisible()

        const monthTrigger = screen.getByTestId('mock-trigger-month')
        expect(
            within(monthTrigger).getByTestId('mock-icon-calendar-month'),
        ).toBeVisible()
        expect(within(monthTrigger).getByText('home.month')).toBeVisible()

        expect(capturedNativeTabsProps?.backBehavior).toBe('initialRoute')
        expect(capturedNativeTabsProps?.tabBarRespectsIMEInsets).toBe(false)
    })

    it.each([
        ['light', MD3LightTheme],
        ['dark', MD3DarkTheme],
    ])('maps %s theme MD3 tokens to NativeTabs', async (_mode, theme) => {
        await render(
            <PaperProvider theme={theme}>
                <TabsLayout />
            </PaperProvider>,
        )

        expect(capturedNativeTabsProps?.backgroundColor).toBe(
            theme.colors.elevation.level2,
        )
        expect(capturedNativeTabsProps?.indicatorColor).toBe(
            theme.colors.secondaryContainer,
        )
        expect(capturedNativeTabsProps?.iconColor).toEqual({
            default: theme.colors.onSurfaceVariant,
            selected: theme.colors.onSecondaryContainer,
        })
        expect(capturedNativeTabsProps?.labelStyle).toEqual({
            default: { color: theme.colors.onSurfaceVariant },
            selected: { color: theme.colors.onSurface },
        })
        expect(capturedNativeTabsProps?.rippleColor).toBe(theme.colors.primary)
    })
})
