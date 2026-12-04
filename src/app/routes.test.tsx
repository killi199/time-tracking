import { describe, it, expect, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react-native'
import DayTabLayout from './(drawer)/(tabs)/(day)/_layout'
import DayScreen from './(drawer)/(tabs)/(day)/index'
import WeekTabLayout from './(drawer)/(tabs)/week/_layout'
import WeekScreen from './(drawer)/(tabs)/week/index'
import MonthTabLayout from './(drawer)/(tabs)/month/_layout'
import MonthScreen from './(drawer)/(tabs)/month/index'
import GeofenceSetupRoute from './geofence-setup'
import LanguageSettingsRoute from './language-settings'
import CalendarSettingsRoute from './calendar-settings'
import WeekStartSettingsRoute from './week-start-settings'
import LicensesRoute from './licenses'
import NFCSetupRoute from './nfc-setup'
import NFCRoute from './nfc'
import PrivacyPolicyRoute from './privacy-policy'
import SettingsRoute from './settings'

jest.mock('../components/TabStackLayout', () => {
    return function MockTabStackLayout(props: { titleKey: string }) {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return (
            <Text testID={`mock-tab-stack-layout-${props.titleKey}`}>
                {props.titleKey}
            </Text>
        )
    }
})

jest.mock('../screens/HomeScreen', () => {
    return function MockHomeScreen(props: { viewMode: string }) {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return (
            <Text testID={`mock-home-screen-${props.viewMode}`}>
                {props.viewMode}
            </Text>
        )
    }
})

jest.mock('../screens/menu/GeofenceSetupScreen', () => {
    return function MockGeofenceSetupScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-geofence-screen">Geofence</Text>
    }
})

jest.mock('../screens/settings/LanguageSettingsScreen', () => {
    return function MockLanguageSettingsScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-language-screen">Language</Text>
    }
})

jest.mock('../screens/settings/CalendarSettingsScreen', () => {
    return function MockCalendarSettingsScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-calendar-screen">Calendar</Text>
    }
})

jest.mock('../screens/settings/WeekStartSettingsScreen', () => {
    return function MockWeekStartSettingsScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-week-start-screen">Week Start</Text>
    }
})

jest.mock('../screens/menu/LicensesScreen', () => {
    return function MockLicensesScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-licenses-screen">Licenses</Text>
    }
})

jest.mock('../screens/menu/NFCSetupScreen', () => {
    return function MockNFCSetupScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-nfc-setup-screen">NFC Setup</Text>
    }
})

jest.mock('../screens/menu/PrivacyPolicyScreen', () => {
    return function MockPrivacyPolicyScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-privacy-policy-screen">Privacy Policy</Text>
    }
})

jest.mock('../screens/settings/SettingsScreen', () => {
    return function MockSettingsScreen() {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return <Text testID="mock-settings-screen">Settings</Text>
    }
})

jest.mock('expo-router', () => ({
    Redirect: (props: { href: string }) => {
        const { Text } =
            jest.requireActual<typeof import('react-native')>('react-native')
        return (
            <Text testID={`mock-redirect-${props.href}`}>
                Redirect {props.href}
            </Text>
        )
    },
}))

describe('App Route Forwarders', () => {
    it('renders DayTabLayout with home.day titleKey', async () => {
        await render(<DayTabLayout />)
        expect(
            screen.getByTestId('mock-tab-stack-layout-home.day'),
        ).toBeVisible()
    })

    it('renders DayScreen with day viewMode', async () => {
        await render(<DayScreen />)
        expect(screen.getByTestId('mock-home-screen-day')).toBeVisible()
    })

    it('renders WeekTabLayout with home.week titleKey', async () => {
        await render(<WeekTabLayout />)
        expect(
            screen.getByTestId('mock-tab-stack-layout-home.week'),
        ).toBeVisible()
    })

    it('renders WeekScreen with week viewMode', async () => {
        await render(<WeekScreen />)
        expect(screen.getByTestId('mock-home-screen-week')).toBeVisible()
    })

    it('renders MonthTabLayout with home.month titleKey', async () => {
        await render(<MonthTabLayout />)
        expect(
            screen.getByTestId('mock-tab-stack-layout-home.month'),
        ).toBeVisible()
    })

    it('renders MonthScreen with month viewMode', async () => {
        await render(<MonthScreen />)
        expect(screen.getByTestId('mock-home-screen-month')).toBeVisible()
    })

    it('renders GeofenceSetupRoute', async () => {
        await render(<GeofenceSetupRoute />)
        expect(screen.getByTestId('mock-geofence-screen')).toBeVisible()
    })

    it('renders LanguageSettingsRoute', async () => {
        await render(<LanguageSettingsRoute />)
        expect(screen.getByTestId('mock-language-screen')).toBeVisible()
    })

    it('renders CalendarSettingsRoute', async () => {
        await render(<CalendarSettingsRoute />)
        expect(screen.getByTestId('mock-calendar-screen')).toBeVisible()
    })

    it('renders WeekStartSettingsRoute', async () => {
        await render(<WeekStartSettingsRoute />)
        expect(screen.getByTestId('mock-week-start-screen')).toBeVisible()
    })

    it('renders LicensesRoute', async () => {
        await render(<LicensesRoute />)
        expect(screen.getByTestId('mock-licenses-screen')).toBeVisible()
    })

    it('renders NFCSetupRoute', async () => {
        await render(<NFCSetupRoute />)
        expect(screen.getByTestId('mock-nfc-setup-screen')).toBeVisible()
    })

    it('renders NFCRoute with redirect', async () => {
        await render(<NFCRoute />)
        expect(screen.getByTestId('mock-redirect-/')).toBeVisible()
    })

    it('renders PrivacyPolicyRoute', async () => {
        await render(<PrivacyPolicyRoute />)
        expect(screen.getByTestId('mock-privacy-policy-screen')).toBeVisible()
    })

    it('renders SettingsRoute', async () => {
        await render(<SettingsRoute />)
        expect(screen.getByTestId('mock-settings-screen')).toBeVisible()
    })
})
