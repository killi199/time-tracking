import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { Stack, ThemeProvider as NavThemeProvider } from 'expo-router'
import { useTheme } from 'react-native-paper'
import { useTranslation } from 'react-i18next'
import * as Localization from 'expo-localization'
import RNRestart from 'react-native-restart'
import * as SystemUI from 'expo-system-ui'
import * as SplashScreen from 'expo-splash-screen'

import { ThemeProvider } from '../context/ThemeProvider'
import { initDatabase } from '../db/database'
import initI18n from '../i18n/i18n'
import { initNfcService } from '../services/NFCService'
import { initQuickActions } from '../services/QuickActionService'
import '../services/LocationTask'

const handleSplashScreenError = (error: unknown) => {
    console.warn('Splash screen operation failed', error)
}

void SplashScreen.preventAutoHideAsync().catch(handleSplashScreenError)

/**
 * Renders the root Stack with the navigation theme derived from the current
 * react-native-paper theme. Must be rendered inside ThemeProvider (PaperProvider)
 * so that useTheme() returns the correct dark/light paper theme.
 */
function ThemedStack() {
    const paperTheme = useTheme()
    const { t } = useTranslation()

    const colors = paperTheme.colors
    // Build a NavigationTheme from the current paper theme colors
    // so expo-router's NavigationContainer uses the correct background.
    // Colors are plain #RRGGBBAA hex strings via getMaterialColors — no casts needed.
    const navTheme = {
        dark: paperTheme.dark,
        colors: {
            primary: colors.primary,
            background: colors.background,
            card: colors.surface,
            text: colors.onSurface,
            border: colors.outline,
            notification: colors.error,
        },
        fonts: {
            regular: { fontFamily: 'System', fontWeight: '400' as const },
            medium: { fontFamily: 'System', fontWeight: '500' as const },
            bold: { fontFamily: 'System', fontWeight: '700' as const },
            heavy: { fontFamily: 'System', fontWeight: '900' as const },
        },
    }

    useEffect(() => {
        void SystemUI.setBackgroundColorAsync(colors.background)
    }, [colors.background])

    return (
        <NavThemeProvider value={navTheme}>
            <Stack
                screenOptions={{
                    contentStyle: {
                        backgroundColor: paperTheme.colors.background,
                    },
                }}
            >
                <Stack.Screen
                    name="(drawer)"
                    options={{ headerShown: false }}
                />
                <Stack.Screen
                    name="settings"
                    options={{ title: t('settings.title') }}
                />

                <Stack.Screen
                    name="language-settings"
                    options={{ title: t('settings.languageTitle') }}
                />
                <Stack.Screen
                    name="calendar-settings"
                    options={{ title: t('settings.calendarTitle') }}
                />
                <Stack.Screen
                    name="week-start-settings"
                    options={{ title: t('settings.firstDayOfWeekTitle') }}
                />
                <Stack.Screen
                    name="geofence-setup"
                    options={{ title: t('menu.workingLocations') }}
                />
                <Stack.Screen
                    name="nfc-setup"
                    options={{ title: t('nfc.title') }}
                />
                <Stack.Screen name="nfc" options={{ headerShown: false }} />
                <Stack.Screen
                    name="licenses"
                    options={{ title: t('menu.licenses') }}
                />
                <Stack.Screen
                    name="privacy-policy"
                    options={{ title: t('menu.privacyPolicy') }}
                />
            </Stack>
        </NavThemeProvider>
    )
}

export default function RootLayout() {
    const [isReady, setIsReady] = useState(false)

    useEffect(() => {
        const init = async () => {
            try {
                initDatabase()
                await initI18n()
            } catch (e) {
                console.error('Initialization failed', e)
            } finally {
                setIsReady(true)
            }
        }
        void init()
    }, [])

    useEffect(() => {
        if (!isReady) return
        let frame2 = 0
        const frame1 = requestAnimationFrame(() => {
            frame2 = requestAnimationFrame(() => {
                void SplashScreen.hideAsync().catch(handleSplashScreenError)
            })
        })
        return () => {
            cancelAnimationFrame(frame1)
            cancelAnimationFrame(frame2)
        }
    }, [isReady])

    useEffect(() => {
        if (!isReady) return
        const cleanupNfc = initNfcService()
        const cleanupQuickActions = initQuickActions()
        return () => {
            cleanupNfc()
            cleanupQuickActions()
        }
    }, [isReady])

    useEffect(() => {
        const initialTimezone = Localization.getCalendars()[0].timeZone
        const subscription = AppState.addEventListener(
            'change',
            (nextAppState) => {
                if (nextAppState === 'active') {
                    const currentTimezone =
                        Localization.getCalendars()[0].timeZone
                    if (
                        initialTimezone &&
                        currentTimezone &&
                        initialTimezone !== currentTimezone
                    ) {
                        RNRestart.restart()
                    }
                }
            },
        )
        return () => {
            subscription.remove()
        }
    }, [])

    if (!isReady) return null

    return (
        <ThemeProvider>
            <SafeAreaProvider>
                <GestureHandlerRootView style={{ flex: 1 }}>
                    <ThemedStack />
                </GestureHandlerRootView>
            </SafeAreaProvider>
        </ThemeProvider>
    )
}
