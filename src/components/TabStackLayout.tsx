import { Stack, useNavigation } from 'expo-router'
import { DrawerActions } from 'expo-router/react-navigation'
import { IconButton, useTheme } from 'react-native-paper'
import { useTranslation } from 'react-i18next'

interface TabStackLayoutProps {
    readonly titleKey: string
}

export default function TabStackLayout({ titleKey }: TabStackLayoutProps) {
    const theme = useTheme()
    const { t } = useTranslation()
    const navigation = useNavigation()

    return (
        <Stack
            screenOptions={{
                headerLeft: () => (
                    <IconButton
                        icon="menu"
                        onPress={() => {
                            navigation.dispatch(DrawerActions.openDrawer())
                        }}
                    />
                ),
                headerStyle: { backgroundColor: theme.colors.background },
                headerTintColor: theme.colors.onBackground,
                contentStyle: { backgroundColor: theme.colors.background },
            }}
        >
            <Stack.Screen name="index" options={{ title: t(titleKey) }} />
        </Stack>
    )
}
