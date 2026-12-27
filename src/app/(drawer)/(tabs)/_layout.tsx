import { NativeTabs } from 'expo-router/native-tabs'
import { MaterialDesignIcons } from '@react-native-vector-icons/material-design-icons'
import { useTheme } from 'react-native-paper'
import { useTranslation } from 'react-i18next'

const TAB_ITEMS = [
    { name: '(day)', icon: 'calendar-today', labelKey: 'home.day' },
    { name: 'week', icon: 'calendar-week', labelKey: 'home.week' },
    { name: 'month', icon: 'calendar-month', labelKey: 'home.month' },
] as const

export default function TabsLayout() {
    const theme = useTheme()
    const { t } = useTranslation()

    return (
        <NativeTabs
            backgroundColor={theme.colors.elevation.level2}
            indicatorColor={theme.colors.secondaryContainer}
            iconColor={{
                default: theme.colors.onSurfaceVariant,
                selected: theme.colors.onSecondaryContainer,
            }}
            labelStyle={{
                default: { color: theme.colors.onSurfaceVariant },
                selected: { color: theme.colors.onSurface },
            }}
            rippleColor={theme.colors.primary}
            backBehavior="initialRoute"
            tabBarRespectsIMEInsets={false}
        >
            {TAB_ITEMS.map(({ name, icon, labelKey }) => (
                <NativeTabs.Trigger key={name} name={name}>
                    <NativeTabs.Trigger.Icon
                        src={
                            <NativeTabs.Trigger.VectorIcon
                                family={MaterialDesignIcons}
                                name={icon}
                            />
                        }
                    />
                    <NativeTabs.Trigger.Label>
                        {t(labelKey)}
                    </NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
            ))}
        </NativeTabs>
    )
}
